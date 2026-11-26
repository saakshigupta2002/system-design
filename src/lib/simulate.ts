import type { Edge, Node } from "@xyflow/react";
import type { ComponentNodeData } from "@/store/canvasStore";
import type { SimulationResult } from "@/types/simulation";
import { runSimulation } from "@/engine/simulator";
import { getProblemById } from "@/data/problems";
import { useAppStore } from "@/store/appStore";
import { useSimulationStore } from "@/store/simulationStore";
import { agentWorkloadFor } from "./agentWorkload";

/** Simulate the canvas the way the UI does everywhere: with the selected
 *  problem's storage target and, for AI designs, its agent workload plus any
 *  edits made in the Simulation tab. */
export function simulateCanvas(
  nodes: Node<ComponentNodeData>[],
  edges: Edge[],
  requestsPerSec: number,
  failed: Set<string> = new Set()
): SimulationResult {
  const problem = getProblemById(useAppStore.getState().selectedProblemId);
  const workload = agentWorkloadFor(problem, nodes, useSimulationStore.getState().agentOverride);
  return runSimulation(nodes, edges, requestsPerSec, failed, problem?.requirements.storageGB ?? 0, workload);
}
