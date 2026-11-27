import { TRADEOFF_CARDS } from "./tradeoffCards";
import { getConceptByRole } from "./conceptLibrary";

/**
 * Just-in-time learning: map a piece of score feedback to the most relevant
 * trade-off reference card, so the score report can offer a "Learn more →" link
 * that opens the card explaining the concept the feedback is about.
 *
 * Matching is keyword-based and ordered — the first rule whose keyword appears
 * in the feedback wins. Keep the most specific concepts first.
 */
interface FeedbackRule {
  /** Lowercase substrings; any match triggers this card. */
  keywords: string[];
  cardId: string;
}

const RULES: FeedbackRule[] = [
  // Agentic first: their words are more specific than the classic ones.
  { keywords: ["fallback", "provider", "outage"], cardId: "hosted-vs-self-hosted-model" },
  { keywords: ["step cap", "runaway", "max steps"], cardId: "workflow-vs-agent" },
  { keywords: ["eval pipeline", "eval gate", "golden set", "release gate"], cardId: "llm-judge-vs-human" },
  { keywords: ["workflow engine", "durable", "crash mid-run"], cardId: "sync-vs-durable-run" },
  { keywords: ["small model", "route easy", "token quota", "cost per task"], cardId: "frontier-vs-routed-small" },
  { keywords: ["semantic cache"], cardId: "semantic-cache-on-off" },
  { keywords: ["tool gateway", "mcp"], cardId: "mcp-vs-direct-functions" },
  { keywords: ["sql", "nosql", "polyglot", "storage technolog", "relational"], cardId: "sql-vs-nosql" },
  { keywords: ["cache-aside", "write-through", "cache hit"], cardId: "cache-aside-vs-write-through" },
  { keywords: ["rate limit", "rate-limiter", "rate limiter", "token bucket"], cardId: "token-bucket-vs-sliding-window" },
  { keywords: ["cdn"], cardId: "cdn-push-vs-pull" },
  { keywords: ["websocket", "polling", "long poll"], cardId: "polling-vs-websocket" },
  { keywords: ["shard", "partition"], cardId: "hash-vs-range-partitioning" },
  { keywords: ["rest", "grpc"], cardId: "rest-vs-grpc" },
  { keywords: ["fan-out", "fanout", "timeline", "news feed"], cardId: "push-vs-pull" },
  { keywords: ["exactly-once", "at-least-once", "delivery guarantee", "message retention"], cardId: "at-least-once-vs-exactly-once" },
  { keywords: ["replica", "replication", "leader", "failover"], cardId: "single-vs-multi-leader" },
  { keywords: ["microservice", "monolith"], cardId: "monolith-vs-microservices" },
  { keywords: ["eventual consistency", "strong consistency", "consistency"], cardId: "strong-vs-eventual" },
  { keywords: ["queue", "async", "asynchronous", "decouple"], cardId: "sync-vs-async" },
  { keywords: ["horizontal", "vertical scal", "add more machines", "scale out"], cardId: "vertical-vs-horizontal" },
];

const CARD_IDS = new Set(TRADEOFF_CARDS.map((c) => c.id));

/** The trade-off card id most relevant to a feedback string, or null. */
export function tradeoffCardForFeedback(feedback: string): string | null {
  const text = feedback.toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((k) => text.includes(k)) && CARD_IDS.has(rule.cardId)) {
      return rule.cardId;
    }
  }
  return null;
}

/** Human title for a card id (for the link label / tooltip). */
export function tradeoffCardTitle(cardId: string): string | undefined {
  return TRADEOFF_CARDS.find((c) => c.id === cardId)?.title;
}

// Feedback keyword → canonical role with a concept entry, so the score can offer
// a "Concept" link explaining when/why to use the component it's nudging toward.
const CONCEPT_RULES: { keywords: string[]; role: string }[] = [
  // Agentic pieces first: their names contain generic words (gateway, cache).
  { keywords: ["guardrail"], role: "guardrails" },
  { keywords: ["tool gateway"], role: "tool-gateway" },
  { keywords: ["policy engine"], role: "policy-engine" },
  { keywords: ["approval service", "approval"], role: "approval-service" },
  { keywords: ["action ledger", "idempotency"], role: "action-ledger" },
  { keywords: ["egress"], role: "egress-proxy" },
  { keywords: ["workflow engine", "durable"], role: "workflow-engine" },
  { keywords: ["model gateway", "fallback"], role: "model-gateway" },
  { keywords: ["semantic cache", "prompt prefix"], role: "semantic-cache" },
  { keywords: ["eval pipeline", "eval gate", "golden set"], role: "eval-pipeline" },
  { keywords: ["llm tracing", "trace replay"], role: "llm-tracing" },
  { keywords: ["audit log"], role: "audit-log" },
  { keywords: ["erasure"], role: "retention-erasure" },
  { keywords: ["output verifier"], role: "output-verifier" },
  { keywords: ["sandbox"], role: "code-sandbox" },
  { keywords: ["max steps", "step cap"], role: "agent-orchestrator" },
  { keywords: ["token quota", "quota units"], role: "llm" },
  { keywords: ["cache", "redis", "memcached"], role: "cache" },
  { keywords: ["load balancer", "load-balancer"], role: "load-balancer" },
  { keywords: ["message queue", "queue", "kafka", "async"], role: "message-queue" },
  { keywords: ["cdn"], role: "cdn" },
  { keywords: ["monitoring", "observability"], role: "monitoring" },
  { keywords: ["rate limiter", "rate limit"], role: "rate-limiter" },
  { keywords: ["api gateway", "api-gateway"], role: "api-gateway" },
  { keywords: ["websocket"], role: "websocket-server" },
  { keywords: ["nosql"], role: "nosql-db" },
  { keywords: ["read replica", "sql", "relational", "database"], role: "sql-db" },
  { keywords: ["object storage", "blob"], role: "object-storage" },
  { keywords: ["auth", "authentication"], role: "auth-service" },
  { keywords: ["dns", "geo-routing"], role: "dns" },
  { keywords: ["search", "elasticsearch"], role: "search" },
];

/** The canonical role (with a concept entry) most relevant to a feedback string. */
export function conceptForFeedback(feedback: string): string | null {
  const text = feedback.toLowerCase();
  for (const rule of CONCEPT_RULES) {
    if (rule.keywords.some((k) => text.includes(k)) && getConceptByRole(rule.role)) {
      return rule.role;
    }
  }
  return null;
}
