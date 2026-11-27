export type ComponentCategory =
  | "client"
  | "networking"
  | "compute"
  | "storage"
  | "messaging"
  | "infrastructure"
  | "aws"
  | "gcp"
  | "ai"
  | "agent"
  | "saas";

/** Model size/price class for an LLM node. Prices live in data/aiPricing.ts. */
export type ModelTier = "small" | "medium" | "large" | "self-hosted" | "self-hosted-small";

/** What a tool can do to the outside world. Irreversible = money moves,
 *  messages send, records delete: the action cannot be undone. */
export type ToolAccess = "read" | "write" | "irreversible";

/** How a data store keeps tenants apart. */
export type Isolation = "shared" | "namespace" | "cell";

/** Per-node agentic settings, editable in the Inspect panel. A component's
 *  `ai` field gives the defaults a new node starts with. */
export interface AiNodeConfig {
  modelTier?: ModelTier;
  toolAccess?: ToolAccess;
  isolation?: Isolation;
  /** Model nodes only: a measured first-token time, ms, overriding the
   *  tier's typical one (e.g. a short cached prompt with thinking off). */
  ttftMs?: number;
  /** Agent runtime only: the hard cap on loop steps. Unset means no cap. */
  maxSteps?: number;
  /** Cache and semantic cache nodes: fraction of lookups served (0 to 1). */
  cacheHitRate?: number;
}

export interface SystemComponent {
  id: string;
  label: string;
  category: ComponentCategory;
  icon: string; // lucide icon name
  maxQPS: number;
  latencyMs: number;
  scalable: boolean;
  stateful: boolean;
  /** Illustrative relative infrastructure cost, USD per instance per month. */
  monthlyCost?: number;
  description: string;
  /** Agentic defaults for new nodes of this component. */
  ai?: AiNodeConfig;
}
