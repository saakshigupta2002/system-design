/**
 * Agent simulation: tokens, cost, quotas and the agent loop.
 *
 * The classic simulator moves requests per second through the graph. With an
 * agent workload it also:
 *   - multiplies traffic out of a loop node (agent runtime, workflow engine):
 *     every task makes `stepsPerTask` model calls and
 *     `stepsPerTask × toolCallsPerStep` tool calls;
 *   - gives each model node a capacity from its provider quota (tokens and
 *     requests per minute) instead of a fixed QPS, so replicas = quota units;
 *   - treats wires back into the loop node as responses, not cycles.
 * Then this module turns the flows into cost per task, tokens per minute
 * against quota, first output time and task time.
 */

import type { Edge, Node } from "@xyflow/react";
import type { ComponentNodeData } from "@/store/canvasStore";
import type {
  AgentMetrics,
  AgentWorkload,
  ModelUsage,
  NodeMetrics,
} from "@/types/simulation";
import type { ModelTier } from "@/types/component";
import {
  MODEL_PATH_ROLES,
  MODEL_ROLES,
  OFF_PATH_ROLES,
  TOOL_ROLES,
  roleOf,
  type ComponentRole,
} from "@/data/roles";
import { CACHED_QUOTA_SHARE, MODEL_TIERS, PER_CALL_COST } from "@/data/aiPricing";
import { maxStepsOf, modelTierOf } from "@/lib/aiConfig";

/** Roles that run a loop of steps: each step calls the model path once. */
export const LOOP_ROLES = new Set<ComponentRole>(["agent-orchestrator", "workflow-engine"]);

/** Model roles whose capacity comes from a token quota or GPU servers. */
const QUOTA_MODEL_ROLES = new Set<ComponentRole>(["llm", "model-server"]);

export const DEFAULT_AGENT_WORKLOAD: AgentWorkload = {
  stepsPerTask: 1,
  inputTokens: 4000,
  cachedShare: 0.5,
  outputTokens: 400,
  toolCallsPerStep: 1,
  tasksPerDay: 50_000,
  streaming: true,
};

/** Tokens one call counts against the quota: uncached input, cached input
 *  at 10%, plus output. */
export function quotaTokensPerCall(w: AgentWorkload): number {
  const cached = w.inputTokens * w.cachedShare;
  return w.inputTokens - cached + cached * CACHED_QUOTA_SHARE + w.outputTokens;
}

/** Model calls per second one quota unit (one replica) can serve. */
export function modelCallCapacity(tier: ModelTier, w: AgentWorkload): number {
  const t = MODEL_TIERS[tier];
  const byRequests = t.rpmQuota / 60;
  const byTokens = t.tpmQuota / 60 / Math.max(1, quotaTokensPerCall(w));
  return Math.min(byRequests, byTokens);
}

/** Time for one model call: first token plus generating the output. */
export function modelCallMs(tier: ModelTier, w: AgentWorkload, ttftOverride?: number): number {
  const t = MODEL_TIERS[tier];
  return (ttftOverride ?? t.ttftMs) + (w.outputTokens / t.outTokensPerSec) * 1000;
}

/** USD for one model call on a token-priced tier (0 for self-hosted). */
export function modelCallUsd(tier: ModelTier, w: AgentWorkload): number {
  const t = MODEL_TIERS[tier];
  const cached = w.inputTokens * w.cachedShare;
  const fresh = w.inputTokens - cached;
  return (fresh * t.inPerM + cached * t.cacheReadPerM + w.outputTokens * t.outPerM) / 1e6;
}

/** Give every quota-priced model node its capacity and per-call latency for
 *  this workload. Other nodes pass through untouched. */
export function applyModelCapacity(
  node: Node<ComponentNodeData>,
  w: AgentWorkload
): Node<ComponentNodeData> {
  if (!QUOTA_MODEL_ROLES.has(roleOf(node.data.componentId))) return node;
  const tier = modelTierOf(node.data);
  return {
    ...node,
    data: { ...node.data, maxQPS: modelCallCapacity(tier, w), latencyMs: modelCallMs(tier, w, node.data.ttftMs) },
  };
}

/** A wire from the model or a tool back into a loop node is the response to
 *  a call, not a new request, so it is left out of the traffic graph. */
export function isReturnEdge(
  edge: Edge,
  nodeMap: Map<string, Node<ComponentNodeData>>
): boolean {
  const s = nodeMap.get(edge.source)?.data.componentId;
  const t = nodeMap.get(edge.target)?.data.componentId;
  if (!s || !t) return false;
  const sr = roleOf(s);
  return LOOP_ROLES.has(roleOf(t)) && (MODEL_PATH_ROLES.has(sr) || TOOL_ROLES.has(sr));
}

/** How much a loop node multiplies traffic to one child, per task. */
export function loopMultiplier(
  parentComponentId: string,
  childComponentId: string,
  w: AgentWorkload
): number {
  if (!LOOP_ROLES.has(roleOf(parentComponentId))) return 1;
  const childRole = roleOf(childComponentId);
  if (MODEL_PATH_ROLES.has(childRole)) return w.stepsPerTask;
  if (TOOL_ROLES.has(childRole)) return w.stepsPerTask * w.toolCallsPerStep;
  return 1;
}

/** Longest synchronous path latency from each start node, walking only edges
 *  the user waits on. `exclusive` leaves out the start node's own latency.
 *  `allow` limits which nodes the walk may enter. */
function longestFrom(
  starts: string[],
  edges: Edge[],
  nodeMap: Map<string, Node<ComponentNodeData>>,
  metrics: Map<string, NodeMetrics>,
  allow: (componentId: string) => boolean = () => true,
  exclusive = false
): Map<string, number> {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if ((e.data as { async?: boolean } | undefined)?.async === true) continue;
    const t = nodeMap.get(e.target)?.data.componentId;
    if (!t || OFF_PATH_ROLES.has(roleOf(t)) || !allow(t)) continue;
    if (!adj.has(e.source)) adj.set(e.source, []);
    adj.get(e.source)!.push(e.target);
  }
  const lat = (id: string) => metrics.get(id)?.latencyMs ?? 0;
  const dist = new Map<string, number>();
  const visit = (id: string, d: number, seen: Set<string>) => {
    if ((dist.get(id) ?? -1) >= d) return;
    dist.set(id, d);
    for (const c of adj.get(id) ?? []) {
      if (seen.has(c)) continue; // ignore any remaining loop
      seen.add(c);
      visit(c, d + lat(c), seen);
      seen.delete(c);
    }
  };
  for (const s of starts) visit(s, exclusive ? 0 : lat(s), new Set([s]));
  return dist;
}

/** Turn a finished simulation into tokens, cost and agent latency. */
export function computeAgentMetrics(
  nodes: Node<ComponentNodeData>[],
  edges: Edge[],
  metrics: Map<string, NodeMetrics>,
  w: AgentWorkload,
  tasksPerSec: number
): AgentMetrics {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const roleOfNode = (id: string) => roleOf(nodeMap.get(id)?.data.componentId ?? "");
  const rps = Math.max(tasksPerSec, 1e-9);

  // ── Model usage and cost ──
  const models: ModelUsage[] = [];
  let modelUsdPerSec = 0;
  let gpuUsdPerMonth = 0;
  let cacheSavingsPerSec = 0;
  for (const n of nodes) {
    if (!QUOTA_MODEL_ROLES.has(roleOf(n.data.componentId))) continue;
    const m = metrics.get(n.id);
    const calls = m?.incomingQPS ?? 0;
    const tier = modelTierOf(n.data);
    const spec = MODEL_TIERS[tier];
    const replicas = n.data.replicas ?? 1;
    const usdPerSec = calls * modelCallUsd(tier, w);
    modelUsdPerSec += usdPerSec;
    if (spec.hourlyUsd) gpuUsdPerMonth += spec.hourlyUsd * replicas * 730;
    const cached = w.inputTokens * w.cachedShare;
    cacheSavingsPerSec += (calls * cached * (spec.inPerM - spec.cacheReadPerM)) / 1e6;
    models.push({
      nodeId: n.id,
      label: n.data.label,
      tier,
      callsPerSec: calls,
      tokensPerMin: calls * quotaTokensPerCall(w) * 60,
      quotaPerMin: spec.tpmQuota * replicas,
      utilization: m?.utilization ?? 0,
      costPerSec: usdPerSec,
    });
  }

  // ── Tools, guardrails and other priced calls ──
  let toolUsdPerSec = 0;
  let guardUsdPerSec = 0;
  for (const n of nodes) {
    const role = roleOf(n.data.componentId);
    const price = PER_CALL_COST[role];
    if (!price) continue;
    const calls = metrics.get(n.id)?.incomingQPS ?? 0;
    if (role === "guardrails") guardUsdPerSec += calls * price.usd;
    else toolUsdPerSec += calls * price.usd;
  }

  const monthlyTasks = Math.max(1, w.tasksPerDay * 30);
  const perTask = {
    models: modelUsdPerSec / rps,
    tools: toolUsdPerSec / rps,
    guardrails: guardUsdPerSec / rps,
    gpus: gpuUsdPerMonth / monthlyTasks,
  };
  const variablePerTask = perTask.models + perTask.tools + perTask.guardrails;
  const costPerTask = variablePerTask + perTask.gpus;

  // ── Loop and step cap ──
  const loopNodes = nodes.filter(
    (n) =>
      LOOP_ROLES.has(roleOf(n.data.componentId)) &&
      edges.some((e) => e.source === n.id && MODEL_PATH_ROLES.has(roleOfNode(e.target)))
  );
  const hasLoop = loopNodes.length > 0;
  const caps = loopNodes
    .filter((n) => roleOf(n.data.componentId) === "agent-orchestrator")
    .map((n) => maxStepsOf(n.data));
  const uncapped = caps.some((c) => c === undefined);
  const stepCap = caps.length === 0 || uncapped ? undefined : Math.min(...(caps as number[]));
  const costAtCapPerTask = !hasLoop
    ? costPerTask
    : caps.length > 0 && uncapped
      ? Infinity
      : stepCap !== undefined
        ? (variablePerTask * stepCap) / Math.max(1, w.stepsPerTask) + perTask.gpus
        : costPerTask;

  // ── Latency ──
  const roots = nodes.filter((n) => !edges.some((e) => e.target === n.id) && edges.some((e) => e.source === n.id));
  const clientRoots = roots.filter((n) => roleOf(n.data.componentId) === "client");
  const entries = (clientRoots.length > 0 ? clientRoots : roots).map((n) => n.id);
  const fromEntry = longestFrom(entries, edges, nodeMap, metrics);
  const lat = (id: string) => metrics.get(id)?.latencyMs ?? 0;
  const modelNodes = nodes.filter((n) => MODEL_ROLES.has(roleOf(n.data.componentId)));
  const busiest = [...models].sort((a, b) => b.callsPerSec - a.callsPerSec)[0];
  const primary = busiest ? nodeMap.get(busiest.nodeId) : modelNodes[0];
  const primaryTier = primary ? modelTierOf(primary.data) : "medium";
  const ttft = primary?.data.ttftMs ?? MODEL_TIERS[primaryTier].ttftMs;

  let firstOutputMs: number;
  let taskTimeMs: number;
  if (hasLoop) {
    // The loop the user waits on: the busiest one, not a side branch.
    const loop = [...loopNodes].sort(
      (a, b) =>
        (metrics.get(b.id)?.incomingQPS ?? 0) - (metrics.get(a.id)?.incomingQPS ?? 0) ||
        Number(fromEntry.has(b.id)) - Number(fromEntry.has(a.id))
    )[0];
    const toLoop = fromEntry.get(loop.id) ?? lat(loop.id);
    // One step: the model path, then the tool calls, out of the loop node.
    const viaModel = longestFrom([loop.id], edges, nodeMap, metrics, (c) => MODEL_PATH_ROLES.has(roleOf(c)), true);
    // Average over the models by the share of calls each one serves (a
    // gateway sending 75% to a fast model makes the typical step fast).
    const totalCalls = models.reduce((s, m) => s + m.callsPerSec, 0);
    const modelStepMs =
      totalCalls > 0
        ? models.reduce((s, m) => s + (m.callsPerSec / totalCalls) * (viaModel.get(m.nodeId) ?? 0), 0)
        : Math.max(0, ...modelNodes.map((n) => viaModel.get(n.id) ?? 0));
    const viaTools = longestFrom([loop.id], edges, nodeMap, metrics, (c) => !MODEL_PATH_ROLES.has(roleOf(c)), true);
    const toolMs = Math.max(0, ...viaTools.values());
    taskTimeMs = toLoop + w.stepsPerTask * (modelStepMs + w.toolCallsPerStep * toolMs);
    const toModel = toLoop + Math.max(0, modelStepMs - (primary ? lat(primary.id) : 0));
    firstOutputMs = w.streaming ? toModel + ttft : taskTimeMs;
  } else {
    const reached = modelNodes.map((n) => fromEntry.get(n.id)).filter((d): d is number => d !== undefined);
    taskTimeMs = Math.max(0, ...fromEntry.values());
    const toModel = reached.length > 0 && primary ? (fromEntry.get(primary.id) ?? 0) - lat(primary.id) : 0;
    firstOutputMs = w.streaming && primary ? toModel + ttft : taskTimeMs;
  }

  return {
    workload: w,
    tasksPerSec,
    hasLoop,
    llmCallsPerSec: models.reduce((s, m) => s + m.callsPerSec, 0),
    models,
    costPerTask,
    costBreakdown: perTask,
    monthlyCost: variablePerTask * monthlyTasks + gpuUsdPerMonth,
    promptCacheSavingsPerTask: cacheSavingsPerSec / rps,
    firstOutputMs,
    taskTimeMs,
    stepCap,
    costAtCapPerTask,
  };
}
