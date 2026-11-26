import type { AiNodeConfig } from "@/types/component";

export interface ProblemRequirements {
  readsPerSec: number;
  writesPerSec: number;
  storageGB: number;
  latencyMs: number;
  users: string; // e.g. "100M DAU"
}

export interface ProblemHint {
  title: string;
  content: string;
}

/** One box in a reference diagram. Give it an `id` when the same component
 *  appears twice (a small and a large LLM); edges then point at the id. */
export interface ReferenceNode {
  componentId: string;
  x: number;
  y: number;
  id?: string;
  label?: string;
  replicas?: number;
  /** Agentic settings the box opens with (tier, tool access, step cap). */
  config?: AiNodeConfig;
}

export interface ReferenceEdge {
  /** A node `id`, or a componentId when that node has no id. */
  source: string;
  target: string;
  /** Routing share out of a splitter (gateway, model gateway). */
  weight?: number;
  /** Hand-off that the user does not wait for. */
  async?: boolean;
}

export interface ReferenceSolution {
  nodes: ReferenceNode[];
  edges: ReferenceEdge[];
}

/** A valid alternative approach to a problem — there's rarely one right answer.
 *  Short text, shown alongside the reference so learners see the design space. */
export interface AlternativeApproach {
  name: string;
  note: string;
  /** Optional loadable diagram for this approach (same shape as the reference). */
  solution?: ReferenceSolution;
}

export interface Problem {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  description: string;
  requirements: ProblemRequirements;
  constraints: string[];
  hints: ProblemHint[];
  referenceSolution: ReferenceSolution;
  tags: string[];
  /** Optional: 2–3 alternative architectures with their trade-offs. */
  alternatives?: AlternativeApproach[];
}
