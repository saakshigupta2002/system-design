import type { Edge, Node } from "@xyflow/react";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { Problem } from "@/types/problem";
import { runSimulation } from "@/engine/simulator";
import { runAgentTests } from "@/engine/agentTests";
import { agentWorkloadFor } from "./agentWorkload";

/** How an AI coach or interviewer should approach an agentic design. */
export const AGENTIC_COACHING =
  "This is an agentic AI system. Probe what generic system design misses: what the agent may do on its own (autonomy level), " +
  "prompt injection from user text and from retrieved or tool content, tool permissions and the policy engine, human approval for " +
  "irreversible actions, idempotent actions (action ledger), durable runs, provider outage and fallback, token quotas at peak, " +
  "cost per task, time to first token, evals and the release gate, tracing, tenant isolation, personal data and erasure.";

/**
 * Lines describing an AI design for a model prompt: the problem's agentic
 * profile, the agent simulation at peak and the agent tests that fail or
 * warn. Empty for classic designs.
 */
export function agenticContextLines(
  problem: Problem | undefined,
  nodes: Node<ComponentNodeData>[],
  edges: Edge[]
): string[] {
  const workload = agentWorkloadFor(problem, nodes);
  if (!workload) return [];
  const lines: string[] = ["", AGENTIC_COACHING];
  const a = problem?.agentic;
  if (a) {
    lines.push(
      `Agentic profile: autonomy ${a.autonomy}, ${a.multiTenant ? "multi-tenant" : "single organisation"}, ${a.dataClass} data, runs last ${a.runLength}, ` +
        `budget $${a.budgetPerTaskUsd} per task, first output under ${a.firstOutputSlaMs} ms, task under ${a.taskSlaMs} ms. Patterns: ${a.patterns.join(", ")}.`
    );
  }
  if (nodes.length === 0) return lines;
  const rps = problem ? Math.max(0.01, problem.requirements.readsPerSec + problem.requirements.writesPerSec) : 1;
  const storageGB = problem?.requirements.storageGB ?? 0;
  const m = runSimulation(nodes, edges, rps, new Set(), storageGB, workload).agent;
  if (m) {
    const busiest = Math.round(Math.max(0, ...m.models.map((x) => x.utilization)) * 100);
    lines.push(
      `Agent simulation at ${rps} tasks/s: $${m.costPerTask.toFixed(4)} per task, first output ${Math.round(m.firstOutputMs)} ms, ` +
        `task ${Math.round(m.taskTimeMs)} ms, ${m.llmCallsPerSec.toFixed(1)} model calls/s, busiest model at ${busiest}% of quota, ` +
        `step cap ${m.stepCap ?? "none"}.`
    );
  }
  const tests = runAgentTests({ nodes, edges, problem, rps, workload, storageGB });
  const open = tests.filter((t) => t.status === "fail" || t.status === "warn");
  if (open.length) {
    lines.push("Agent tests not passing: " + open.map((t) => `${t.title} (${t.status}): ${t.detail}`).join(" | "));
  } else if (tests.length) {
    lines.push("Every applicable agent test passes.");
  }
  return lines;
}
