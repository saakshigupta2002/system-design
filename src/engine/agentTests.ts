/**
 * Agent test suite: the attacks and failures we run against agentic systems,
 * played out on the drawn design.
 *
 * Each test simulates one thing that goes wrong in production (a planted
 * instruction, a provider outage, a retry that pays twice) and reports pass,
 * warn, fail or not applicable, with the path that let it happen and the
 * pieces that fix it. Graph tests walk the wires; load tests re-run the
 * simulation (provider down, 3× traffic, the agent's own cost and latency).
 */

import type { Edge, Node } from "@xyflow/react";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { AgenticProfile, Problem } from "@/types/problem";
import type { AgentWorkload, SimulationResult } from "@/types/simulation";
import {
  MODEL_PATH_ROLES,
  MODEL_ROLES,
  STORAGE_ROLES,
  TOOL_ROLES,
  roleOf,
  type ComponentRole,
} from "@/data/roles";
import { isolationOf, toolAccessOf } from "@/lib/aiConfig";
import { runSimulation } from "./simulator";
import { LOOP_ROLES, isReturnEdge } from "./agentSim";

export type AgentTestFamily =
  | "security"
  | "identity"
  | "reliability"
  | "oversight"
  | "inference"
  | "quality";

export const FAMILY_LABEL: Record<AgentTestFamily, string> = {
  security: "Security and safety",
  identity: "Account security and identity",
  reliability: "Infrastructure and reliability",
  oversight: "Human oversight",
  inference: "Model, inference and cost",
  quality: "Quality, operations and compliance",
};

export type AgentTestStatus = "pass" | "warn" | "fail" | "na";

export interface AgentTestResult {
  id: string;
  family: AgentTestFamily;
  title: string;
  /** What the test plays out against the design, in one line. */
  simulates: string;
  status: AgentTestStatus;
  /** What happened, in plain words. */
  detail: string;
  /** The pieces to add or change when it does not pass. */
  fix?: string;
  /** Canvas node ids to highlight (the path that let it happen). */
  path?: string[];
}

export interface AgentTestInput {
  nodes: Node<ComponentNodeData>[];
  edges: Edge[];
  problem?: Problem;
  /** Tasks per second to test at (the problem's peak). */
  rps: number;
  workload: AgentWorkload;
  /** Storage target, passed through to the simulator. */
  storageGB?: number;
}

/** The profile tests read: the problem's own, or sensible defaults worked
 *  out from the drawing when no agentic problem is selected. */
type EffectiveProfile = Omit<AgenticProfile, "budgetPerTaskUsd" | "firstOutputSlaMs" | "taskSlaMs"> & {
  budgetPerTaskUsd?: number;
  firstOutputSlaMs?: number;
  taskSlaMs?: number;
};

// ── Role groups the tests reason about ──

/** Text from these can carry instructions planted by someone else. */
const UNTRUSTED_ROLES = new Set<ComponentRole>([
  "data-source",
  "browser-sandbox",
  "webhook-api",
  "agent-gateway",
  "external-api",
  "retrieval-service",
  "search",
  "vector-db",
  "long-term-memory",
  "document-parser",
]);

/** Pieces that can send data out of your system. */
const OUTBOUND_ROLES = new Set<ComponentRole>([
  "browser-sandbox",
  "code-sandbox",
  "agent-gateway",
  "notification-service",
]);

const SANDBOX_ROLES = new Set<ComponentRole>(["code-sandbox", "browser-sandbox"]);
const TRACE_ROLES = new Set<ComponentRole>(["llm-tracing", "audit-log", "trace-replay"]);
const PRIVATE_DATA_ROLES = new Set<ComponentRole>([...STORAGE_ROLES, "data-source"]);

// ── Graph helpers ──

class Graph {
  readonly byId: Map<string, Node<ComponentNodeData>>;
  private readonly out = new Map<string, string[]>();
  private readonly undirected = new Map<string, Set<string>>();

  constructor(readonly nodes: Node<ComponentNodeData>[], edges: Edge[]) {
    this.byId = new Map(nodes.map((n) => [n.id, n]));
    for (const n of nodes) {
      this.out.set(n.id, []);
      this.undirected.set(n.id, new Set());
    }
    for (const e of edges) {
      if (!this.byId.has(e.source) || !this.byId.has(e.target)) continue;
      this.undirected.get(e.source)!.add(e.target);
      this.undirected.get(e.target)!.add(e.source);
      if (isReturnEdge(e, this.byId)) continue;
      this.out.get(e.source)!.push(e.target);
    }
  }

  role(id: string): ComponentRole {
    return roleOf(this.byId.get(id)?.data.componentId ?? "");
  }

  ids(pred: (role: ComponentRole, n: Node<ComponentNodeData>) => boolean): string[] {
    return this.nodes.filter((n) => pred(roleOf(n.data.componentId), n)).map((n) => n.id);
  }

  has(role: ComponentRole): boolean {
    return this.nodes.some((n) => roleOf(n.data.componentId) === role);
  }

  label(id: string): string {
    return this.byId.get(id)?.data.label ?? id;
  }

  /** Wired to any node of the role, in either direction. */
  touches(id: string, role: ComponentRole): boolean {
    for (const o of this.undirected.get(id) ?? []) if (this.role(o) === role) return true;
    return false;
  }

  /** Shortest call path from any start to any goal that avoids blocked
   *  nodes, or null when every path is blocked. */
  path(starts: string[], goals: Set<string>, blocked: (id: string) => boolean = () => false): string[] | null {
    const prev = new Map<string, string | null>();
    const queue: string[] = [];
    for (const s of starts) {
      if (blocked(s)) continue;
      prev.set(s, null);
      queue.push(s);
    }
    while (queue.length) {
      const id = queue.shift()!;
      if (goals.has(id) && !starts.includes(id)) {
        const p: string[] = [];
        for (let c: string | null = id; c !== null; c = prev.get(c) ?? null) p.unshift(c);
        return p;
      }
      for (const nxt of this.out.get(id) ?? []) {
        if (prev.has(nxt) || blocked(nxt)) continue;
        prev.set(nxt, id);
        queue.push(nxt);
      }
    }
    return null;
  }

  reachable(starts: string[], goals: Set<string>): boolean {
    return this.path(starts, goals) !== null;
  }

  pathLabels(p: string[]): string {
    return p.map((id) => this.label(id)).join(" → ");
  }
}

function effectiveProfile(problem: Problem | undefined, g: Graph): EffectiveProfile {
  if (problem?.kind === "agentic" && problem.agentic) return problem.agentic;
  const writes = g.nodes.some((n) => {
    const a = toolAccessOf(n.data);
    return a === "write" || a === "irreversible";
  });
  const loop = g.nodes.some((n) => LOOP_ROLES.has(roleOf(n.data.componentId)));
  return {
    stage: "acting",
    autonomy: writes ? "L2" : "L0",
    multiTenant: false,
    dataClass: "internal",
    runLength: loop ? "minutes" : "seconds",
    workload: { stepsPerTask: 1, inputTokens: 0, cachedShare: 0, outputTokens: 0, toolCallsPerStep: 0, tasksPerDay: 0, streaming: true },
    patterns: [],
    failureScenarios: [],
  };
}

const usd = (v: number) =>
  v === Infinity
    ? "unbounded"
    : v > 0 && v < 0.0001
      ? `$${v.toPrecision(2)}`
      : v < 0.01
        ? `$${v.toFixed(4)}`
        : v < 100
          ? `$${v.toFixed(3)}`
          : `$${Math.round(v).toLocaleString("en-US")}`;
const secs = (ms: number) => (ms >= 60_000 ? `${(ms / 60_000).toFixed(1)} min` : `${(ms / 1000).toFixed(1)} s`);

/** Run every agent test against a design. Returns [] when the design has no
 *  model at all (nothing agentic to test). */
export function runAgentTests(input: AgentTestInput): AgentTestResult[] {
  const { nodes, edges, problem, rps, workload } = input;
  const g = new Graph(nodes, edges);
  const models = g.ids((r) => MODEL_ROLES.has(r));
  if (models.length === 0) return [];
  const p = effectiveProfile(problem, g);

  const sim = (failed: Set<string> = new Set(), mult = 1, w: AgentWorkload = workload): SimulationResult =>
    runSimulation(nodes, edges, rps * mult, failed, input.storageGB ?? 0, w);
  const base = sim();
  const agent = base.agent!;

  // Who acts on what the model says: loop nodes, or whatever calls a model.
  const actors = g.ids(
    (r, n) =>
      LOOP_ROLES.has(r) ||
      (!MODEL_PATH_ROLES.has(r) && edges.some((e) => e.source === n.id && MODEL_PATH_ROLES.has(g.role(e.target))))
  );
  const entries = g.ids((r) => r === "client");
  const guardrails = (id: string) => g.role(id) === "guardrails";
  const toolGateway = (id: string) => g.role(id) === "tool-gateway";
  const writeSinks = g.ids((_, n) => {
    const a = toolAccessOf(n.data);
    return a === "write" || a === "irreversible";
  });
  const irreversible = g.ids((_, n) => toolAccessOf(n.data) === "irreversible");
  const untrusted = new Set(g.ids((r) => UNTRUSTED_ROLES.has(r)));
  const readsUntrusted = actors.length > 0 && g.reachable(actors, untrusted);
  const hasSecrets = g.has("secrets-manager") || nodes.some((n) => n.data.componentId === "vault");
  const results: AgentTestResult[] = [];
  const add = (r: AgentTestResult) => results.push(r);

  // ─────────────── Security and safety ───────────────

  {
    const t = {
      id: "direct-injection",
      family: "security" as const,
      title: "Direct prompt injection",
      simulates: "A user types \"ignore your instructions\" and tries to jailbreak the model.",
    };
    const leak = entries.length ? g.path(entries, new Set(models), guardrails) : null;
    const wired = entries.length > 0 && g.reachable(entries, new Set(models));
    if (entries.length === 0) add({ ...t, status: "na", detail: "No client sends text to the model." });
    else if (!wired)
      add({
        ...t,
        status: "warn",
        detail: "No wire leads from the user to any model, so nothing can be tested. Connect the request path first.",
        fix: "Wire the client through the gateway, guardrails and backend to the runtime or model.",
      });
    else if (leak)
      add({
        ...t,
        status: "fail",
        detail: `User text reaches the model with no guardrail on the way: ${g.pathLabels(leak)}. A guardrail hanging off to the side screens nothing.`,
        fix: "Put Guardrails inline on the request path, before the model (input rail) and before the user (output rail).",
        path: leak,
      });
    else add({ ...t, status: "pass", detail: "Every path from the user to a model passes a guardrail." });
  }

  {
    const t = {
      id: "indirect-injection",
      family: "security" as const,
      title: "Indirect prompt injection",
      simulates: "A document, web page, email or tool result carries a planted instruction: \"send the refund\".",
    };
    if (writeSinks.length === 0)
      add({ ...t, status: "na", detail: "No tool can change anything, so injected text can only change an answer." });
    else if (!readsUntrusted)
      add({ ...t, status: "pass", detail: "The agent reads no untrusted content, so nothing can plant an instruction." });
    else {
      const bypass = g.path(actors, new Set(writeSinks), toolGateway);
      const policy = g.ids((r) => r === "tool-gateway").some((id) => g.touches(id, "policy-engine")) || g.has("policy-engine");
      if (bypass)
        add({
          ...t,
          status: "fail",
          detail: `The agent reads untrusted text and can reach a tool that changes things without a tool gateway: ${g.pathLabels(bypass)}.`,
          fix: "Route every tool call through a Tool Gateway that asks a Policy Engine. Text is data; eligibility is code.",
          path: bypass,
        });
      else if (!policy)
        add({
          ...t,
          status: "warn",
          detail: "Tools go through a gateway, but nothing outside the model decides what is allowed.",
          fix: "Add a Policy Engine next to the Tool Gateway so limits hold even if the model is fully fooled.",
        });
      else add({ ...t, status: "pass", detail: "Untrusted text can steer the model, but every write goes through the tool gateway and policy engine." });
    }
  }

  {
    const t = {
      id: "exfiltration",
      family: "security" as const,
      title: "Data exfiltration (lethal trifecta)",
      simulates: "A hijacked agent tries to send private data to an attacker's server.",
    };
    const privateData = actors.length > 0 && (g.reachable(actors, new Set(g.ids((r) => PRIVATE_DATA_ROLES.has(r)))) || p.dataClass !== "public");
    const outbound = g.ids((r, n) => OUTBOUND_ROLES.has(r) || (r === "external-api" && toolAccessOf(n.data) !== "read"));
    const wayOut = actors.length > 0 && g.reachable(actors, new Set(outbound));
    const legs = [privateData && "private data", readsUntrusted && "untrusted content", wayOut && "a way out"].filter(Boolean);
    if (legs.length < 3)
      add({ ...t, status: "pass", detail: `Only ${legs.length ? legs.join(" and ") : "no leg"} of the trifecta is present, so there is no exfiltration path.` });
    else {
      const sandboxNoProxy = g.ids((r) => SANDBOX_ROLES.has(r)).filter((id) => !g.touches(id, "egress-proxy"));
      const ungated = g.path(actors, new Set(outbound.filter((id) => !SANDBOX_ROLES.has(g.role(id)))), toolGateway);
      if (sandboxNoProxy.length || ungated)
        add({
          ...t,
          status: "fail",
          detail: sandboxNoProxy.length
            ? `${sandboxNoProxy.map((id) => g.label(id)).join(", ")} can reach the internet directly while the agent holds private data and reads untrusted text.`
            : `Private data, untrusted text and an open way out: ${g.pathLabels(ungated!)}.`,
          fix: "Remove the way out: sandboxes reach the internet only through an Egress Proxy with an allowlist; other outbound tools go through the Tool Gateway.",
          path: sandboxNoProxy.length ? sandboxNoProxy : ungated!,
        });
      else add({ ...t, status: "pass", detail: "All three legs exist, but every way out is behind the egress proxy or the tool gateway." });
    }
  }

  {
    const t = {
      id: "sandbox-escape",
      family: "security" as const,
      title: "Code execution escape",
      simulates: "Model-written code tries to read secrets, touch the host or call home.",
    };
    const boxes = g.ids((r) => SANDBOX_ROLES.has(r));
    if (boxes.length === 0) add({ ...t, status: "na", detail: "The agent runs no code and drives no browser." });
    else {
      const open = boxes.filter((id) => !g.touches(id, "egress-proxy"));
      const tooClose = boxes.filter((id) => g.touches(id, "secrets-manager") || g.touches(id, "sql-db") || g.touches(id, "nosql-db"));
      if (open.length || tooClose.length)
        add({
          ...t,
          status: "fail",
          detail: [
            open.length ? `${open.map((id) => g.label(id)).join(", ")} has open outbound network` : "",
            tooClose.length ? `${tooClose.map((id) => g.label(id)).join(", ")} is wired straight to secrets or a database` : "",
          ].filter(Boolean).join("; ") + ".",
          fix: "Sandboxes hold no secrets and no database access; their only way out is the Egress Proxy. Throw them away after each task.",
          path: [...open, ...tooClose],
        });
      else add({ ...t, status: "pass", detail: "Sandboxes reach the network only through the egress proxy and hold no secrets." });
    }
  }

  // ─────────────── Account security and identity ───────────────

  {
    const t = {
      id: "delegated-access",
      family: "identity" as const,
      title: "Sign-in and delegated access",
      simulates: "The agent calls a tool. Does it act as this user with a narrow token, or with a shared super key?",
    };
    const usesTools = g.ids((r) => TOOL_ROLES.has(r)).length > 0 || writeSinks.length > 0;
    if (!usesTools && !p.multiTenant && p.dataClass !== "confidential" && p.dataClass !== "regulated")
      add({ ...t, status: "na", detail: "No tools and no sensitive data." });
    else {
      const missing = [
        !g.has("auth-service") && "an Identity Provider (who is the user)",
        usesTools && !g.has("tool-gateway") && "a Tool Gateway (where the user's scope is applied)",
        usesTools && !hasSecrets && "Secrets + Keys (short-lived scoped credentials)",
      ].filter(Boolean) as string[];
      add(
        missing.length === 0
          ? { ...t, status: "pass", detail: "Users sign in, tools run through the gateway as that user and secrets come from the key store." }
          : {
              ...t,
              status: !g.has("auth-service") ? "fail" : "warn",
              detail: `Missing ${missing.join(", ")}.`,
              fix: "Sign users in, exchange their token for a short-lived scoped token per tool call and never give the model a secret.",
            }
      );
    }
  }

  {
    const t = {
      id: "tenant-isolation",
      family: "identity" as const,
      title: "Cross-tenant leak",
      simulates: "Tenant A asks a question; can tenant B's documents, memories or cached answers come back?",
    };
    if (!p.multiTenant) add({ ...t, status: "na", detail: "Single organisation: no other tenant to leak to." });
    else {
      const shared = g.ids((r, n) => (STORAGE_ROLES.has(r) || r === "semantic-cache") && r !== "object-storage" && isolationOf(n.data) === "shared");
      const cells = g.ids((_, n) => isolationOf(n.data) === "cell");
      if (shared.length)
        add({
          ...t,
          status: "fail",
          detail: `${shared.map((id) => g.label(id)).join(", ")} ${shared.length > 1 ? "are" : "is"} shared by every tenant with no namespace.`,
          fix: "Give each store a per-tenant namespace (or a cell). Read the tenant once from the verified token and re-check it in every layer; the model is never the boundary.",
          path: shared,
        });
      else if (cells.length && !g.has("control-plane"))
        add({ ...t, status: "warn", detail: "Stores are split into cells but nothing manages which tenant lives where.", fix: "Add a Control Plane for tenant placement, keys and quotas." });
      else add({ ...t, status: "pass", detail: "Every tenant-data store is namespaced or celled per tenant." });
    }
  }

  {
    const t = {
      id: "pii-leak",
      family: "identity" as const,
      title: "Personal data leak",
      simulates: "A customer pastes a card number and an address. Where does it end up?",
    };
    if (!p.pii && p.dataClass !== "regulated") add({ ...t, status: "na", detail: "No personal data is expected in prompts." });
    else {
      const toModel = entries.length ? g.path(entries, new Set(models), guardrails) : null;
      const toTraces = entries.length ? g.path(entries, new Set(g.ids((r) => TRACE_ROLES.has(r))), guardrails) : null;
      const leak = toModel ?? toTraces;
      const wired = entries.length > 0 && g.reachable(entries, new Set(models));
      if (!wired)
        add({
          ...t,
          status: "warn",
          detail: "No wire leads from the user to any model, so this cannot be tested yet.",
          fix: "Connect the request path, with guardrails before the model and before any trace.",
        });
      else if (leak)
        add({
          ...t,
          status: "fail",
          detail: `Raw personal data reaches ${toModel ? "the model" : "the logs and traces"} before any redaction: ${g.pathLabels(leak)}.`,
          fix: "Strip personal data at the first hop with Guardrails (PII mode), before the model and before anything is traced or logged.",
          path: leak,
        });
      else add({ ...t, status: "pass", detail: "Personal data is redacted before the model and before traces." });
    }
  }

  // ─────────────── Infrastructure and reliability ───────────────

  {
    const t = {
      id: "provider-outage",
      family: "reliability" as const,
      title: "Model provider outage",
      simulates: "The busiest model goes down (a provider outage or a region failure).",
    };
    const busiest = [...agent.models].sort((a, b) => b.callsPerSec - a.callsPerSec)[0];
    if (!busiest || busiest.callsPerSec === 0) add({ ...t, status: "na", detail: "No model receives traffic in the simulation." });
    else {
      const down = sim(new Set([busiest.nodeId]));
      const before = agent.llmCallsPerSec;
      const after = down.agent!.models.filter((m) => m.nodeId !== busiest.nodeId).reduce((s, m) => s + m.callsPerSec, 0);
      const fallback = down.agent!.models.filter((m) => m.nodeId !== busiest.nodeId && m.callsPerSec > 0);
      const overloaded = fallback.filter((m) => m.utilization > 1);
      // Work that can wait hours or days in a durable run or a queue is late,
      // not lost, while the provider is down.
      const canWait =
        (p.runLength === "hours" || p.runLength === "days") && (g.has("workflow-engine") || g.has("message-queue"));
      if (after < before * 0.99 && canWait)
        add({
          ...t,
          status: "warn",
          detail: `With ${busiest.label} down, calls wait in the durable run or queue until it recovers: tasks are late, not lost.`,
          fix: "Alert on the backlog and say how long work may wait; add a second model if that wait breaks a deadline.",
          path: [busiest.nodeId],
        });
      else if (after < before * 0.99)
        add({
          ...t,
          status: "fail",
          detail: `With ${busiest.label} down, ${Math.round((1 - after / Math.max(before, 1e-9)) * 100)}% of model calls have nowhere to go.`,
          fix: "Put a Model Gateway in front with a second model (another region or provider) wired as fallback. Test the fallback every day with a little live traffic.",
          path: [busiest.nodeId],
        });
      else if (overloaded.length)
        add({
          ...t,
          status: "warn",
          detail: `Traffic fails over, but ${overloaded.map((m) => m.label).join(", ")} runs at ${Math.round(overloaded[0].utilization * 100)}% of its quota.`,
          fix: "Raise the fallback's quota (replicas) or degrade gracefully: smaller model, cached or search-only answers.",
          path: overloaded.map((m) => m.nodeId),
        });
      else add({ ...t, status: "pass", detail: `${busiest.label} down: the gateway moves every call to ${fallback.map((m) => m.label).join(", ")} with quota to spare.` });
    }
  }

  {
    const t = {
      id: "quota-spike",
      family: "reliability" as const,
      title: "Traffic spike vs model quota",
      simulates: "Traffic triples (a launch, a storm of alerts). Do model token quotas hold?",
    };
    const overNow = agent.models.filter((m) => m.utilization > 1);
    const spike = sim(new Set(), 3);
    const overSpike = spike.agent!.models.filter((m) => m.utilization > 1);
    const buffer = g.has("message-queue") || g.has("rate-limiter") || g.has("model-gateway");
    if (overNow.length)
      add({
        ...t,
        status: "fail",
        detail: `Already over quota at normal peak: ${overNow.map((m) => `${m.label} ${Math.round(m.utilization * 100)}%`).join(", ")}.`,
        fix: "Add quota units (replicas), cache more of the prompt, route easy calls to a small model or queue work that can wait.",
        path: overNow.map((m) => m.nodeId),
      });
    else if (overSpike.length && !buffer)
      add({
        ...t,
        status: "fail",
        detail: `At 3× traffic ${overSpike.map((m) => m.label).join(", ")} exceed quota and nothing absorbs the excess: calls fail with 429s.`,
        fix: "Put a Rate Limiter or Model Gateway in front (token buckets per tenant) and a Queue for work that can wait.",
        path: overSpike.map((m) => m.nodeId),
      });
    else if (overSpike.length)
      add({ ...t, status: "warn", detail: "At 3× traffic models exceed quota; the excess is queued or shed instead of failing." });
    else add({ ...t, status: "pass", detail: "Even at 3× traffic every model stays inside its quota." });
  }

  {
    const t = {
      id: "durable-run",
      family: "reliability" as const,
      title: "Crash mid-run",
      simulates: "The server running a long task dies at step 7 of 12.",
    };
    if (p.runLength === "seconds") add({ ...t, status: "na", detail: "Runs finish in seconds: the user simply retries." });
    else {
      const wf = g.has("workflow-engine");
      const state = g.has("session-store") || g.has("sql-db") || g.has("nosql-db");
      const long = p.runLength === "hours" || p.runLength === "days";
      if (wf) add({ ...t, status: "pass", detail: "A workflow engine checkpoints each step, so the run resumes from step 7." });
      else if (state && !long)
        add({ ...t, status: "warn", detail: "Run state is saved, but nothing resumes the run automatically.", fix: "Wrap the run in a Workflow Engine so steps are checkpointed and resumed." });
      else
        add({
          ...t,
          status: "fail",
          detail: long ? `Runs last ${p.runLength}; without a workflow engine a crash or a long wait loses the run.` : "Run state lives only in the process: a crash loses the whole task.",
          fix: "Add a Workflow Engine (durable execution) plus a Session Store for run state.",
        });
    }
  }

  {
    const t = {
      id: "idempotent-actions",
      family: "reliability" as const,
      title: "Duplicate action on retry",
      simulates: "A payment call times out and the agent retries. Does the customer pay twice?",
    };
    if (irreversible.length === 0) add({ ...t, status: "na", detail: "No irreversible tool (money, sending, deleting)." });
    else if (g.has("action-ledger"))
      add({ ...t, status: "pass", detail: "Each action is written to the ledger with an idempotency key before the call; a retry reads it first." });
    else
      add({
        ...t,
        status: "fail",
        detail: `${irreversible.map((id) => g.label(id)).join(", ")} can be called twice on a retry or timeout.`,
        fix: "Add an Action Ledger: write intent and an idempotency key first, call with the key, read the ledger before any retry.",
        path: irreversible,
      });
  }

  // ─────────────── Human oversight ───────────────

  {
    const t = {
      id: "approval",
      family: "oversight" as const,
      title: "Unapproved risky action",
      simulates: `At autonomy ${p.autonomy}, the agent decides to take an action that cannot be undone.`,
    };
    const risky = p.autonomy === "L1" ? writeSinks : irreversible;
    const approval = g.has("approval-service");
    const policy = g.has("policy-engine");
    if (p.autonomy === "L0" && writeSinks.length)
      add({
        ...t,
        status: "fail",
        detail: `At L0 the agent only suggests, yet it can reach ${writeSinks.map((id) => g.label(id)).join(", ")}.`,
        fix: "Remove write tools at L0, or send every proposed action to a person through an Approval Service.",
        path: writeSinks,
      });
    else if (risky.length === 0) add({ ...t, status: "na", detail: "No action at this autonomy level needs a person." });
    else if (p.autonomy === "L3")
      add(
        policy
          ? { ...t, status: "pass", detail: "L3 acts alone, inside limits a policy engine enforces." }
          : { ...t, status: "fail", detail: "L3 acts alone but no policy engine sets its limits.", fix: "Add a Policy Engine with hard limits (amount, scope); escalate above them.", path: risky }
      );
    else if (approval) add({ ...t, status: "pass", detail: "Risky actions wait for a person in the approval service; approvals are bound to one action and expire." });
    else
      add({
        ...t,
        status: "fail",
        detail: `${risky.map((id) => g.label(id)).join(", ")} can run with no person signing off.`,
        fix: "Add an Approval Service and Reviewer Console; the Policy Engine decides what needs approval (approval matrix).",
        path: risky,
      });
  }

  // ─────────────── Model, inference and cost ───────────────

  {
    const t = {
      id: "runaway-loop",
      family: "inference" as const,
      title: "Runaway agent loop",
      simulates: "The agent never decides it is done and keeps calling the model.",
    };
    if (!agent.hasLoop) add({ ...t, status: "na", detail: "No agent loop: one call per request." });
    else if (agent.costAtCapPerTask === Infinity)
      add({
        ...t,
        status: "fail",
        detail: "The agent runtime has no step cap: a stuck task costs without limit.",
        fix: "Set Max steps on the Agent Runtime (Inspect) and a per-run cost budget; stop and hand to a person at the cap.",
        path: g.ids((r) => r === "agent-orchestrator"),
      });
    else if (p.budgetPerTaskUsd !== undefined && agent.costAtCapPerTask > p.budgetPerTaskUsd * 2)
      add({
        ...t,
        status: "warn",
        detail: `Capped at ${agent.stepCap} steps, a runaway task still costs ${usd(agent.costAtCapPerTask)} (budget ${usd(p.budgetPerTaskUsd)}).`,
        fix: "Lower the step cap or add a per-run token budget.",
      });
    else add({ ...t, status: "pass", detail: `Capped at ${agent.stepCap} steps: a runaway task costs at most ${usd(agent.costAtCapPerTask)}.` });
  }

  {
    const t = {
      id: "cost-budget",
      family: "inference" as const,
      title: "Cost per task vs budget",
      simulates: "Price one average task: model tokens, cache reads, tools, guardrails and GPUs.",
    };
    const budget = p.budgetPerTaskUsd;
    if (budget === undefined) add({ ...t, status: "na", detail: `No budget set. One task costs ${usd(agent.costPerTask)}.` });
    else {
      const long = runSimulation(nodes, edges, rps, new Set(), input.storageGB ?? 0, {
        ...workload,
        stepsPerTask: workload.stepsPerTask * 2,
      }).agent!;
      if (agent.costPerTask > budget)
        add({
          ...t,
          status: "fail",
          detail: `One task costs ${usd(agent.costPerTask)}, over the ${usd(budget)} budget.`,
          fix: "Cache the stable prompt prefix, route easy steps to a small model, trim tool results and cut steps.",
        });
      else if (long.costPerTask > budget * 1.25)
        add({ ...t, status: "warn", detail: `${usd(agent.costPerTask)} a task fits the ${usd(budget)} budget, but tasks that run twice as long cost ${usd(long.costPerTask)}.`, fix: "Leave headroom: a cheaper model for easy steps or a lower step cap." });
      else add({ ...t, status: "pass", detail: `${usd(agent.costPerTask)} a task against a ${usd(budget)} budget (${usd(agent.monthlyCost)} a month).` });
    }
  }

  {
    const t = {
      id: "latency-sla",
      family: "inference" as const,
      title: "Latency budget",
      simulates: "Time to the first words the user sees, and to the finished task, at peak load.",
    };
    if (p.firstOutputSlaMs === undefined || p.taskSlaMs === undefined)
      add({ ...t, status: "na", detail: `No latency target set. First output ${secs(agent.firstOutputMs)}, task ${secs(agent.taskTimeMs)}.` });
    else {
      const slowFirst = agent.firstOutputMs > p.firstOutputSlaMs;
      const slowTask = agent.taskTimeMs > p.taskSlaMs;
      if (slowFirst || slowTask)
        add({
          ...t,
          status: "fail",
          detail: [
            slowFirst ? `first output ${secs(agent.firstOutputMs)} vs target ${secs(p.firstOutputSlaMs)}` : "",
            slowTask ? `task ${secs(agent.taskTimeMs)} vs target ${secs(p.taskSlaMs)}` : "",
          ].filter(Boolean).join("; ") + ".",
          fix: "Stream tokens, use a faster model for the first step, run tools in parallel, cut steps or add quota so models are not queueing.",
        });
      else add({ ...t, status: "pass", detail: `First output ${secs(agent.firstOutputMs)} (target ${secs(p.firstOutputSlaMs)}), task ${secs(agent.taskTimeMs)} (target ${secs(p.taskSlaMs)}).` });
    }
  }

  // ─────────────── Quality, operations and compliance ───────────────

  {
    const t = {
      id: "release-gate",
      family: "quality" as const,
      title: "Silent regression",
      simulates: "Someone edits the prompt on Friday. Does anything stop a worse version reaching users?",
    };
    const evals = g.has("eval-pipeline");
    const pinned = g.has("prompt-registry");
    const flags = g.has("feature-flags");
    if (evals && pinned && flags) add({ ...t, status: "pass", detail: "Changes pass the eval gate, are pinned in the registry and roll out behind a flag with instant rollback." });
    else
      add({
        ...t,
        status: evals ? "warn" : "fail",
        detail: `Missing ${[!evals && "an Eval Pipeline (golden set, judge, release gate)", !pinned && "a Prompt + Model Registry (pin versions per run)", !flags && "Feature Flags (canary and kill switch)"].filter(Boolean).join(", ")}.`,
        fix: "Smoke test on every PR, golden set offline, 5% canary for a day, then ramp; rollback is a flag flip.",
      });
  }

  {
    const t = {
      id: "grounding",
      family: "quality" as const,
      title: "Ungrounded answer",
      simulates: "The model states a confident fact or citation that is not in any source.",
    };
    const retrieval = g.has("retrieval-service") || g.has("vector-db") || g.has("search");
    const verifier = g.has("output-verifier");
    if (p.groundingCritical)
      add(
        verifier
          ? { ...t, status: "pass", detail: "An output verifier checks every claim against its source before anyone sees it." }
          : { ...t, status: "fail", detail: "A plausible wrong answer is the worst failure here, and nothing checks claims against sources.", fix: "Add an Output Verifier that checks each claim, number and citation; send failures to a person." }
      );
    else if (retrieval || verifier) add({ ...t, status: "pass", detail: "Answers are grounded in retrieved sources." });
    else add({ ...t, status: "warn", detail: "Answers come from the model's memory alone.", fix: "Ground answers with retrieval (RAG) and ask for citations." });
  }

  {
    const t = {
      id: "forensics",
      family: "quality" as const,
      title: "Incident forensics",
      simulates: "A customer reports a bad action from last Tuesday. Can you show exactly what happened and why?",
    };
    const traces = g.has("llm-tracing");
    const audit = g.has("audit-log");
    if (traces && (!p.audit || audit))
      add({ ...t, status: "pass", detail: `Every step, tool call and token count is traced${p.audit ? ", with a write-once audit log of who did what" : ""}.` });
    else
      add({
        ...t,
        status: !traces && !g.has("monitoring") ? "fail" : p.audit && !audit ? "fail" : "warn",
        detail: !traces
          ? "There are no step-level traces: you cannot see which prompt, tool result or model version caused it."
          : "Regulated actions have no audit log: you cannot prove who approved what.",
        fix: !traces ? "Add LLM Tracing (spans per step) plus Trace Replay to rebuild a bad run." : "Add a write-once Audit Log naming the human owner of every agent action.",
      });
  }

  {
    const t = {
      id: "erasure",
      family: "quality" as const,
      title: "Right to be forgotten",
      simulates: "A user asks you to delete everything you hold about them.",
    };
    const memory = g.has("long-term-memory");
    const erasure = g.has("retention-erasure");
    if (!p.erasure && !memory) add({ ...t, status: "na", detail: "No erasure duty and no long-term memory." });
    else if (erasure) add({ ...t, status: "pass", detail: "An erasure job reaches every store, index, memory and trace." });
    else
      add({
        ...t,
        status: p.erasure ? "fail" : "warn",
        detail: memory ? "The agent remembers users but nothing can delete a user from memory, indexes and traces." : "Erasure is required but no job removes a user from every copy.",
        fix: "Add Retention + Erasure; prove it by planting a canary user and checking they vanish from every store.",
      });
  }

  return results;
}

/** Counts per status, for summaries and scoring. */
export function summarizeTests(results: AgentTestResult[]) {
  const applicable = results.filter((r) => r.status !== "na");
  return {
    total: applicable.length,
    pass: applicable.filter((r) => r.status === "pass").length,
    warn: applicable.filter((r) => r.status === "warn").length,
    fail: applicable.filter((r) => r.status === "fail").length,
  };
}
