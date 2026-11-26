import type { Edge, Node } from "@xyflow/react";
import { makeNode, makeEdge } from "@/test-helpers";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { AgenticProfile, Problem } from "@/types/problem";

/** Shared fixtures for the agent tests and the agentic rubric: a refunds
 *  style agent built the way the notes teach, plus helpers to break it. */

export const WORKLOAD = {
  stepsPerTask: 5,
  inputTokens: 4000,
  cachedShare: 0.5,
  outputTokens: 300,
  toolCallsPerStep: 1,
  tasksPerDay: 50_000,
  streaming: true,
};

export const PROFILE: AgenticProfile = {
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

export function problemWith(patch: Partial<AgenticProfile> = {}): Problem {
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

export type Design = { nodes: Node<ComponentNodeData>[]; edges: Edge[] };

/** A refunds-style agent built the way the notes teach. */
export function goodDesign(): Design {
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

