/**
 * Concept cards for the AI and agentic building blocks. Shown in Inspect
 * ("Learn") and linked from scoring feedback, like the classic cards.
 * Examples name real products only; no usage numbers are claimed.
 */

import type { ComponentConcept } from "./conceptLibrary";

type Pattern = [name: string, description: string];

function card(
  componentId: string,
  whenToUse: string[],
  whenNotToUse: string[],
  keyTradeoffs: string[],
  interviewTips: string[],
  patterns: Pattern[],
  realWorldExamples: string[]
): ComponentConcept {
  return {
    componentId,
    whenToUse,
    whenNotToUse,
    keyTradeoffs,
    interviewTips,
    commonPatterns: patterns.map(([name, description]) => ({ name, description })),
    realWorldExamples,
  };
}

const CARDS: ComponentConcept[] = [
  card(
    "llm",
    [
      "Generating, summarising, classifying or extracting from text",
      "Deciding the next step inside an agent loop",
      "Most AI designs: start with a hosted model API before anything self-hosted",
    ],
    [
      "Exact arithmetic, policy decisions or permission checks: put those in code",
      "Anything that needs a guaranteed answer in under 100 ms",
    ],
    [
      "Bigger models answer better but cost 10 to 40 times more per token and start slower",
      "Every call has a quota in tokens per minute, not only requests per second",
      "Output tokens cost about 5 times input tokens, so long answers dominate the bill",
    ],
    [
      "Say the cost formula out loud: calls × tokens per call × price",
      "Name your fallback when the provider is down or rate limits you",
      "Stream tokens so the user sees the first words in about a second",
    ],
    [
      ["Prompt caching", "Keep the long, stable part of the prompt first so later calls read it from cache at a fraction of the price"],
      ["Routing", "Send easy requests to a small model and hard ones to a large model through a model gateway"],
    ],
    ["Hosted APIs: Claude, GPT, Gemini", "Cloud platforms: Amazon Bedrock, Vertex AI, Microsoft Foundry"]
  ),
  card(
    "embedding-model",
    [
      "Semantic search and RAG: turn documents and queries into vectors",
      "Deduplication, clustering and similarity",
    ],
    ["Exact keyword lookups such as IDs, SKUs or error codes: use keyword search"],
    [
      "Changing the embedding model means re-embedding the whole corpus",
      "Bigger vectors search better but cost more memory per chunk",
    ],
    ["Mention that ingestion and query time must use the same model", "Pair vector search with keyword search (hybrid) for names and codes"],
    [["Hybrid search", "Run keyword and vector search together, then merge and rerank"]],
    ["Titan Text Embeddings, Cohere Embed, OpenAI embeddings"]
  ),
  card(
    "model-server",
    [
      "Data may not leave your network, or volume is so high that GPUs beat per-token prices",
      "You need a fine-tuned open model",
    ],
    ["Low or spiky traffic: idle GPUs cost the same as busy ones"],
    [
      "You take on the provider's job: batching, KV cache, autoscaling, upgrades and on-call",
      "Cost is per GPU hour, so it only wins at steady high utilisation",
      "Open models may not match frontier quality on your task: measure with evals first",
    ],
    ["Compare cost at your real volume against a small hosted model, not only the large one", "Autoscale on queue depth or GPU utilisation"],
    [["Continuous batching", "Serve many requests in one forward pass to raise throughput per GPU (vLLM, TGI)"]],
    ["vLLM, TGI, SGLang on GPU instances"]
  ),
  card(
    "agent-orchestrator",
    [
      "The model must choose the steps: plan, call a tool, observe, repeat",
      "Work that hands parts to subagents",
    ],
    [
      "The steps are known in advance: a workflow engine is cheaper, faster and easier to test",
      "A single model call answers the question",
    ],
    [
      "Every extra step adds a model call: cost and latency grow with the step count",
      "Autonomy needs limits: a step cap, a cost budget and a stop button",
      "State must live outside the process so a crash does not lose the run",
    ],
    [
      "Always state the step cap and the per-run budget",
      "Say what happens on step 13 of 12: stop and hand to a person",
      "Keep tool results short before they go back into the context",
    ],
    [
      ["Plan, act, observe", "The loop: ask the model for the next action, run it, append the result, repeat until done or capped"],
      ["Orchestrator and subagents", "A lead agent splits the task and gives each part a fresh, small context"],
    ],
    ["Claude Agent SDK, LangGraph, OpenAI Agents SDK"]
  ),
  card(
    "mcp-server",
    ["Exposing a tool or data source to agents through one standard protocol (Model Context Protocol)"],
    ["Trusting a third-party MCP server blindly: its tool descriptions are untrusted input"],
    ["One protocol for many tools, but each server needs scopes, auth and a pinned version"],
    ["Put MCP servers behind a tool gateway that enforces who may call what"],
    [["Tool registry", "Approve and pin each MCP server and tool version; alert when a description changes"]],
    ["MCP servers for GitHub, Slack, databases and file systems"]
  ),
  card(
    "guardrails",
    [
      "Always: user input and model output are both untrusted",
      "Detecting prompt injection, jailbreaks, toxic content and personal data (PII)",
    ],
    ["As the only defence: a classifier can be fooled, so hard limits belong in the policy engine and tool gateway"],
    [
      "Stricter filters block more attacks but also block real users (false positives)",
      "Each check adds a few ms to tens of ms and a small per-call price",
    ],
    [
      "Place it inline: input guardrail before the model, output guardrail before the user",
      "Strip personal data at the first hop, before the model and before traces",
    ],
    [["Input and output rails", "Screen what goes in and what comes out; treat retrieved and tool text as untrusted too"]],
    ["Amazon Bedrock Guardrails, Llama Guard, NeMo Guardrails, Presidio for PII"]
  ),
  card(
    "reranker",
    ["The top 5 chunks must be right: legal, medical, support answers"],
    ["Latency budgets under about 50 ms for search"],
    ["Better precision for tens of ms and a per-query price"],
    ["Retrieve 50 to 100 candidates cheaply, then rerank to the best 5"],
    [["Retrieve then rerank", "Fast recall first, precise ordering second"]],
    ["Cohere Rerank, Amazon Rerank, cross-encoders such as MiniLM"]
  ),
  card(
    "document-parser",
    ["Scans, PDFs, invoices and forms that must become fields"],
    ["Clean digital text: parse it directly"],
    ["Slow and priced per page, so run it on a queue"],
    ["Route low-confidence fields to a human reviewer"],
    [["Batch extraction", "Object storage, queue, parser, confidence router, reviewer console"]],
    ["Amazon Textract, Azure Document Intelligence, Google Document AI"]
  ),
  card(
    "speech-models",
    ["Voice agents, call centres, meeting notes"],
    ["Text-only products"],
    ["Streaming STT and fast first audio keep a turn under a second; batch STT is cheaper but slow"],
    ["Break the voice turn into a latency budget: turn detection, STT, LLM first token, TTS first audio"],
    [["Streaming voice", "Realtime gateway, speech pipeline, speech models, LLM"]],
    ["Deepgram, Amazon Transcribe, Cartesia, ElevenLabs"]
  ),
  card(
    "on-device-model",
    ["The app must work offline or data must stay on the device"],
    ["Tasks that need frontier-model quality"],
    ["Model size fights memory, heat and battery; updates ship with the app"],
    ["Say what runs on the device and what escalates to the cloud when online"],
    [["Local first, cloud fallback", "Answer locally; send hard cases to a hosted model when connected"]],
    ["Small open models through Core ML, LiteRT or llama.cpp"]
  ),
  card(
    "tool-gateway",
    [
      "Whenever an agent calls tools: it is where tool policy is enforced",
      "Injecting the caller's scoped credential so the model never sees a secret",
    ],
    ["A single fixed tool called from your own code with no model choosing it"],
    [
      "One more hop (a few ms) in exchange for one place to enforce scope, rate limits and logging",
      "The allowlist must hold even if the model is fully compromised",
    ],
    [
      "Say: the model proposes, the gateway disposes",
      "Each tool gets a scope, an owner, an access level (read, write, irreversible) and a version",
    ],
    [
      ["Least privilege", "Grant each agent only the tools and scopes its task needs, for this user only"],
      ["Ledger first", "For side effects, write the action ledger before calling the tool"],
    ],
    ["MCP gateways, API gateways with per-tool policy"]
  ),
  card(
    "workflow-engine",
    [
      "The steps are known, or a run must survive crashes, retries and waits of days",
      "Wrapping an agent so each step is checkpointed",
    ],
    ["Short request and response calls under a few seconds"],
    ["Durability and replay in exchange for deterministic step code and some overhead per step"],
    ["Say how a run resumes after a crash: from the last completed step, not from the start"],
    [["Durable run", "Webhook or timer starts the run; each step is recorded; an approval wait can expire"]],
    ["Temporal, AWS Step Functions, Restate, Inngest"]
  ),
  card(
    "model-gateway",
    [
      "Several models, providers or quotas",
      "Failover when a provider is down or rate limits you",
      "Routing cheap requests to a small model first",
    ],
    ["One model, one provider, tiny volume"],
    [
      "A central gateway must not become a single point of failure: run it in every zone",
      "Failing over abroad can break data residency rules",
    ],
    [
      "Describe the fallback ladder: same model in another region, then another provider, then a degraded answer",
      "Detect outages with a circuit breaker so you do not flap",
    ],
    [["Fallback ladder", "Primary, secondary region, second provider, cached or search-only answer"]],
    ["LiteLLM, Portkey, cloud AI gateways"]
  ),
  card(
    "semantic-cache",
    ["Many users ask the same questions (FAQ, support)"],
    ["Personal or permission-dependent answers, unless the cache key includes the user's scope"],
    ["Saves cost and latency on hits; a false hit returns a wrong answer"],
    ["Give the hit rate you assume and how you stop a stale or cross-user hit"],
    [["Cache in front of the model", "Embed the question, look up similar past questions, return the stored answer above a threshold"]],
    ["Redis vector search, GPTCache-style libraries"]
  ),
  card(
    "retrieval-service",
    ["Search logic is shared or complex: hybrid search, permission filters, reranking"],
    ["One simple vector lookup used by one app"],
    ["A separate service is one more hop but keeps permission filtering in one place"],
    ["Filter by the caller's permissions inside the search, never after the model has seen the text"],
    [["Permission-aware retrieval", "Each chunk carries its ACL; the query filters on the user's groups"]],
    ["OpenSearch, Elasticsearch, Vespa, Azure AI Search"]
  ),
  card(
    "policy-engine",
    ["Actions need rules: money limits, who may see what, which tools a role may use"],
    ["Fuzzy judgement calls: those go to a person"],
    ["Rules in code are testable and auditable; the model never decides policy"],
    ["Separate where policy is decided (this engine) from where it is enforced (tool gateway)"],
    [["PDP and PEP", "Policy decision point answers allow, deny or escalate; the enforcement point obeys"]],
    ["Cedar, Open Policy Agent"]
  ),
  card(
    "approval-service",
    ["A person must sign off: large refunds, sending to customers, production changes"],
    ["Low-risk, reversible actions where approval fatigue would rubber-stamp everything"],
    ["Safety in exchange for waiting time; approvals must expire"],
    ["Bind each approval to one object, amount and approver; say what happens when nobody answers"],
    [["Approval matrix", "Small amounts automatic, medium to a lead, large to finance"]],
    ["Durable waits in Temporal or Step Functions plus a reviewer console"]
  ),
  card(
    "confidence-router",
    ["Some outputs must be checked by a person, but checking all is too expensive"],
    ["When every output already gets a human review"],
    ["Threshold sets the trade: more to humans means fewer errors and more cost"],
    ["Models do not give calibrated confidence: combine signals and calibrate against labels"],
    [["Send the unsure 5%", "Calibrated score below a threshold goes to review; the rest goes straight through"]],
    ["Built in your backend with a calibrator trained on reviewer labels"]
  ),
  card(
    "output-verifier",
    ["A plausible wrong answer is the worst failure: citations, numbers, drug names"],
    ["Casual chat where a slightly wrong answer is cheap"],
    ["Adds a model call or checks per answer in exchange for catching fabrications"],
    ["Check every claim against its source; unsupported claims are removed or flagged"],
    [["Verified draft", "Agent drafts, verifier checks each claim, a person signs"]],
    ["Citation checkers, schema validators, a second model as judge"]
  ),
  card(
    "code-sandbox",
    ["The agent runs code or tests"],
    ["Never run model-written code on your servers or with your credentials"],
    ["Stronger isolation (micro-VM) starts slower than containers"],
    ["No secrets inside, egress only through the allowlist proxy, thrown away after each task"],
    [["Ephemeral sandbox", "Fresh sandbox per task, snapshot to start fast, destroyed after"]],
    ["Firecracker micro-VMs, gVisor, E2B, Modal"]
  ),
  card(
    "browser-sandbox",
    ["The agent must use websites that have no API"],
    ["When an API exists: it is faster and safer"],
    ["Slow and brittle; page text is untrusted and can carry injected instructions"],
    ["The agent proposes, the user commits: never let it log in or pay on its own"],
    [["Accessibility tree", "Read the pruned accessibility tree instead of screenshots to save tokens"]],
    ["Headless Chrome with Playwright, Amazon Bedrock AgentCore Browser"]
  ),
  card(
    "egress-proxy",
    ["Outbound calls from agents or sandboxes must be controlled"],
    ["Never skip it when an agent can read private data and untrusted text"],
    ["An allowlist breaks unknown sites, which is the point"],
    ["Name the lethal trifecta: private data, untrusted content and a way out. Remove the way out"],
    [["Default deny", "Only allowlisted domains are reachable; everything else is blocked and logged"]],
    ["Squid, Envoy egress, cloud NAT with firewall rules"]
  ),
  card(
    "agent-gateway",
    ["Your agent negotiates or exchanges data with another company's agent"],
    ["Internal agents inside one trust boundary"],
    ["Identity and signed messages in exchange for setup per partner"],
    ["Treat everything the other agent says as untrusted data, even with a valid login"],
    [["Signed agent cards", "Verify the partner agent's identity and sign every message"]],
    ["Agent-to-agent (A2A) protocol endpoints"]
  ),
  card(
    "experiment-router",
    ["Comparing prompts or models on live traffic: A/B, canary, shadow"],
    ["Before offline evals pass: test offline first"],
    ["Live data is real but slow; subjective quality needs a judge or human ratings"],
    ["Say the metric, the sample size and the stop rule"],
    [["Canary then ramp", "5% for a day, compare, then ramp or roll back with a flag"]],
    ["Feature-flag platforms with experiment support"]
  ),
  card(
    "speech-pipeline",
    ["Voice in or out"],
    ["Text chat"],
    ["Each stage adds latency; barge-in must cancel speech within about 200 ms"],
    ["Give the per-stage latency budget and the filler line when a tool is slow"],
    [["Cascade", "Streaming STT, turn detection, LLM, streaming TTS"]],
    ["LiveKit Agents, Pipecat"]
  ),
  card(
    "session-store",
    ["Chat history and multi-step run state"],
    ["Facts that must last across sessions: use long-term memory"],
    ["Fast with a TTL; must be keyed by tenant and user"],
    ["Say what is kept and for how long; scope it per user"],
    [["Working memory", "Recent turns plus a running summary when the context grows"]],
    ["Redis, DynamoDB"]
  ),
  card(
    "long-term-memory",
    ["The agent must remember a user across sessions"],
    ["When remembering adds privacy risk with little benefit"],
    ["Helpful recall versus stale, wrong or poisoned memories"],
    ["Cover write path, read path, decay and erasure; scope every memory to one user"],
    [["Memory loop", "Extract facts after each session on a queue, search them by meaning, delete on request"]],
    ["Vector stores plus a relational table of facts with valid-from and valid-to times"]
  ),
  card(
    "action-ledger",
    ["An action moves money or cannot be undone while calls can time out"],
    ["Read-only tools"],
    ["One extra write per action in exchange for exactly-once effects"],
    ["Write intent with an idempotency key before calling; read the ledger before any retry"],
    [["Safe actions", "Ledger first, call with the key, mark the outcome, reconcile late webhooks"]],
    ["A relational table with a unique idempotency key; payment APIs accept the same key"]
  ),
  card(
    "usage-ledger",
    ["Billing, budgets or cost per user and tenant"],
    ["Tiny internal tools"],
    ["High write volume, so batch the writes"],
    ["Break spend into calls × tokens per call × price to explain a bill jump"],
    [["Token budgets", "Per-tenant token buckets enforced at the gateway"]],
    ["ClickHouse, a time-series table, provider usage APIs"]
  ),
  card(
    "eval-pipeline",
    ["Always: every prompt or model change must be tested before users see it"],
    ["Never ship prompt changes without it"],
    ["Golden sets go stale; LLM judges have biases and must be calibrated against people"],
    ["Describe the release gate: smoke test, golden set, canary, ramp, rollback by flag"],
    [["Eval and release loop", "Registry, eval pipeline, CI/CD, feedback, feature flags"]],
    ["promptfoo, Braintrust, LangSmith, Inspect"]
  ),
  card(
    "prompt-registry",
    ["Prompts or models change often"],
    ["One frozen prompt"],
    ["Pinning per run makes answers reproducible and rollbacks instant"],
    ["Say each run records the prompt, tool and model versions it used"],
    [["Pin per run", "A run keeps its versions even when a new version ships mid-run"]],
    ["Git plus a registry table, LangSmith or Braintrust prompt hubs"]
  ),
  card(
    "llm-tracing",
    ["Always: debugging an agent needs every step, tool call, token count and cost"],
    ["Never store raw personal data in traces"],
    ["Full payloads help debugging but cost storage and carry privacy risk"],
    ["Use OpenTelemetry GenAI spans; redact before storing; never block the agent on the trace write"],
    [["Span per step", "Run, step, model call and tool call as nested spans"]],
    ["Langfuse, LangSmith, Arize Phoenix, Datadog LLM Observability"]
  ),
  card(
    "trace-replay",
    ["Debugging a reported bad answer"],
    ["When traces do not store enough to rebuild the run"],
    ["The world moves on: snapshot retrieved data by hash so a replay matches"],
    ["Turn every production failure into a permanent eval case"],
    [["Replay to test", "Replay, fix, add to the golden set"]],
    ["Built on stored traces and the prompt registry"]
  ),
  card(
    "audit-log",
    ["Regulated data or actions: who did what, when, on whose behalf"],
    ["Debug logs: those are traces"],
    ["Write-once storage kept for years"],
    ["Record the human owner of every agent action"],
    [["WORM storage", "Write once, read many, with retention lock"]],
    ["S3 Object Lock, immutable ledger tables"]
  ),
  card(
    "feature-flags",
    ["Gradual rollout, instant rollback, a kill switch for the agent"],
    ["Permanent configuration"],
    ["Flags pile up: remove old ones"],
    ["Say how fast you can stop the agent: a flag flip in seconds"],
    [["Kill switch", "One flag disables autonomous actions everywhere"]],
    ["LaunchDarkly, Unleash, AWS AppConfig"]
  ),
  card(
    "feedback-labels",
    ["Users or reviewers rate outputs"],
    ["When nobody will read the labels"],
    ["Thumbs are cheap but noisy; reviewer labels are precise but costly"],
    ["Close the loop: labels feed evals and the confidence calibrator"],
    [["Feedback to golden set", "Bad rated answers become test cases"]],
    ["Label Studio, in-app thumbs"]
  ),
  card(
    "secrets-manager",
    ["Always: API keys, tool credentials, encryption keys"],
    ["Never put secrets in prompts, tool descriptions or the sandbox"],
    ["Short-lived scoped credentials are safer but need a token exchange"],
    ["The agent acts as the user with a scoped token, never with a shared super key"],
    [["Token exchange", "Swap the user's token for a short-lived, narrow token per tool call"]],
    ["AWS Secrets Manager, HashiCorp Vault, KMS"]
  ),
  card(
    "control-plane",
    ["Tenants differ in isolation tier, or a failure must stay inside one cell"],
    ["Single-tenant internal tools"],
    ["More cells mean smaller blast radius and more operations"],
    ["Say how a tenant is routed to its cell and how keys differ per tenant"],
    [["Tenant cells", "Pooled, bridge or silo tiers; a key per tenant"]],
    ["Built in house on top of the cloud's account and network primitives"]
  ),
  card(
    "retention-erasure",
    ["Users can demand erasure, or records sit under legal hold"],
    ["Data you never store"],
    ["Erasure must reach every copy: index, cache, memory, traces, backups"],
    ["Plant a canary user and prove they vanish from every store"],
    [["Erase everywhere", "One erasure job fans out to every store that holds the user"]],
    ["Built as a workflow over every data store"]
  ),
  card(
    "reviewer-console",
    ["A person approves, edits or rejects agent output"],
    ["Fully automatic flows"],
    ["Reviewers get tired: measure approval fatigue and seed known errors"],
    ["Show the evidence next to the proposed action so review is fast"],
    [["Seeded errors", "Insert known mistakes to check reviewers really read"]],
    ["Internal admin tools"]
  ),
  card(
    "external-api",
    ["The agent acts on other systems"],
    ["Direct calls from the model with no gateway in between"],
    ["Irreversible tools need approval, an action ledger and idempotency keys"],
    ["Mark each tool read, write or irreversible and say who approves the last kind"],
    [["Agent with tools", "Agent runtime, tool gateway, external APIs"]],
    ["Payments, CRM, email, calendar, ticketing APIs"]
  ),
  card(
    "data-source",
    ["Answers come from your company's documents"],
    ["Public facts the model already knows"],
    ["Their text is untrusted and their permissions must follow the chunks"],
    ["Say how a permission change reaches the index within minutes"],
    [["Ingestion pipeline", "Webhook on change, queue, embed, index with ACLs"]],
    ["SharePoint, Google Drive, Confluence, Gmail"]
  ),
  card(
    "webhook-api",
    ["Other systems push events: a document changed, a payment settled"],
    ["Polling would be fine and simpler"],
    ["Must verify signatures and be idempotent: events arrive twice"],
    ["A second public door: put it behind the WAF and check its signature"],
    [["Event-triggered agent", "Event stream, dedupe a storm into one case, queue, agent"]],
    ["Stripe, GitHub and Slack webhooks"]
  ),
  card(
    "waf",
    ["Anything faces the internet"],
    ["Purely internal services"],
    ["Blocks known attacks; it does not stop prompt injection"],
    ["Draw it on the edge, in front of every public door"],
    [["Edge security", "WAF, then load balancer, then token check at the gateway"]],
    ["AWS WAF, Cloudflare WAF"]
  ),
  card(
    "ci-cd-pipeline",
    ["Changes ship often"],
    ["Never ship prompt changes outside it"],
    ["Eval gates slow releases a little and catch regressions"],
    ["Prompts and tool schemas ship through the same pipeline as code"],
    [["Eval gate", "A prompt change must pass the golden set before merge"]],
    ["GitHub Actions, GitLab CI"]
  ),
];

export const AGENTIC_CONCEPTS: Record<string, ComponentConcept> = Object.fromEntries(
  CARDS.map((c) => [c.componentId, c])
);
