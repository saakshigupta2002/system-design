/**
 * Component role layer.
 *
 * The palette ships 100+ components — generic boxes ("Cache", "SQL DB"),
 * cloud-branded ones ("AWS ElastiCache", "DynamoDB"), and real products
 * ("Redis", "Kafka", "Nginx", "PostgreSQL"). The simulator and the scorer must
 * reason about what a component *does*, not which icon it is — otherwise a
 * realistic, brand-accurate design (DNS → Cloudflare → Nginx → Redis → Postgres)
 * scores worse than five generic gray boxes, because none of the brand ids match
 * the literal strings the rules look for.
 *
 * `roleOf(componentId)` collapses every component to a small set of canonical
 * roles. The engine and scoring rules key off the role, so Redis earns cache
 * credit, Kafka earns queue credit, Nginx earns load-balancer credit, and so on.
 * Anything unmapped (e.g. a user's custom component) falls back to its own id,
 * preserving today's behaviour.
 */

export type ComponentRole =
  | "client"
  | "dns"
  | "cdn"
  | "load-balancer"
  | "reverse-proxy"
  | "api-gateway"
  | "rate-limiter"
  | "origin-shield"
  | "app-server"
  | "auth-service"
  | "websocket-server"
  | "worker"
  | "task-scheduler"
  | "stream-processor"
  | "notification-service"
  | "cache"
  | "sql-db"
  | "nosql-db"
  | "object-storage"
  | "file-store"
  | "search"
  | "graph-db"
  | "timeseries-db"
  | "data-warehouse"
  | "vector-db"
  | "geospatial-index"
  | "message-queue"
  | "pub-sub"
  | "monitoring"
  | "service-mesh"
  | "service-discovery"
  | "coordination-service"
  | "config-service"
  | "distributed-lock"
  | "circuit-breaker"
  | "id-generator"
  | "sharded-counter"
  | "llm"
  | "embedding-model"
  | "model-server"
  | "agent-orchestrator"
  | "mcp-server"
  | "guardrails"
  | "reranker"
  | "document-parser"
  | "speech-models"
  | "on-device-model"
  | "tool-gateway"
  | "workflow-engine"
  | "model-gateway"
  | "semantic-cache"
  | "retrieval-service"
  | "policy-engine"
  | "approval-service"
  | "confidence-router"
  | "output-verifier"
  | "code-sandbox"
  | "browser-sandbox"
  | "egress-proxy"
  | "agent-gateway"
  | "experiment-router"
  | "speech-pipeline"
  | "session-store"
  | "long-term-memory"
  | "action-ledger"
  | "usage-ledger"
  | "eval-pipeline"
  | "prompt-registry"
  | "llm-tracing"
  | "trace-replay"
  | "audit-log"
  | "feature-flags"
  | "feedback-labels"
  | "secrets-manager"
  | "control-plane"
  | "retention-erasure"
  | "reviewer-console"
  | "external-api"
  | "data-source"
  | "webhook-api"
  | "waf"
  | "ci-cd-pipeline"
  | "custom";

/**
 * Explicit map from concrete component id → canonical role.
 *
 * Generic components map to the role of the same name (kept explicit so the map
 * doubles as the authoritative list of "known" ids). Brand / cloud variants map
 * to the generic role they play in an architecture.
 */
export const COMPONENT_ROLE: Record<string, ComponentRole> = {
  // ── Generic core (role === id) ──
  client: "client",
  dns: "dns",
  cdn: "cdn",
  "load-balancer": "load-balancer",
  "api-gateway": "api-gateway",
  "rate-limiter": "rate-limiter",
  "reverse-proxy": "reverse-proxy",
  "origin-shield": "origin-shield",
  "app-server": "app-server",
  "auth-service": "auth-service",
  "websocket-server": "websocket-server",
  worker: "worker",
  "task-scheduler": "task-scheduler",
  "stream-processor": "stream-processor",
  "notification-service": "notification-service",
  cache: "cache",
  "sql-db": "sql-db",
  "nosql-db": "nosql-db",
  "object-storage": "object-storage",
  "file-store": "file-store",
  search: "search",
  "graph-db": "graph-db",
  "timeseries-db": "timeseries-db",
  "data-warehouse": "data-warehouse",
  "vector-db": "vector-db",
  "geospatial-index": "geospatial-index",
  "message-queue": "message-queue",
  "pub-sub": "pub-sub",
  monitoring: "monitoring",
  "service-mesh": "service-mesh",
  "service-discovery": "service-discovery",
  "coordination-service": "coordination-service",
  "config-service": "config-service",
  "distributed-lock": "distributed-lock",
  "circuit-breaker": "circuit-breaker",
  "id-generator": "id-generator",
  "sharded-counter": "sharded-counter",
  llm: "llm",
  "embedding-model": "embedding-model",
  "model-server": "model-server",
  "agent-orchestrator": "agent-orchestrator",
  "mcp-server": "mcp-server",
  guardrails: "guardrails",
  custom: "custom",

  // ── Agentic building blocks (role === id) ──
  "reranker": "reranker",
  "document-parser": "document-parser",
  "speech-models": "speech-models",
  "on-device-model": "on-device-model",
  "tool-gateway": "tool-gateway",
  "workflow-engine": "workflow-engine",
  "model-gateway": "model-gateway",
  "semantic-cache": "semantic-cache",
  "retrieval-service": "retrieval-service",
  "policy-engine": "policy-engine",
  "approval-service": "approval-service",
  "confidence-router": "confidence-router",
  "output-verifier": "output-verifier",
  "code-sandbox": "code-sandbox",
  "browser-sandbox": "browser-sandbox",
  "egress-proxy": "egress-proxy",
  "agent-gateway": "agent-gateway",
  "experiment-router": "experiment-router",
  "speech-pipeline": "speech-pipeline",
  "session-store": "session-store",
  "long-term-memory": "long-term-memory",
  "action-ledger": "action-ledger",
  "usage-ledger": "usage-ledger",
  "eval-pipeline": "eval-pipeline",
  "prompt-registry": "prompt-registry",
  "llm-tracing": "llm-tracing",
  "trace-replay": "trace-replay",
  "audit-log": "audit-log",
  "feature-flags": "feature-flags",
  "feedback-labels": "feedback-labels",
  "secrets-manager": "secrets-manager",
  "control-plane": "control-plane",
  "retention-erasure": "retention-erasure",
  "reviewer-console": "reviewer-console",
  "external-api": "external-api",
  "data-source": "data-source",
  "webhook-api": "webhook-api",
  "waf": "waf",
  "ci-cd-pipeline": "ci-cd-pipeline",

  // ── AWS ──
  "aws-route53": "dns",
  "aws-cloudfront": "cdn",
  "aws-elb": "load-balancer",
  "aws-api-gateway": "api-gateway",
  "aws-ec2": "app-server",
  "aws-lambda": "app-server",
  "aws-s3": "object-storage",
  "aws-rds": "sql-db",
  "aws-dynamodb": "nosql-db",
  "aws-elasticache": "cache",
  "aws-sqs": "message-queue",
  "aws-sns": "pub-sub",
  "aws-kinesis": "message-queue",
  "aws-opensearch": "search",

  // ── GCP ──
  "gcp-gce": "app-server",
  "gcp-gke": "app-server",
  "gcp-bigquery": "data-warehouse",
  "gcp-gcs": "object-storage",
  "gcp-firestore": "nosql-db",
  "gcp-pubsub": "pub-sub",

  // ── Databases / stores ──
  postgresql: "sql-db",
  mysql: "sql-db",
  mariadb: "sql-db",
  cockroachdb: "sql-db",
  sqlite: "sql-db",
  mongodb: "nosql-db",
  cassandra: "nosql-db",
  redis: "cache",
  elasticsearch: "search",
  clickhouse: "data-warehouse",
  influxdb: "timeseries-db",
  neo4j: "graph-db",
  snowflake: "data-warehouse",

  // ── Messaging ──
  kafka: "message-queue",
  rabbitmq: "message-queue",
  nats: "message-queue",
  pulsar: "message-queue",
  rocketmq: "message-queue",

  // ── Networking / proxies / gateways ──
  nginx: "load-balancer",
  kong: "api-gateway",
  envoy: "reverse-proxy",
  istio: "service-mesh",
  graphql: "api-gateway",

  // ── Edge / CDN / hosting ──
  cloudflare: "cdn",
  "cloudflare-workers": "app-server",
  fastly: "cdn",
  akamai: "cdn",
  vercel: "cdn",
  netlify: "cdn",

  // ── Coordination / config / infra ──
  consul: "service-discovery",
  vault: "config-service",
  etcd: "coordination-service",
  docker: "app-server",
  kubernetes: "service-discovery",
  terraform: "config-service",

  // ── Runtimes ──
  nodejs: "app-server",

  // ── Observability ──
  prometheus: "monitoring",
  grafana: "monitoring",
  datadog: "monitoring",
  sentry: "monitoring",
  jaeger: "monitoring",

  // ── AI providers / building blocks ──
  "ai-anthropic": "llm",
  "ai-openai": "llm",
  "ai-huggingface": "model-server",
  "ai-ollama": "llm",
  "ai-langchain": "agent-orchestrator",
  "ai-vectordb": "vector-db",

  // ── SaaS / APIs ──
  "saas-stripe": "app-server",
  "saas-auth0": "auth-service",
  "saas-okta": "auth-service",
  "saas-supabase": "sql-db",
  "saas-twilio": "notification-service",
  "saas-sendgrid": "notification-service",
  "saas-github": "app-server",
  "saas-gitlab": "app-server",
};

/** Roles whose components ROUTE (split) traffic across children rather than
 *  duplicating it — one request goes down one branch. */
export const SPLITTER_ROLES = new Set<ComponentRole>([
  "load-balancer",
  "api-gateway",
  "dns",
  "reverse-proxy",
  "origin-shield",
  // Agentic routers send each request down one branch, by weight: the model
  // gateway picks a model (and fails over), the experiment router picks a
  // variant, the confidence router sends the unsure share to a person.
  "model-gateway",
  "experiment-router",
  "confidence-router",
  // Each tool call goes to one tool.
  "tool-gateway",
]);

/** Roles that take work off the synchronous request path: observability and
 *  async hand-offs don't add to user-facing latency. */
export const OFF_PATH_ROLES = new Set<ComponentRole>([
  "monitoring",
  "message-queue",
  "pub-sub",
  // Agentic operate pieces: written after the answer, never waited on.
  "llm-tracing",
  "audit-log",
  "usage-ledger",
  "eval-pipeline",
  "feedback-labels",
  "trace-replay",
  "retention-erasure",
  "ci-cd-pipeline",
]);

/** Roles a router calls on the side for every request (check, record,
 *  decide) rather than routing to. Used in AI designs, where a gateway wired
 *  to the identity provider must not send it half the traffic. */
export const SIDE_CALL_ROLES = new Set<ComponentRole>([
  "auth-service",
  "rate-limiter",
  "guardrails",
  "policy-engine",
  "secrets-manager",
  "feature-flags",
  "prompt-registry",
  "monitoring",
  "llm-tracing",
  "audit-log",
  "usage-ledger",
  "control-plane",
]);

/** Storage roles, for polyglot-persistence and storage-sizing checks. */
export const STORAGE_ROLES = new Set<ComponentRole>([
  "cache",
  "sql-db",
  "nosql-db",
  "object-storage",
  "file-store",
  "search",
  "graph-db",
  "timeseries-db",
  "data-warehouse",
  "vector-db",
  "geospatial-index",
  "session-store",
  "long-term-memory",
  "action-ledger",
]);

/** Roles that call a language model (or stand in front of one). */
export const MODEL_ROLES = new Set<ComponentRole>([
  "llm",
  "model-server",
  "on-device-model",
]);

/** Roles an agent runtime calls once per tool call. */
export const TOOL_ROLES = new Set<ComponentRole>([
  "tool-gateway",
  "mcp-server",
  "code-sandbox",
  "browser-sandbox",
  "retrieval-service",
  "external-api",
  "agent-gateway",
]);

/** Operate pieces where per-request work ends. What they call next (an eval
 *  run against a judge model, a replay, an erasure job) runs offline on its
 *  own schedule, so in an AI design they pass no user load downstream. */
export const OFFLINE_ROLES = new Set<ComponentRole>([
  "eval-pipeline",
  "feedback-labels",
  "trace-replay",
  "ci-cd-pipeline",
  "retention-erasure",
  "llm-tracing",
  "audit-log",
  "usage-ledger",
]);

/** Roles on the model path: called once per agent step. (The experiment
 *  router is not one: it routes whole requests to prompt or model variants,
 *  often to a workflow, so a wire from it into a loop is a real request.) */
export const MODEL_PATH_ROLES = new Set<ComponentRole>([
  ...MODEL_ROLES,
  "model-gateway",
  "semantic-cache",
]);

/** Relational vs non-relational primary datastores, for DB-scaling checks. */
export const DATABASE_ROLES = new Set<ComponentRole>(["sql-db", "nosql-db"]);

/** Canonical role for a component id. Unknown ids (e.g. custom components) fall
 *  back to their own id cast as a role, preserving prior literal-id behaviour. */
export function roleOf(componentId: string): ComponentRole {
  return COMPONENT_ROLE[componentId] ?? (componentId as ComponentRole);
}

/** True when `componentId` plays `role` (or any of the given roles). */
export function hasRole(componentId: string, role: ComponentRole): boolean {
  return roleOf(componentId) === role;
}

/** Build the set of roles present in a list of component ids. */
export function rolesPresent(componentIds: Iterable<string>): Set<ComponentRole> {
  const set = new Set<ComponentRole>();
  for (const id of componentIds) set.add(roleOf(id));
  return set;
}
