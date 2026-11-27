import { PROBLEMS, getProblemById } from "@/data/problems";
import { useCanvasStore } from "@/store/canvasStore";
import type { ReferenceSolution } from "@/types/problem";
import { solutionToGraph } from "./solutionGraph";

/**
 * Opens the reference solution for a problem in a new read-only canvas tab.
 * Shared by the top-bar "Reference" button and the empty-state card so the
 * two can't drift apart.
 *
 * Edges in the schema reference endpoints by componentId, so we map each
 * componentId to its first node id (exact match — no prefix collisions like
 * "app" matching "app-server").
 *
 * @returns true if a reference was opened, false if the problem has none.
 */
/** Build canvas nodes/edges from a reference diagram and open them in a
 *  read-only tab. Shared by the reference and alternatives. */
export function openSolutionOnCanvas(
  solution: ReferenceSolution,
  tabId: string,
  label: string
): boolean {
  if (!solution || solution.nodes.length === 0) return false;
  const { nodes: refNodes, edges: refEdges } = solutionToGraph(solution);
  useCanvasStore.getState().addTab({
    id: tabId,
    label,
    nodes: refNodes,
    edges: refEdges,
    readOnly: true,
  });
  return true;
}

export function openReferenceSolution(problemId: string): boolean {
  const problem = PROBLEMS.find((p) => p.id === problemId);
  if (!problem) return false;
  return openSolutionOnCanvas(problem.referenceSolution, `ref-${problem.id}`, `${problem.title} (Reference)`);
}

/** Open a problem's alternative approach (by name) as a diagram, if it ships one. */
export function openAlternativeSolution(problemId: string, altName: string): boolean {
  const problem = getProblemById(problemId);
  const alt = problem?.alternatives?.find((a) => a.name === altName);
  if (!problem || !alt?.solution) return false;
  const slug = altName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return openSolutionOnCanvas(alt.solution, `alt-${problem.id}-${slug}`, `${problem.title} — ${alt.name}`);
}
