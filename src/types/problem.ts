import type { AiNodeConfig } from "@/types/component";
import type { AgentWorkload } from "@/types/simulation";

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

/** The seven stages agentic problems are learned in, easiest first. */
export type AgenticStage =
  | "read-only"
  | "acting"
  | "production"
  | "people"
  | "real-time"
  | "building-block"
  | "capstone";

/** L0 suggests only · L1 acts after a person approves · L2 acts and reports,
 *  can be undone · L3 acts alone inside fixed limits. */
export type Autonomy = "L0" | "L1" | "L2" | "L3";

export type DataClass = "public" | "internal" | "confidential" | "regulated";

/** A failure the system must survive and the piece that catches it. */
export interface FailureScenario {
  failure: string;
  caughtBy: string;
}

/** Everything that makes a problem agentic: how autonomous it is, what is at
 *  stake and what one task costs in tokens. Drives the agent simulation, the
 *  agent tests and the agentic scoring rubric. */
export interface AgenticProfile {
  stage: AgenticStage;
  autonomy: Autonomy;
  /** Many customer organisations share the system. */
  multiTenant: boolean;
  dataClass: DataClass;
  /** How long one run can last. Minutes or more needs durable state. */
  runLength: "seconds" | "minutes" | "hours" | "days";
  workload: AgentWorkload;
  /** Ceiling on average USD per task. */
  budgetPerTaskUsd: number;
  /** Time to the first words or progress the user sees, ms. */
  firstOutputSlaMs: number;
  /** Time to a finished task, ms. */
  taskSlaMs: number;
  /** Personal data flows through prompts or traces. */
  pii?: boolean;
  /** Users can demand erasure, or records sit under holds. */
  erasure?: boolean;
  /** A plausible wrong answer is the worst failure. */
  groundingCritical?: boolean;
  /** Actions or data are regulated: every action needs an owner and a record. */
  audit?: boolean;
  /** Patterns the design uses, from the patterns page (RAG, Safe actions...). */
  patterns: string[];
  failureScenarios: FailureScenario[];
  /** Where it comes from in the study notes, e.g. "Q4" or "P5". */
  source?: string;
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
  /** Classic problems are scored on the web rubric; agentic ones on the
   *  agentic rubric with agent tests. Unset means classic. */
  kind?: "classic" | "agentic";
  /** Required when kind is "agentic". */
  agentic?: AgenticProfile;
}
