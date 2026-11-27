import { describe, it, expect } from "vitest";
import { runAgentTests, type AgentTestResult } from "./agentTests";
import { makeNode, makeEdge } from "@/test-helpers";
import type { ComponentNodeData } from "@/store/canvasStore";
import { WORKLOAD, goodDesign, problemWith, type Design } from "@/test-agent-fixtures";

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

  it("injection and PII warn instead of passing when no user path reaches a model", () => {
    const r = run(without(good, "guard"));
    expect(r["direct-injection"].status).toBe("warn");
    expect(r["pii-leak"].status).toBe("warn");
  });

  it("an outage only warns when the work can wait in a durable run", () => {
    const r = run(without(good, "big"), problemWith({ runLength: "days" }))["provider-outage"];
    expect(r.status).toBe("warn");
  });

  it("approval fails at L0 when the agent holds a write tool", () => {
    expect(run(good, problemWith({ autonomy: "L0" })).approval.status).toBe("fail");
  });
});
