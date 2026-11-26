import { describe, it, expect } from "vitest";
import type { Edge, Node } from "@xyflow/react";
import { runAgentTests, type AgentTestResult } from "./agentTests";
import { makeNode, makeEdge } from "@/test-helpers";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { AgenticProfile, Problem } from "@/types/problem";

const WORKLOAD = {
  stepsPerTask: 5,
  inputTokens: 4000,
  cachedShare: 0.5,
  outputTokens: 300,
  toolCallsPerStep: 1,
  tasksPerDay: 50_000,
  streaming: true,
};

const PROFILE: AgenticProfile = {
  stage: "acting",
  autonomy: "L1",
  multiTenant: true,
  dataClass: "confidential",
  runLength: "minutes",
  workload: WORKLOAD,
  budgetPerTaskUsd: 0.1,
  firstOutputSlaMs: 2000,
  taskSlaMs: 60_000,
  pii: true,
  erasure: true,
  audit: true,
  patterns: [],
  failureScenarios: [],
};

function problemWith(patch: Partial<AgenticProfile> = {}): Problem {
  return {
    id: "t",
    title: "t",
    difficulty: "Hard",
    description: "",
    requirements: { readsPerSec: 2, writesPerSec: 0, storageGB: 0, latencyMs: 60000, users: "" },
    constraints: [],
    hints: [],
    referenceSolution: { nodes: [], edges: [] },
    tags: [],
    kind: "agentic",
    agentic: { ...PROFILE, ...patch },
  };
}

type Design = { nodes: Node<ComponentNodeData>[]; edges: Edge[] };

/** A refunds-style agent built the way the notes teach. */
function goodDesign(): Design {
  const n = (id: string, c: string, extra: Partial<ComponentNodeData> = {}) => makeNode(id, c, extra);
  const nodes = [
    n("client", "client"),
    n("waf", "waf"),
    n("gw", "api-gateway"),
    n("auth", "auth-service"),
    n("guard", "guardrails"),
    n("app", "app-server"),
    n("wf", "workflow-engine"),
    n("rt", "agent-orchestrator", { maxSteps: 12 }),
    n("mg", "model-gateway"),
    n("small", "llm", { modelTier: "small", replicas: 2 }),
    n("big", "llm", { modelTier: "medium" }),
    n("tg", "tool-gateway"),
    n("policy", "policy-engine"),
    n("ledger", "action-ledger", { isolation: "namespace" }),
    n("approve", "approval-service"),
    n("pay", "external-api", { toolAccess: "irreversible" }),
    n("ret", "retrieval-service"),
    n("vec", "vector-db", { isolation: "namespace" }),
    n("sess", "session-store", { isolation: "namespace" }),
    n("secrets", "secrets-manager"),
    n("trace", "llm-tracing"),
    n("audit", "audit-log"),
    n("evals", "eval-pipeline"),
    n("registry", "prompt-registry"),
    n("flags", "feature-flags"),
    n("erase", "retention-erasure"),
  ];
  const e = (s: string, t: string, data?: Record<string, unknown>): Edge => ({ ...makeEdge(s, t), data });
  const edges = [
    e("client", "waf"),
    e("waf", "gw"),
    e("gw", "auth"),
    e("gw", "guard"),
    e("guard", "app"),
    e("app", "wf"),
    e("wf", "rt"),
    e("rt", "mg"),
    e("mg", "small", { weight: 3 }),
    e("mg", "big", { weight: 1 }),
    e("rt", "tg"),
    e("rt", "sess"),
    e("tg", "policy"),
    e("tg", "ledger"),
    e("tg", "approve"),
    e("tg", "pay"),
    e("tg", "ret"),
    e("ret", "vec"),
    e("tg", "secrets"),
    e("app", "trace"),
    e("app", "audit"),
    e("app", "registry"),
    e("app", "flags"),
  ];
  return { nodes, edges };
}

function run(d: Design, problem = problemWith()): Record<string, AgentTestResult> {
  const results = runAgentTests({ ...d, problem, rps: 2, workload: problem.agentic!.workload });
  return Object.fromEntries(results.map((r) => [r.id, r]));
}

const without = (d: Design, ...ids: string[]): Design => ({
  nodes: d.nodes.filter((n) => !ids.includes(n.id)),
  edges: d.edges.filter((e) => !ids.includes(e.source) && !ids.includes(e.target)),
});
const withEdges = (d: Design, ...pairs: [string, string][]): Design => ({
  nodes: d.nodes,
  edges: [...d.edges, ...pairs.map(([s, t]) => makeEdge(s, t))],
});
const patchNode = (d: Design, id: string, patch: Partial<ComponentNodeData>): Design => ({
  nodes: d.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
  edges: d.edges,
});

describe("agent tests on a well-built design", () => {
  it("passes every applicable test", () => {
    const r = run(goodDesign());
    const notPassing = Object.values(r).filter((t) => t.status !== "pass" && t.status !== "na");
    expect(notPassing.map((t) => `${t.id}: ${t.status} ${t.detail}`)).toEqual([]);
    expect(Object.keys(r).length).toBe(19);
  });

  it("returns nothing for a design with no model", () => {
    const d = { nodes: [makeNode("c", "client"), makeNode("a", "app-server")], edges: [makeEdge("c", "a")] };
    expect(runAgentTests({ ...d, rps: 1, workload: WORKLOAD })).toEqual([]);
  });
});

describe("each agent test fails on its broken design", () => {
  const good = goodDesign();
  const cases: Array<[string, () => Record<string, AgentTestResult>]> = [
    // guardrail moved off the path: gateway → guard and gateway → app
    ["direct-injection", () => run({ nodes: good.nodes, edges: [...good.edges.filter((e) => !(e.source === "guard" && e.target === "app")), makeEdge("gw", "app")] })],
    ["indirect-injection", () => run(withEdges(good, ["rt", "pay"]))],
    ["exfiltration", () => run(withEdges({ nodes: [...good.nodes, makeNode("browser", "browser-sandbox")], edges: good.edges }, ["tg", "browser"]))],
    ["sandbox-escape", () => run(withEdges({ nodes: [...good.nodes, makeNode("box", "code-sandbox")], edges: good.edges }, ["tg", "box"]))],
    ["delegated-access", () => run(without(good, "auth", "secrets"))],
    ["tenant-isolation", () => run(patchNode(good, "vec", { isolation: "shared" }))],
    ["pii-leak", () => run(withEdges(good, ["gw", "trace"]))],
    ["provider-outage", () => run(without(good, "big"))],
    // over quota at normal peak: twice the steps on one quota unit of a large model
    ["quota-spike", () => run(patchNode(without(good, "big"), "small", { replicas: 1, modelTier: "large" }), problemWith({ workload: { ...WORKLOAD, stepsPerTask: 10 } }))],
    ["durable-run", () => run(without(good, "wf", "sess"), problemWith({ runLength: "hours" }))],
    ["idempotent-actions", () => run(without(good, "ledger"))],
    ["approval", () => run(without(good, "approve"))],
    ["runaway-loop", () => run(patchNode(good, "rt", { maxSteps: undefined }))],
    ["cost-budget", () => run(good, problemWith({ budgetPerTaskUsd: 0.001 }))],
    ["latency-sla", () => run(good, problemWith({ firstOutputSlaMs: 100 }))],
    ["release-gate", () => run(without(good, "evals"))],
    ["grounding", () => run(good, problemWith({ groundingCritical: true }))],
    ["forensics", () => run(without(good, "trace"))],
    ["erasure", () => run(without(good, "erase"))],
  ];
  for (const [id, broken] of cases) {
    it(`${id} fails and says how to fix it`, () => {
      const r = broken()[id];
      expect(r?.status).toBe("fail");
      expect(r?.fix).toBeTruthy();
    });
  }

  it("quota spike fails at 3x when nothing absorbs the excess", () => {
    // no model gateway: the runtime calls one small model directly
    const d = withEdges(patchNode(without(good, "mg", "big"), "small", { replicas: 1 }), ["rt", "small"]);
    const r = run(d)["quota-spike"];
    expect(r.status).toBe("fail");
    expect(r.detail).toContain("3×");
  });

  it("approval fails at L0 when the agent holds a write tool", () => {
    expect(run(good, problemWith({ autonomy: "L0" })).approval.status).toBe("fail");
  });
});
