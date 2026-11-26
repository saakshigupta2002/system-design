import type { Node } from "@xyflow/react";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { Problem } from "@/types/problem";
import type { AgentWorkload } from "@/types/simulation";
import { MODEL_ROLES, roleOf } from "@/data/roles";
import { DEFAULT_AGENT_WORKLOAD, LOOP_ROLES } from "@/engine/agentSim";

/** True when the problem is scored and tested as an agentic system. */
export function isAgenticProblem(problem: Problem | undefined): boolean {
  return problem?.kind === "agentic" && !!problem.agentic;
}

/** True when the canvas holds a model or an agent loop. */
export function hasAiNodes(nodes: Node<ComponentNodeData>[]): boolean {
  return nodes.some((n) => {
    const r = roleOf(n.data?.componentId ?? "");
    return MODEL_ROLES.has(r) || LOOP_ROLES.has(r);
  });
}

/**
 * The workload a design is simulated with, or undefined for a classic run.
 * Agentic problems bring their own. With no problem selected, a canvas that
 * holds AI pieces runs a default workload (6 steps when it has an agent
 * loop). Classic problems stay classic even if an LLM is drawn.
 */
export function agentWorkloadFor(
  problem: Problem | undefined,
  nodes: Node<ComponentNodeData>[],
  override?: Partial<AgentWorkload>
): AgentWorkload | undefined {
  let base: AgentWorkload | undefined;
  if (isAgenticProblem(problem)) base = problem!.agentic!.workload;
  else if (!problem && hasAiNodes(nodes)) {
    const loop = nodes.some((n) => LOOP_ROLES.has(roleOf(n.data?.componentId ?? "")));
    base = { ...DEFAULT_AGENT_WORKLOAD, stepsPerTask: loop ? 6 : 1 };
  }
  return base ? { ...base, ...(override ?? {}) } : undefined;
}
