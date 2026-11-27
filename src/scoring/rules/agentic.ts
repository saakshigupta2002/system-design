import type { Node, Edge } from "@xyflow/react";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { CategoryScore, ScoreContext } from "@/types/scoring";
import type { AgentTestResult } from "@/engine/agentTests";
import { getComponentById } from "@/data/components";
import { MODEL_ROLES, roleOf, rolesPresent } from "@/data/roles";
import { modelTierOf } from "@/lib/aiConfig";

/**
 * The agentic rubric: five categories of 20 points, like the classic one, so
 * the score report and the 100-point scale stay the same. Most points come
 * from the agent tests (what survives a planted instruction, an outage, a
 * retry) and the agent simulation (quota, cost, latency); the rest reward
 * the pieces the notes call "always" for AI systems.
 */

export const AGENTIC_CATEGORIES = [
  "Inference & Scale",
  "Reliability",
  "Cost & Latency",
  "Security & Safety",
  "Evals & Operations",
] as const;

type Tests = Record<string, AgentTestResult>;

/** Points for one test: full on pass or not applicable, half on warn. */
function fromTest(tests: Tests, id: string, points: number, out: CategoryScore): void {
  const t = tests[id];
  if (!t || t.status === "na") {
    out.score += points;
    return;
  }
  if (t.status === "pass") {
    out.score += points;
    out.passed.push(`${t.title}: ${t.detail}`);
  } else if (t.status === "warn") {
    out.score += Math.floor(points / 2);
    out.feedback.push(`${t.title}: ${t.detail}${t.fix ? ` ${t.fix}` : ""}`);
  } else {
    out.feedback.push(`${t.title}: ${t.detail}${t.fix ? ` ${t.fix}` : ""}`);
  }
}

function blank(category: string): CategoryScore {
  return { category, score: 0, maxScore: 20, feedback: [], passed: [] };
}

function check(out: CategoryScore, ok: boolean, points: number, pass: string, fail: string): void {
  if (ok) {
    out.score += points;
    out.passed.push(pass);
  } else out.feedback.push(fail);
}

export function scoreAgentic(
  nodes: Node<ComponentNodeData>[],
  edges: Edge[],
  ctx: ScoreContext,
  testList: AgentTestResult[]
): CategoryScore[] {
  const tests: Tests = Object.fromEntries(testList.map((t) => [t.id, t]));
  const roles = rolesPresent(nodes.map((n) => n.data.componentId));
  const agent = ctx.sim?.agent;
  const profile = ctx.problem?.agentic;
  const models = nodes.filter((n) => MODEL_ROLES.has(roleOf(n.data.componentId)));

  // ── Inference & Scale ──
  const inference = blank("Inference & Scale");
  const maxUtil = Math.max(0, ...(agent?.models.map((m) => m.utilization) ?? [0]));
  if (maxUtil <= 0.8) {
    inference.score += 6;
    inference.passed.push(`Every model runs inside its token quota at peak (busiest at ${Math.round(maxUtil * 100)}%).`);
  } else if (maxUtil <= 1) {
    inference.score += 3;
    inference.feedback.push(`A model runs at ${Math.round(maxUtil * 100)}% of its quota at peak: add quota units (replicas) or route easy calls to a small model.`);
  } else {
    inference.feedback.push(`A model is over its token quota at peak (${Math.round(maxUtil * 100)}%): calls will be throttled. Add quota units, cache the prompt prefix or route to a small model.`);
  }
  fromTest(tests, "quota-spike", 4, inference);
  const tiers = new Set(models.map((n) => modelTierOf(n.data)));
  check(
    inference,
    roles.has("model-gateway") || tiers.size > 1,
    3,
    "Models sit behind a gateway or router, so quotas, routing and fallback live in one place.",
    "Add a Model Gateway: route cheap steps to a small model, enforce token quotas and fail over."
  );
  const required = ctx.requiredLoad ?? 0;
  const keepsUp = !ctx.sim || ctx.sim.throughput >= required * 0.99;
  check(
    inference,
    keepsUp,
    4,
    "The design sustains the required tasks per second end to end.",
    `The design serves about ${Math.round(ctx.sim?.throughput ?? 0)} tasks/s of the ${required} required: find the bottleneck in the simulation.`
  );
  const long = profile ? profile.runLength !== "seconds" : !!agent?.hasLoop;
  const async = roles.has("message-queue") || roles.has("workflow-engine") || roles.has("pub-sub");
  check(
    inference,
    long ? async : agent?.workload.streaming !== false,
    3,
    long ? "Long runs are handed to a queue or workflow engine instead of holding a request open." : "Answers stream, so the user sees words while the model works.",
    long ? "Long runs should not hold a request open: hand them to a Queue or Workflow Engine and stream progress." : "Stream the answer so the first words arrive in about a second."
  );

  // ── Reliability ──
  const reliability = blank("Reliability");
  fromTest(tests, "provider-outage", 6, reliability);
  fromTest(tests, "durable-run", 5, reliability);
  fromTest(tests, "idempotent-actions", 5, reliability);
  const stateful = nodes.filter((n) => {
    const r = roleOf(n.data.componentId);
    return getComponentById(n.data.componentId)?.stateful && !MODEL_ROLES.has(r) && r !== "monitoring";
  });
  const replicated = stateful.filter((n) => (n.data.replicas ?? 1) > 1);
  if (stateful.length === 0 || replicated.length === stateful.length) {
    reliability.score += 4;
    if (stateful.length) reliability.passed.push("Every stateful store runs more than one replica.");
  } else if (replicated.length > 0) {
    reliability.score += 2;
    const single = stateful.filter((n) => (n.data.replicas ?? 1) <= 1).map((n) => n.data.label);
    reliability.feedback.push(`${single.join(", ")} run${single.length === 1 ? "s" : ""} a single replica: run state, memory or the ledger is lost with that instance.`);
  } else {
    reliability.feedback.push("No stateful store has a replica: set replicas above 1 on session, memory, ledger and database nodes.");
  }

  // ── Cost & Latency ──
  const cost = blank("Cost & Latency");
  const budget = tests["cost-budget"];
  if (budget?.status === "na") cost.score += 4; // no budget to check against
  else fromTest(tests, "cost-budget", 7, cost);
  const latency = tests["latency-sla"];
  if (latency?.status === "na") cost.score += 3;
  else fromTest(tests, "latency-sla", 6, cost);
  fromTest(tests, "runaway-loop", 3, cost);
  check(
    cost,
    roles.has("semantic-cache") || roles.has("cache") || roles.has("model-gateway"),
    2,
    "Repeated work is cached or routed to the cheapest model that can do it.",
    "Add a cache (semantic cache or prompt cache through a model gateway) for repeated questions."
  );
  check(
    cost,
    roles.has("usage-ledger") || roles.has("llm-tracing"),
    2,
    "Token spend is recorded per call, so a bill jump can be explained in minutes.",
    "Record tokens and cost per call (Usage Ledger or LLM Tracing) so you can explain a bill that triples overnight."
  );

  // ── Security & Safety ──
  const security = blank("Security & Safety");
  fromTest(tests, "direct-injection", 3, security);
  fromTest(tests, "indirect-injection", 3, security);
  fromTest(tests, "exfiltration", 3, security);
  fromTest(tests, "sandbox-escape", 2, security);
  fromTest(tests, "approval", 3, security);
  fromTest(tests, "delegated-access", 2, security);
  fromTest(tests, "tenant-isolation", 2, security);
  fromTest(tests, "pii-leak", 2, security);

  // ── Evals & Operations ──
  const ops = blank("Evals & Operations");
  fromTest(tests, "release-gate", 6, ops);
  fromTest(tests, "grounding", 4, ops);
  fromTest(tests, "forensics", 5, ops);
  fromTest(tests, "erasure", 2, ops);
  check(
    ops,
    roles.has("feedback-labels") || roles.has("trace-replay") || roles.has("reviewer-console"),
    3,
    "Bad answers flow back as labels or replays, so every production failure becomes a test.",
    "Close the loop: collect Feedback + Labels or use Trace Replay so production failures become eval cases."
  );

  void edges;
  const all = [inference, reliability, cost, security, ops];
  for (const c of all) c.score = Math.max(0, Math.min(c.score, c.maxScore));
  return all;
}

/** Agentic anti-patterns for Problem Fit: concrete, design-level warnings. */
export function detectAgenticAntiPatterns(nodes: Node<ComponentNodeData>[], tasksPerSec: number): string[] {
  const roles = rolesPresent(nodes.map((n) => n.data.componentId));
  const out: string[] = [];
  const hasModel = [...MODEL_ROLES].some((r) => roles.has(r));
  const writes = nodes.some((n) => {
    const a = n.data.toolAccess ?? getComponentById(n.data.componentId)?.ai?.toolAccess;
    return a === "write" || a === "irreversible";
  });
  if (hasModel && !roles.has("guardrails")) out.push("A model with no guardrails: input and output are both untrusted.");
  if (writes && !roles.has("tool-gateway")) out.push("Tools that change things are called with no tool gateway enforcing scope and policy.");
  if (writes && !roles.has("policy-engine")) out.push("Write actions with no policy engine: the model is deciding policy.");
  if (roles.has("agent-orchestrator") && !roles.has("eval-pipeline")) out.push("An agent with no eval pipeline: a prompt change can silently make it worse.");
  if (roles.has("model-server") && tasksPerSec < 1) out.push("Self-hosted GPUs at under 1 task a second sit idle most of the day: a hosted small model is cheaper.");
  return out;
}
