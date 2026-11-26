export type NodeStatus = "healthy" | "warning" | "critical" | "idle" | "down";

export interface NodeMetrics {
  nodeId: string;
  incomingQPS: number;
  effectiveQPS: number;
  utilization: number;
  latencyMs: number;
  status: NodeStatus;
  isBottleneck: boolean;
}

export interface SimulationResult {
  nodeMetrics: Map<string, NodeMetrics>;
  /** QPS flowing along each connection, keyed by `${source}→${target}`. */
  edgeFlows: Map<string, number>;
  /** Median critical-path latency (kept as the headline figure). */
  totalLatencyMs: number;
  /** Same as totalLatencyMs, named for clarity alongside p99. */
  p50LatencyMs: number;
  /** Tail (p99) critical-path latency — grows sharply as components saturate. */
  p99LatencyMs: number;
  bottleneckNodes: string[];
  throughput: number;
  /** Storage modeling (set when a required volume is supplied). */
  storageRequiredGB?: number;
  storageCapacityGB?: number;
  storageOk?: boolean;
  timestamp: number;
  warnings: string[];
  /** Set when the design ran with an agent workload (tokens, cost, loop). */
  agent?: AgentMetrics;
}

/** What one task asks of the models and tools. A plain RAG or chat request
 *  is one step; an agent run is several. */
export interface AgentWorkload {
  /** Model calls per task (agent loop steps). */
  stepsPerTask: number;
  /** Input tokens per model call, cached part included. */
  inputTokens: number;
  /** Share of input tokens read from the prompt cache (0 to 1). */
  cachedShare: number;
  /** Output tokens per model call (thinking counts as output). */
  outputTokens: number;
  /** Tool calls per agent step. */
  toolCallsPerStep: number;
  /** Average tasks per day, for the monthly bill. */
  tasksPerDay: number;
  /** Tokens stream to the user as they are generated. */
  streaming: boolean;
}

export interface ModelUsage {
  nodeId: string;
  label: string;
  tier: string;
  /** Model calls per second at the simulated load. */
  callsPerSec: number;
  /** Tokens per minute counted against the quota (cached input at 10%). */
  tokensPerMin: number;
  /** Quota across all of this node's quota units (replicas). */
  quotaPerMin: number;
  /** Share of the quota in use (tokens or requests, whichever is tighter). */
  utilization: number;
  /** USD per second at the simulated load. */
  costPerSec: number;
}

export interface AgentMetrics {
  workload: AgentWorkload;
  /** Tasks per second the design was simulated at. */
  tasksPerSec: number;
  /** True when an agent runtime or workflow engine drives a loop of steps. */
  hasLoop: boolean;
  llmCallsPerSec: number;
  models: ModelUsage[];
  /** Average USD per task, including self-hosted GPUs spread over the day. */
  costPerTask: number;
  costBreakdown: { models: number; tools: number; guardrails: number; gpus: number };
  /** USD per month at the workload's tasks per day. */
  monthlyCost: number;
  /** USD per task saved by prompt caching versus paying full input price. */
  promptCacheSavingsPerTask: number;
  /** Time until the user sees the first words, ms. */
  firstOutputMs: number;
  /** Time until the whole task is done, ms. */
  taskTimeMs: number;
  /** Lowest step cap among the loop nodes; undefined when any loop is uncapped. */
  stepCap?: number;
  /** USD per task if every task ran to its step cap (runaway loop); Infinity when uncapped. */
  costAtCapPerTask: number;
}

export interface SimulationConfig {
  requestsPerSec: number;
}
