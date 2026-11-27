import { describe, it, expect } from "vitest";
import type { Node } from "@xyflow/react";
import { runSimulation } from "./simulator";
import { modelCallCapacity, modelCallUsd, quotaTokensPerCall } from "./agentSim";
import { makeNode, makeEdge } from "@/test-helpers";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { AgentWorkload } from "@/types/simulation";

const W: AgentWorkload = {
  stepsPerTask: 5,
  inputTokens: 4000,
  cachedShare: 0.5,
  outputTokens: 400,
  toolCallsPerStep: 1,
  tasksPerDay: 100_000,
  streaming: true,
};

function withData(n: Node<ComponentNodeData>, patch: Partial<ComponentNodeData>): Node<ComponentNodeData> {
  return { ...n, data: { ...n.data, ...patch } };
}

describe("agent workload maths", () => {
  it("counts cached input at 10% of the quota", () => {
    // 2000 fresh + 2000 cached × 0.1 + 400 out
    expect(quotaTokensPerCall(W)).toBe(2600);
  });

  it("derives model capacity from the token quota", () => {
    // 3M tokens a minute / 60 / 2600 ≈ 19.2 calls a second, below the 83/s request cap
    expect(modelCallCapacity("medium", W)).toBeCloseTo(19.23, 1);
  });

  it("prices one call with cached input at the cache-read price", () => {
    // (2000 × $2 + 2000 × $0.10 + 400 × $10) / 1M = $0.0082
    expect(modelCallUsd("medium", W)).toBeCloseTo(0.0082, 6);
  });
});

describe("agent simulation", () => {
  const client = makeNode("c", "client");
  const runtime = makeNode("rt", "agent-orchestrator");
  const llm = makeNode("m", "llm");
  const tools = makeNode("tg", "tool-gateway");

  it("multiplies model and tool calls by the loop and ignores return wires", () => {
    const res = runSimulation(
      [client, withData(runtime, { maxSteps: 10 }), withData(llm, { replicas: 3 }), tools],
      [makeEdge("c", "rt"), makeEdge("rt", "m"), makeEdge("m", "rt"), makeEdge("rt", "tg")],
      10,
      new Set(),
      0,
      W
    );
    expect(res.nodeMetrics.get("m")?.incomingQPS).toBeCloseTo(50);
    expect(res.nodeMetrics.get("tg")?.incomingQPS).toBeCloseTo(50);
    expect(res.warnings.some((w) => w.includes("Cycle"))).toBe(false);
    expect(res.agent?.llmCallsPerSec).toBeCloseTo(50);
    expect(res.agent?.costPerTask).toBeCloseTo(5 * 0.0082, 4);
    expect(res.agent?.stepCap).toBe(10);
    expect(res.agent?.costAtCapPerTask).toBeCloseTo(10 * 0.0082, 4);
  });

  it("flags a model over its quota and fixes it with more quota units", () => {
    const nodes = [client, runtime, llm];
    const edges = [makeEdge("c", "rt"), makeEdge("rt", "m")];
    const tight = runSimulation(nodes, edges, 10, new Set(), 0, W);
    expect(tight.bottleneckNodes).toContain("m"); // 50 calls/s vs ~19 capacity
    const roomy = runSimulation([client, runtime, withData(llm, { replicas: 4 })], edges, 10, new Set(), 0, W);
    expect(roomy.bottleneckNodes).not.toContain("m");
  });

  it("an uncapped agent loop has an unbounded runaway cost", () => {
    const res = runSimulation([client, runtime, withData(llm, { replicas: 4 })], [makeEdge("c", "rt"), makeEdge("rt", "m")], 10, new Set(), 0, W);
    expect(res.agent?.stepCap).toBeUndefined();
    expect(res.agent?.costAtCapPerTask).toBe(Infinity);
  });

  it("a semantic cache in front of the model removes its hit share", () => {
    const sc = makeNode("sc", "semantic-cache");
    const res = runSimulation(
      [client, makeNode("app", "app-server"), sc, withData(llm, { replicas: 2 })],
      [makeEdge("c", "app"), makeEdge("app", "sc"), makeEdge("sc", "m")],
      10,
      new Set(),
      0,
      { ...W, stepsPerTask: 1 }
    );
    // default semantic cache hit rate is 0.3
    expect(res.nodeMetrics.get("m")?.incomingQPS).toBeCloseTo(7);
  });

  it("a model gateway routes by weight and fails over when a model is down", () => {
    const gw = makeNode("gw", "model-gateway");
    const small = withData(makeNode("s", "llm"), { modelTier: "small", replicas: 2 });
    const big = withData(makeNode("b", "llm"), { modelTier: "medium", replicas: 2 });
    const nodes = [client, makeNode("app", "app-server"), gw, small, big];
    const edges = [
      makeEdge("c", "app"),
      makeEdge("app", "gw"),
      { ...makeEdge("gw", "s"), data: { weight: 3 } },
      { ...makeEdge("gw", "b"), data: { weight: 1 } },
    ];
    const w1 = { ...W, stepsPerTask: 1 };
    const res = runSimulation(nodes, edges, 8, new Set(), 0, w1);
    expect(res.nodeMetrics.get("s")?.incomingQPS).toBeCloseTo(6);
    expect(res.nodeMetrics.get("b")?.incomingQPS).toBeCloseTo(2);
    const down = runSimulation(nodes, edges, 8, new Set(["s"]), 0, w1);
    expect(down.nodeMetrics.get("b")?.incomingQPS).toBeCloseTo(8);
  });

  it("self-hosted models cost GPU hours, not tokens", () => {
    const gpu = withData(makeNode("g", "model-server"), { replicas: 2 });
    const res = runSimulation(
      [client, makeNode("app", "app-server"), gpu],
      [makeEdge("c", "app"), makeEdge("app", "g")],
      2,
      new Set(),
      0,
      { ...W, stepsPerTask: 1, tasksPerDay: 100_000 }
    );
    expect(res.agent?.costBreakdown.models).toBe(0);
    // 2 servers × $10.49 × 730 h spread over 3M tasks a month
    expect(res.agent?.costBreakdown.gpus).toBeCloseTo((2 * 10.49 * 730) / 3_000_000, 6);
  });

  it("first output streams after the first token; task time covers every step", () => {
    const res = runSimulation(
      [client, withData(runtime, { maxSteps: 10 }), withData(llm, { replicas: 4 })],
      [makeEdge("c", "rt"), makeEdge("rt", "m")],
      1,
      new Set(),
      0,
      W
    );
    const a = res.agent!;
    // medium tier: 900 ms first token, 400 tokens at 80/s = 5 s per call
    expect(a.firstOutputMs).toBeLessThan(1500);
    expect(a.taskTimeMs).toBeGreaterThan(5 * 5000);
  });

  it("a router's side calls see every request in an AI design", () => {
    const gw = makeNode("gw", "api-gateway");
    const auth = makeNode("auth", "auth-service");
    const app = makeNode("app", "app-server");
    const res = runSimulation(
      [client, gw, auth, app, withData(llm, { replicas: 2 })],
      [makeEdge("c", "gw"), makeEdge("gw", "auth"), makeEdge("gw", "app"), makeEdge("app", "m")],
      10,
      new Set(),
      0,
      { ...W, stepsPerTask: 1 }
    );
    expect(res.nodeMetrics.get("auth")?.incomingQPS).toBeCloseTo(10);
    expect(res.nodeMetrics.get("app")?.incomingQPS).toBeCloseTo(10);
  });

  it("a classic run carries no agent metrics", () => {
    const res = runSimulation([client, makeNode("app", "app-server")], [makeEdge("c", "app")], 100);
    expect(res.agent).toBeUndefined();
  });
});

describe("agent simulation graph walk", () => {
  const W1: AgentWorkload = { ...W, stepsPerTask: 1 };

  it("a data-path root does not block nodes it shares with the user path", () => {
    // ingestion: data-source → worker → vector-db; user: client → app → vector-db and app → llm
    const nodes = [
      makeNode("c", "client"),
      makeNode("app", "app-server"),
      makeNode("src", "data-source"),
      makeNode("w", "worker"),
      makeNode("v", "vector-db"),
      makeNode("db", "sql-db"),
      makeNode("m", "llm", { replicas: 2 }),
    ];
    const edges = [
      makeEdge("c", "app"),
      makeEdge("app", "v"),
      makeEdge("app", "m"),
      makeEdge("src", "w"),
      makeEdge("w", "v"),
      makeEdge("v", "db"),
    ];
    const res = runSimulation(nodes, edges, 10, new Set(), 0, W1);
    expect(res.warnings.some((w) => w.includes("Cycle"))).toBe(false);
    expect(res.nodeMetrics.get("v")?.incomingQPS).toBeCloseTo(10);
    expect(res.nodeMetrics.get("db")?.incomingQPS).toBeCloseTo(10); // passed on, not stuck
    expect(res.nodeMetrics.get("w")?.incomingQPS).toBe(0);
  });

  it("an experiment router can send real requests into a workflow", () => {
    const nodes = [makeNode("c", "client"), makeNode("x", "experiment-router"), makeNode("wf", "workflow-engine"), makeNode("m", "llm", { replicas: 2 })];
    const edges = [makeEdge("c", "x"), makeEdge("x", "wf"), makeEdge("wf", "m")];
    const res = runSimulation(nodes, edges, 10, new Set(), 0, W1);
    expect(res.nodeMetrics.get("wf")?.incomingQPS).toBeCloseTo(10);
  });

  it("task time follows the busiest loop, not a side branch", () => {
    // The side workflow comes first in node order on purpose.
    const nodes = [
      makeNode("src", "webhook-api"),
      makeNode("side", "workflow-engine"),
      makeNode("m2", "llm", { modelTier: "small" }),
      makeNode("c", "client"),
      makeNode("rt", "agent-orchestrator", { maxSteps: 10 }),
      makeNode("m", "llm", { replicas: 4 }),
    ];
    const edges = [makeEdge("c", "rt"), makeEdge("rt", "m"), makeEdge("src", "side"), makeEdge("side", "m2")];
    const res = runSimulation(nodes, edges, 1, new Set(), 0, W);
    expect(res.agent!.taskTimeMs).toBeGreaterThan(5 * 4000); // the 5-step agent on the medium model
  });
});

describe("offline operate pieces", () => {
  it("an eval pipeline fed by live feedback does not call its judge per request", () => {
    const nodes = [
      makeNode("c", "client"),
      makeNode("app", "app-server"),
      makeNode("m", "llm", { replicas: 2 }),
      makeNode("fb", "feedback-labels"),
      makeNode("ev", "eval-pipeline"),
      makeNode("judge", "llm", { modelTier: "medium" }),
    ];
    const edges = [makeEdge("c", "app"), makeEdge("app", "m"), makeEdge("app", "fb"), makeEdge("fb", "ev"), makeEdge("ev", "judge")];
    const res = runSimulation(nodes, edges, 10, new Set(), 0, { ...W, stepsPerTask: 1 });
    expect(res.nodeMetrics.get("fb")?.incomingQPS).toBeCloseTo(10);
    expect(res.nodeMetrics.get("judge")?.incomingQPS).toBe(0);
  });
});
