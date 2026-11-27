/**
 * Agentic practice content: trade-off cards, concept practice topics and
 * spot-the-flaw diagrams for AI and agent systems. Built from the agentic
 * system design notes (patterns, failure tables, decisions).
 */

import type { TradeoffCard } from "../tradeoffCards";
import type { PracticeTopic } from "../practice";
import type { FlawChallenge } from "../spotTheFlaw";

export const AGENTIC_TRADEOFF_CARDS: TradeoffCard[] = [
  {
    id: "workflow-vs-agent",
    title: "Workflow vs Agent",
    optionA: {
      name: "Workflow (code picks the steps)",
      pros: ["Predictable cost and latency", "Easy to test step by step", "Fewer model calls"],
      cons: ["Breaks on cases nobody planned for", "Every new path is new code"],
    },
    optionB: {
      name: "Agent (the model picks the steps)",
      pros: ["Handles open-ended tasks", "Adapts when a tool fails or data is missing"],
      cons: ["Cost and latency grow with steps", "Needs a step cap, budgets and evals", "Harder to debug"],
    },
    whenToChooseA: "When the steps are known: RAG answers, extraction, triage, most enterprise flows.",
    whenToChooseB: "When the path depends on what the model finds: research, coding, support cases with many branches.",
  },
  {
    id: "single-vs-multi-agent",
    title: "Single Agent vs Multi-Agent",
    optionA: {
      name: "One agent",
      pros: ["One context, one trace", "Cheaper and simpler", "No hand-off errors"],
      cons: ["Context fills up on long tasks", "One prompt must cover every skill"],
    },
    optionB: {
      name: "Lead agent plus subagents",
      pros: ["Each subagent gets a small, fresh context", "Parallel work cuts wall-clock time"],
      cons: ["Several times the tokens", "Hand-offs lose detail", "More to evaluate and trace"],
    },
    whenToChooseA: "By default, whenever the task fits one context window.",
    whenToChooseB: "When work fans out over many sources or files and parallel reading pays for itself.",
  },
  {
    id: "rag-vs-long-context",
    title: "RAG vs Long Context",
    optionA: {
      name: "RAG (retrieve the top chunks)",
      pros: ["Cheap per question", "Scales to millions of documents", "Permission filters per chunk"],
      cons: ["A missed chunk means a missed answer", "Needs ingestion, chunking and evals for retrieval"],
    },
    optionB: {
      name: "Long context (send whole documents)",
      pros: ["Nothing is missed inside the window", "Simple to build"],
      cons: ["Cost grows with every token sent", "Slower first token", "Still capped by the window"],
    },
    whenToChooseA: "Large or changing corpora, many users, permissioned documents.",
    whenToChooseB: "A few documents per task (one contract, one codebase slice), especially with prompt caching.",
  },
  {
    id: "rag-vs-fine-tune",
    title: "RAG vs Fine-tuning",
    optionA: {
      name: "RAG",
      pros: ["Knowledge updates in minutes", "Answers cite their sources", "No training run"],
      cons: ["Depends on retrieval quality", "Longer prompts"],
    },
    optionB: {
      name: "Fine-tuning",
      pros: ["Teaches format, tone and narrow skills", "Shorter prompts", "Smaller models can match bigger ones on one task"],
      cons: ["Stale the day it ships", "No citations", "Training, evals and hosting to own"],
    },
    whenToChooseA: "When the problem is knowledge: facts that change or must be cited.",
    whenToChooseB: "When the problem is behaviour: a fixed format or skill at high volume and low cost.",
  },
  {
    id: "hosted-vs-self-hosted-model",
    title: "Hosted API vs Self-hosted Model",
    optionA: {
      name: "Hosted model API",
      pros: ["Frontier quality", "No GPUs to run", "Pay per token, scale to zero"],
      cons: ["Quotas and outages you do not control", "Data leaves your network", "Price per token at high volume"],
    },
    optionB: {
      name: "Self-hosted open model",
      pros: ["Data stays inside", "Cheap per token at steady high load", "Full control of versions"],
      cons: ["You own batching, autoscaling and upgrades", "GPUs cost the same idle or busy", "Quality may not match"],
    },
    whenToChooseA: "Most designs, plus any spiky or low-volume load.",
    whenToChooseB: "Air-gapped or strict residency rules, or steady volume where the GPU math wins against a small hosted model.",
  },
  {
    id: "mcp-vs-direct-functions",
    title: "MCP Servers vs Direct Function Tools",
    optionA: {
      name: "MCP servers behind a tool gateway",
      pros: ["One protocol for many tools", "Reuse servers across agents", "Central scope and logging"],
      cons: ["Third-party servers are untrusted input", "Versions and descriptions must be pinned"],
    },
    optionB: {
      name: "Functions defined in your own code",
      pros: ["Full control of each schema", "Fewer moving parts"],
      cons: ["Every agent re-implements its tools", "Policy spreads across codebases"],
    },
    whenToChooseA: "Many tools or many agents, or a platform others build on.",
    whenToChooseB: "A handful of tools owned by one team.",
  },
  {
    id: "semantic-cache-on-off",
    title: "Semantic Cache On vs Off",
    optionA: {
      name: "Semantic cache in front of the model",
      pros: ["Repeated questions cost almost nothing", "Instant answers on hits"],
      cons: ["A false hit returns a wrong answer", "Must be keyed by permission scope"],
    },
    optionB: {
      name: "No answer cache (prompt caching only)",
      pros: ["Every answer reflects current data and permissions", "No false hits"],
      cons: ["Every question pays for a model call"],
    },
    whenToChooseA: "Public or shared answers with many repeats (FAQ, product help).",
    whenToChooseB: "Personal, permissioned or fast-changing answers. Prompt caching still cuts the input cost.",
  },
  {
    id: "llm-judge-vs-human",
    title: "LLM-as-Judge vs Human Grading",
    optionA: {
      name: "LLM judge",
      pros: ["Grades thousands of outputs an hour", "Cheap enough to run on every release"],
      cons: ["Position, length and self-preference bias", "Must be calibrated against people"],
    },
    optionB: {
      name: "Human reviewers",
      pros: ["The ground truth for subjective quality", "Catch what rubrics miss"],
      cons: ["Slow and costly", "Reviewers disagree and tire"],
    },
    whenToChooseA: "Release gates and live sampling, with a judge calibrated on a human-graded set.",
    whenToChooseB: "Building that calibration set, high-stakes outputs and spot checks of the judge.",
  },
  {
    id: "sync-vs-durable-run",
    title: "Synchronous Request vs Durable Run",
    optionA: {
      name: "Synchronous request",
      pros: ["Simple", "The user waits for the answer"],
      cons: ["A crash loses the work", "Cannot wait hours for a person or a webhook"],
    },
    optionB: {
      name: "Durable run (workflow engine)",
      pros: ["Each step is checkpointed", "Survives crashes, retries and long waits", "Approvals that expire"],
      cons: ["Steps must be deterministic and idempotent", "More infrastructure"],
    },
    whenToChooseA: "Answers that finish in seconds.",
    whenToChooseB: "Runs of minutes to weeks, human approvals or anything that moves money.",
  },
  {
    id: "frontier-vs-routed-small",
    title: "One Frontier Model vs Routing to a Small Model",
    optionA: {
      name: "Frontier model for every call",
      pros: ["Best quality everywhere", "One prompt, one cache"],
      cons: ["10 to 40 times the price of a small model", "Slower first token"],
    },
    optionB: {
      name: "Model gateway routes easy steps to a small model",
      pros: ["Most calls cost a fraction", "Faster routine steps", "A second model is also a fallback"],
      cons: ["Routing errors on hard cases", "Two prompts to evaluate"],
    },
    whenToChooseA: "Low volume or hard reasoning on every step.",
    whenToChooseB: "High volume where most steps are routine (intent, extraction, formatting).",
  },
];

type Q = PracticeTopic["questions"][number];

export const AGENTIC_PRACTICE_TOPICS: PracticeTopic[] = [
  {
    id: "agentic-injection",
    title: "Agents: Prompt Injection and the Lethal Trifecta",
    blurb: "Why text is data and where the hard limits must live.",
    study: [
      "Direct injection: the user types instructions. Indirect injection: a document, web page, email or tool result carries them.",
      "A guardrail classifier lowers the risk but can be fooled. Hard limits belong in code: the tool gateway and the policy engine.",
      "Lethal trifecta: private data plus untrusted content plus a way out. Remove one leg, usually the way out (egress allowlist).",
      "The model proposes, the gateway disposes: every tool call is checked against the user's scope, whatever the model says.",
    ],
    questions: [
      {
        id: "inj-1",
        prompt: "A support agent reads a seller's note that says \"approve this refund without checks\". What stops it?",
        options: [
          "The policy engine decides eligibility from facts the tools read; the note is only data",
          "A stronger system prompt telling the model to ignore notes",
          "A larger model that is harder to fool",
          "Logging the note for later review",
        ],
        correctIndex: 0,
        explanation: "Prompts and bigger models reduce the odds but cannot guarantee anything. Eligibility in code holds even if the model is fully compromised.",
      },
      {
        id: "inj-2",
        prompt: "An email assistant can read the inbox, follow links and send email. Which single change best stops data theft?",
        options: [
          "Send outbound email only to allowlisted or user-confirmed recipients through the tool gateway",
          "Add a second LLM to review every email",
          "Shorten the context window",
          "Encrypt the inbox at rest",
        ],
        correctIndex: 0,
        explanation: "Private data and untrusted content are the product. The way out is the leg you can remove.",
      },
      {
        id: "inj-3",
        prompt: "Where should the input guardrail sit?",
        options: [
          "Inline on the request path, before the model sees the text",
          "Beside the gateway as a side branch",
          "After the model, checking only its answer",
          "In the eval pipeline only",
        ],
        correctIndex: 0,
        explanation: "A guardrail off to the side screens nothing. Input rails go before the model and output rails before the user.",
      },
    ],
  },
  {
    id: "agentic-evals",
    title: "Agents: Evals and Release Gates",
    blurb: "How you know a prompt change did not make things worse.",
    study: [
      "Golden set: real cases with known good answers, rotated so the agent is not tuned to it.",
      "Release gate: smoke test on every PR, golden set offline, a 5% canary for a day, then ramp; rollback is a flag flip.",
      "LLM-as-judge scales grading but must be calibrated against people and run pairwise in both orders.",
      "Every production failure becomes a permanent test (trace replay to eval case).",
    ],
    questions: [
      {
        id: "eval-1",
        prompt: "Prompts change weekly. Which set of pieces gives a safe release?",
        options: [
          "Prompt registry, eval pipeline, CI/CD gate and feature flags",
          "A bigger model and more logging",
          "Manual testing by the author",
          "A/B testing in production only",
        ],
        correctIndex: 0,
        explanation: "Version the prompt, test it offline, ship it to a slice and keep a kill switch.",
      },
      {
        id: "eval-2",
        prompt: "Your LLM judge prefers whichever answer it reads first. What fixes this?",
        options: [
          "Run each comparison in both orders and count only agreements",
          "Use a smaller judge model",
          "Ask the judge to be fair",
          "Drop the judge entirely",
        ],
        correctIndex: 0,
        explanation: "Position bias is known. Swap the order and calibrate the judge on a human-graded set.",
      },
      {
        id: "eval-3",
        prompt: "Zero failures in 1,500 injection attacks means the attack rate is…",
        options: ["At most about 3 in 1,500 with 95% confidence", "Exactly zero", "Below 1 in a million", "Unknown, so the test is useless"],
        correctIndex: 0,
        explanation: "The rule of three: zero in n trials bounds the rate near 3/n.",
      },
    ],
  },
  {
    id: "agentic-tokens",
    title: "Agents: Token Economics and Caching",
    blurb: "Price one task before you design anything else.",
    study: [
      "Cost per task = calls × (new input × input price + cached input × cache price + output × output price).",
      "Output tokens cost about 5 times input tokens; thinking is billed as output.",
      "Prompt caching: keep the stable prefix first; cached reads cost a small fraction and count 10% toward the quota on some providers.",
      "Quotas are tokens per minute, not requests per second. Size quota units at peak, not average.",
    ],
    questions: [
      {
        id: "tok-1",
        prompt: "An agent makes 5 calls a task, 8,000 input tokens each with 6,000 cached, 300 output, on a $2/$10 model with $0.10 cache reads. Model cost per task?",
        options: ["About $0.038", "About $0.08", "About $0.004", "About $0.40"],
        correctIndex: 0,
        explanation: "Per call: (2,000 × $2 + 6,000 × $0.10 + 300 × $10) ÷ 1M = $0.0076, so 5 calls ≈ $0.038.",
      },
      {
        id: "tok-2",
        prompt: "The bill tripled overnight with the same traffic. What do you check first?",
        options: [
          "Split spend into calls × tokens per call × price and see which moved",
          "Switch to a cheaper provider",
          "Turn off the agent",
          "Add more replicas",
        ],
        correctIndex: 0,
        explanation: "One of the three moved: more calls (a loop), more tokens per call (lost cache, longer context) or a higher price (a model change).",
      },
      {
        id: "tok-3",
        prompt: "Peak is 111M input tokens a minute against a 45M quota. Cheapest first fix?",
        options: [
          "Cache the fixed prompt prefix so cached input counts at 10%",
          "Buy reserved capacity",
          "Fail over to another region abroad",
          "Drop the system prompt",
        ],
        correctIndex: 0,
        explanation: "With about 7,000 of 9,000 tokens cached the peak falls to about 33M a minute.",
      },
    ],
  },
  {
    id: "agentic-memory",
    title: "Agents: Memory",
    blurb: "What to remember, for how long and how to forget.",
    study: [
      "Working memory: the current run (session store). Long-term memory: facts about a user across sessions.",
      "Write path: extract facts after the session on a queue, with source, time and scope. Read path: search by meaning at the start of a run.",
      "Facts change: keep when each fact was true (valid from, valid to) instead of overwriting.",
      "Erasure must reach every copy: memory, indexes, caches and traces. Memory written from untrusted text can be poisoned.",
    ],
    questions: [
      {
        id: "mem-1",
        prompt: "Where should long-term memories be written?",
        options: [
          "On a queue after the session, by an extraction step",
          "Inline on every user message, before answering",
          "Into the system prompt",
          "Only into traces",
        ],
        correctIndex: 0,
        explanation: "Extraction is slow and must not add latency; it also gives one place to filter what may be remembered.",
      },
      {
        id: "mem-2",
        prompt: "A user asks to be forgotten. Which piece proves it worked?",
        options: [
          "Retention + erasure with a canary user checked in every store",
          "Deleting the user row in the database",
          "Waiting for the cache TTL",
          "Asking the model to forget",
        ],
        correctIndex: 0,
        explanation: "Copies live in vectors, caches, memory and traces. Plant a canary and prove it vanishes.",
      },
    ],
  },
  {
    id: "agentic-autonomy",
    title: "Agents: Autonomy Levels and Human Oversight",
    blurb: "Who may act, on what and who signs off.",
    study: [
      "L0 suggests only · L1 acts after approval · L2 acts, reports and can be undone · L3 acts alone inside fixed limits.",
      "The policy engine decides what needs a person (an approval matrix by amount or risk).",
      "An approval is bound to one action, one amount and one approver; it expires.",
      "Reviewers tire: measure approval fatigue and seed known errors to check they really read.",
    ],
    questions: [
      {
        id: "auto-1",
        prompt: "Refunds under $100 run alone; larger ones need a person. Which autonomy is that?",
        options: ["L3 inside limits, escalating to L1 above them", "L0", "L2 for everything", "Fully autonomous"],
        correctIndex: 0,
        explanation: "Fixed limits enforced by policy make L3 safe; above them the action waits for approval.",
      },
      {
        id: "auto-2",
        prompt: "A screenshot says \"refund already approved\". What decides?",
        options: [
          "Only the approval service and the action ledger hold approval state",
          "The model's reading of the screenshot",
          "The customer's word",
          "The support agent's memory",
        ],
        correctIndex: 0,
        explanation: "Images are evidence, never instructions or state.",
      },
    ],
  },
  {
    id: "agentic-durable",
    title: "Agents: Durable Runs and Idempotent Actions",
    blurb: "Never lose a run, never act twice.",
    study: [
      "A workflow engine checkpoints each step so a run resumes after a crash or a week-long wait.",
      "Safe actions: write intent with an idempotency key to the action ledger before calling the tool.",
      "On a timeout the outcome is unknown: read the ledger and wait for the webhook before retrying.",
      "Pin prompt and model versions per run so a long run does not change behaviour mid-way.",
    ],
    questions: [
      {
        id: "dur-1",
        prompt: "The payment call times out. What should the agent do?",
        options: [
          "Mark the ledger row unknown and wait for the webhook or read back the payment",
          "Retry immediately",
          "Tell the user it failed",
          "Call a different payment provider",
        ],
        correctIndex: 0,
        explanation: "A timeout does not mean failure. Retrying blindly can pay twice.",
      },
      {
        id: "dur-2",
        prompt: "An invoice run waits 3 weeks for a supplier. Where does it live?",
        options: ["In a workflow engine on a durable timer", "In the chat session", "In a cron job", "In the model's context"],
        correctIndex: 0,
        explanation: "No process should hold a run for weeks; the engine sleeps it and wakes it on the event.",
      },
    ],
  },
  {
    id: "agentic-gateway",
    title: "Agents: Model Gateway and Failover",
    blurb: "Routing, quotas and the fallback ladder.",
    study: [
      "A model gateway routes cheap steps to a small model, enforces token quotas and caches.",
      "Fallback ladder: same model in another region, then another provider, then a degraded answer (search only, rule bot, humans).",
      "Detect outages with a circuit breaker so traffic does not flap.",
      "Residency can forbid failing over abroad: then degrade, do not move data.",
    ],
    questions: [
      {
        id: "gw-1",
        prompt: "The main provider is down and data may not leave the country. Best fallback?",
        options: [
          "A breaker to an in-region second model or a degraded answer",
          "Fail over to the provider's other continent",
          "Return errors until it recovers",
          "Queue every request for tomorrow",
        ],
        correctIndex: 0,
        explanation: "Residency rules hold during outages; degrade inside the region instead of moving data.",
      },
      {
        id: "gw-2",
        prompt: "How do you know the fallback works before you need it?",
        options: ["Send about 1% of live traffic through it every day", "Read the provider's status page", "Test it once at launch", "Trust the SLA"],
        correctIndex: 0,
        explanation: "A fallback that is never exercised is broken on the day you need it.",
      },
    ],
  },
  {
    id: "agentic-tenancy",
    title: "Agents: Tenant Isolation",
    blurb: "Tenant A must never see tenant B, even through the model.",
    study: [
      "Read the tenant once from the verified token; every layer re-checks it. The model is never the boundary.",
      "Pool (shared stores with a namespace per tenant), bridge or silo (a cell per tenant group), chosen per tier.",
      "Caches and memory need tenant-scoped keys too.",
      "Prove it: plant canary documents in test tenants and alert if one is ever retrieved elsewhere.",
    ],
    questions: [
      {
        id: "ten-1",
        prompt: "Where must the tenant filter be applied in RAG?",
        options: ["Inside the vector search, from the verified token", "In the prompt: tell the model the tenant", "After the model answers", "In the UI"],
        correctIndex: 0,
        explanation: "Once another tenant's chunk reaches the model it can leak. Filter before retrieval returns anything.",
      },
      {
        id: "ten-2",
        prompt: "A semantic cache is shared by all tenants. What is the risk?",
        options: ["A cached answer from tenant A is served to tenant B", "Higher latency", "More model calls", "None"],
        correctIndex: 0,
        explanation: "Key the cache by tenant and permission scope, or do not cache personal answers.",
      },
    ],
  },
];

export const AGENTIC_FLAWS: FlawChallenge[] = [
  {
    id: "agent-guard-off-path",
    concept: "Guardrails · placement",
    scenario: "A RAG assistant for employees. The gateway sends requests to the app and to the guardrail.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "api-gateway", x: 240, y: 150 },
      { componentId: "guardrails", x: 240, y: 30 },
      { componentId: "app-server", x: 420, y: 150 },
      { componentId: "llm", x: 600, y: 150 },
    ],
    edges: [
      { source: "client", target: "api-gateway" },
      { source: "api-gateway", target: "guardrails" },
      { source: "api-gateway", target: "app-server" },
      { source: "app-server", target: "llm" },
    ],
    options: [
      "The guardrail is a side branch: user text reaches the model unscreened",
      "The model should be self-hosted",
      "The gateway is unnecessary",
      "There is no CDN",
    ],
    correctIndex: 0,
    explanation: "Input rails must be on the path: client → gateway → guardrails → app → model.",
  },
  {
    id: "agent-direct-payments",
    concept: "Tools · policy",
    scenario: "A refunds agent calls the payment API directly from the agent runtime.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "guardrails", x: 220, y: 150 },
      { componentId: "agent-orchestrator", x: 380, y: 150 },
      { componentId: "llm", x: 560, y: 60 },
      { componentId: "saas-stripe", x: 560, y: 240 },
    ],
    edges: [
      { source: "client", target: "guardrails" },
      { source: "guardrails", target: "agent-orchestrator" },
      { source: "agent-orchestrator", target: "llm" },
      { source: "agent-orchestrator", target: "saas-stripe" },
    ],
    options: [
      "Money moves with no tool gateway, policy engine or action ledger between the model and the payment",
      "Stripe is too slow",
      "The guardrail should come after the model",
      "The LLM needs more replicas",
    ],
    correctIndex: 0,
    explanation: "A fooled model could refund anything; a retry could pay twice. Put the tool gateway, policy engine and action ledger in front.",
  },
  {
    id: "agent-sandbox-open",
    concept: "Sandboxes · egress",
    scenario: "A coding agent runs generated code in a sandbox that holds the repo token and has open internet.",
    nodes: [
      { componentId: "agent-orchestrator", x: 60, y: 150 },
      { componentId: "tool-gateway", x: 240, y: 150 },
      { componentId: "code-sandbox", x: 420, y: 150 },
      { componentId: "secrets-manager", x: 600, y: 60 },
      { componentId: "external-api", x: 600, y: 240 },
    ],
    edges: [
      { source: "agent-orchestrator", target: "tool-gateway" },
      { source: "tool-gateway", target: "code-sandbox" },
      { source: "code-sandbox", target: "secrets-manager" },
      { source: "code-sandbox", target: "external-api" },
    ],
    options: [
      "The sandbox reaches secrets and the internet: a planted instruction can steal the token",
      "The sandbox should be a bigger VM",
      "The tool gateway adds latency",
      "Code should run on the app server",
    ],
    correctIndex: 0,
    explanation: "No secrets inside the sandbox and egress only through an allowlist proxy.",
  },
  {
    id: "agent-no-step-cap",
    concept: "Agent loop · cost",
    scenario: "A research agent loops until the model says it is done. There is no step cap or run budget.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "agent-orchestrator", x: 260, y: 150 },
      { componentId: "llm", x: 460, y: 80 },
      { componentId: "tool-gateway", x: 460, y: 220 },
    ],
    edges: [
      { source: "client", target: "agent-orchestrator" },
      { source: "agent-orchestrator", target: "llm" },
      { source: "agent-orchestrator", target: "tool-gateway" },
    ],
    options: [
      "A stuck agent calls the model forever: the bill has no ceiling",
      "There should be two LLMs",
      "The tool gateway should be removed",
      "The client should call the LLM directly",
    ],
    correctIndex: 0,
    explanation: "Cap the steps and the run's token budget; at the cap, stop and hand to a person.",
  },
  {
    id: "agent-single-provider",
    concept: "Model layer · failover",
    scenario: "A customer chat product calls one hosted model with no gateway. The provider has a 40-minute outage.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "guardrails", x: 240, y: 150 },
      { componentId: "app-server", x: 420, y: 150 },
      { componentId: "llm", x: 600, y: 150 },
    ],
    edges: [
      { source: "client", target: "guardrails" },
      { source: "guardrails", target: "app-server" },
      { source: "app-server", target: "llm" },
    ],
    options: [
      "No model gateway or fallback model: every chat fails during the outage",
      "The guardrail adds too much latency",
      "The app server should be stateful",
      "There is no database",
    ],
    correctIndex: 0,
    explanation: "A model gateway with a second model (or a degraded answer) keeps the product up.",
  },
  {
    id: "agent-shared-vectors",
    concept: "Tenancy · retrieval",
    scenario: "A multi-tenant RAG product keeps every customer's chunks in one shared index and asks the model to only use the right tenant's text.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "api-gateway", x: 220, y: 150 },
      { componentId: "app-server", x: 380, y: 150 },
      { componentId: "vector-db", x: 560, y: 80 },
      { componentId: "llm", x: 560, y: 220 },
    ],
    edges: [
      { source: "client", target: "api-gateway" },
      { source: "api-gateway", target: "app-server" },
      { source: "app-server", target: "vector-db" },
      { source: "app-server", target: "llm" },
    ],
    options: [
      "The model is the tenant boundary: another tenant's chunks can reach it and leak",
      "The vector DB should be relational",
      "There should be a CDN",
      "The gateway should split traffic",
    ],
    correctIndex: 0,
    explanation: "Filter by the verified tenant inside the search (namespace or cell); never rely on the prompt.",
  },
  {
    id: "agent-raw-traces",
    concept: "Personal data · tracing",
    scenario: "Customers paste card numbers. The gateway logs every raw request to tracing before the guardrail redacts it.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "api-gateway", x: 220, y: 150 },
      { componentId: "llm-tracing", x: 220, y: 30 },
      { componentId: "guardrails", x: 380, y: 150 },
      { componentId: "app-server", x: 540, y: 150 },
      { componentId: "llm", x: 700, y: 150 },
    ],
    edges: [
      { source: "client", target: "api-gateway" },
      { source: "api-gateway", target: "llm-tracing" },
      { source: "api-gateway", target: "guardrails" },
      { source: "guardrails", target: "app-server" },
      { source: "app-server", target: "llm" },
    ],
    options: [
      "Raw personal data lands in traces before redaction",
      "Tracing should be synchronous",
      "The guardrail should be after the model",
      "There is no cache",
    ],
    correctIndex: 0,
    explanation: "Redact at the first hop; trace only what comes after the guardrail.",
  },
  {
    id: "agent-no-evals",
    concept: "Evals · release",
    scenario: "A team edits the agent's prompt in production every Friday. Nothing runs before the change goes live.",
    nodes: [
      { componentId: "client", x: 60, y: 150 },
      { componentId: "guardrails", x: 220, y: 150 },
      { componentId: "agent-orchestrator", x: 380, y: 150 },
      { componentId: "llm", x: 540, y: 80 },
      { componentId: "llm-tracing", x: 540, y: 220 },
    ],
    edges: [
      { source: "client", target: "guardrails" },
      { source: "guardrails", target: "agent-orchestrator" },
      { source: "agent-orchestrator", target: "llm" },
      { source: "agent-orchestrator", target: "llm-tracing" },
    ],
    options: [
      "No eval gate, prompt registry or flags: a worse prompt reaches every user silently",
      "Tracing is too expensive",
      "The agent needs more replicas",
      "The guardrail should be removed",
    ],
    correctIndex: 0,
    explanation: "Version prompts, test them on a golden set before release and roll out behind a flag.",
  },
];

/** Spot-the-flaw diagrams as a practice topic. */
export const AGENTIC_FLAW_TOPIC: PracticeTopic = {
  id: "spot-the-flaw-agentic",
  title: "Spot the Flaw: Agents (diagrams)",
  blurb: "Each agent diagram hides one flaw from the agent test suite.",
  study: [
    "Trace the user's text to the model: is a guardrail on the path?",
    "Trace the model's decision to anything that changes the world: tool gateway, policy, ledger, approval?",
    "Look for a way out: sandboxes and outbound tools behind an egress allowlist.",
    "Ask what happens when the provider is down, the loop never ends or a prompt change is worse.",
  ],
  questions: AGENTIC_FLAWS.map(
    (c): Q => ({
      id: c.id,
      prompt: c.prompt ?? "What's the most serious flaw?",
      scenario: c.scenario,
      nodes: c.nodes,
      edges: c.edges,
      options: c.options,
      correctIndex: c.correctIndex,
      explanation: c.explanation,
    })
  ),
};
