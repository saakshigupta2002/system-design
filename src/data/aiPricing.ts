/**
 * AI price and speed sheet used by the agent simulation.
 *
 * Every number carries where it came from. "checked" means it was read on the
 * named public source on the date in AI_PRICES_CHECKED. "assumed" means no
 * public page states it, so it is a working number: change it in the Inspect
 * panel or here when you know better.
 */

import type { ModelTier } from "@/types/component";
import type { ComponentRole } from "@/data/roles";

export const AI_PRICES_CHECKED = "November 2026";

export interface ModelTierSpec {
  tier: ModelTier;
  label: string;
  /** An example model in this class, for the label only. */
  example: string;
  /** USD per million input tokens (not cached). */
  inPerM: number;
  /** USD per million input tokens read from the prompt cache. */
  cacheReadPerM: number;
  /** USD per million output tokens. */
  outPerM: number;
  /** Median time to first token, ms. */
  ttftMs: number;
  /** Output speed, tokens per second. */
  outTokensPerSec: number;
  /** Provider quota per quota unit (one node replica): input tokens per
   *  minute, where cached input counts 10%. */
  tpmQuota: number;
  /** Provider quota per quota unit: requests per minute. */
  rpmQuota: number;
  /** Self-hosted only: USD per hour per replica (a GPU server), paid whether
   *  it is busy or idle. Token prices are 0 for this tier. */
  hourlyUsd?: number;
  source: string;
  status: "checked" | "assumed";
}

export const MODEL_TIERS: Record<ModelTier, ModelTierSpec> = {
  small: {
    tier: "small",
    label: "Small, fast model",
    example: "Claude Haiku 5.5",
    inPerM: 0.1,
    cacheReadPerM: 0.01,
    outPerM: 0.5,
    ttftMs: 600,
    outTokensPerSec: 150,
    tpmQuota: 3_000_000,
    rpmQuota: 5_000,
    source:
      "Prices: Anthropic pricing page (Haiku 5.5 $0.10 / $0.50, cache read $0.01). First token 0.6 to 1.5 s and quotas are assumed working numbers.",
    status: "checked",
  },
  medium: {
    tier: "medium",
    label: "Balanced model",
    example: "Claude Sonnet 5.5",
    inPerM: 2,
    cacheReadPerM: 0.1,
    outPerM: 10,
    ttftMs: 900,
    outTokensPerSec: 80,
    tpmQuota: 3_000_000,
    rpmQuota: 5_000,
    source:
      "Prices: Anthropic pricing page (Sonnet 5.5 $2 / $10, cache read $0.10). First token, speed and quotas are assumed working numbers.",
    status: "checked",
  },
  large: {
    tier: "large",
    label: "Frontier model",
    example: "Claude Opus 5.5",
    inPerM: 4,
    cacheReadPerM: 0.2,
    outPerM: 20,
    ttftMs: 2000,
    outTokensPerSec: 40,
    tpmQuota: 2_000_000,
    rpmQuota: 2_000,
    source:
      "Prices: Anthropic pricing page (Opus 5.5 $4 / $20). The cache read assumes the same 5% ratio as Sonnet. First token, speed and quotas are assumed.",
    status: "checked",
  },
  "self-hosted": {
    tier: "self-hosted",
    label: "Self-hosted open model",
    example: "Qwen3-32B on 4 GPUs",
    inPerM: 0,
    cacheReadPerM: 0,
    outPerM: 0,
    ttftMs: 400,
    outTokensPerSec: 40,
    // Capacity is the GPU server, not a provider quota: about 3 requests a
    // second per server for a 32B model (assumed).
    tpmQuota: 1_000_000_000,
    rpmQuota: 180,
    hourlyUsd: 10.49,
    source:
      "EC2 g6e.12xlarge (4 × L40S) $10.49 an hour on demand in us-east-1 (checked). About 3 requests a second for a 32B model is assumed.",
    status: "assumed",
  },
  "self-hosted-small": {
    tier: "self-hosted-small",
    label: "Self-hosted small model",
    example: "8B open model on 1 GPU",
    inPerM: 0,
    cacheReadPerM: 0,
    outPerM: 0,
    ttftMs: 250,
    outTokensPerSec: 80,
    // About 25 short requests a second on one L40S with continuous batching (assumed).
    tpmQuota: 1_000_000_000,
    rpmQuota: 1500,
    hourlyUsd: 1.861,
    source:
      "EC2 g6e.xlarge (1 × L40S, 48 GB) $1.861 an hour on demand in us-east-1 (checked). About 25 requests a second for an 8B model is assumed.",
    status: "assumed",
  },
};

export const MODEL_TIER_ORDER: ModelTier[] = ["small", "medium", "large", "self-hosted-small", "self-hosted"];

/** Cost of one call to a non-LLM AI or tool piece, in USD. */
export interface PerCallCost {
  usd: number;
  note: string;
  status: "checked" | "assumed";
}

export const PER_CALL_COST: Partial<Record<ComponentRole, PerCallCost>> = {
  "embedding-model": {
    usd: 0.000002,
    note: "Titan Text Embeddings V2, $0.02 per million tokens, about 100 tokens a query",
    status: "checked",
  },
  reranker: { usd: 0.002, note: "Cohere Rerank 3.5 on Bedrock, $2 per 1,000 queries", status: "checked" },
  guardrails: {
    usd: 0.0003,
    note: "Bedrock Guardrails, $0.15 per 1,000 text units; about 2 units per check (user input and final answer)",
    status: "checked",
  },
  "browser-sandbox": {
    usd: 0.0003,
    note: "Hosted browser about $0.10 per session-hour, about 10 s per step",
    status: "assumed",
  },
  "code-sandbox": {
    usd: 0.0008,
    note: "Sandbox about $0.05 per vCPU-hour, 2 vCPU for about 30 s per run",
    status: "assumed",
  },
  "document-parser": { usd: 0.0015, note: "Managed OCR, about $1.50 per 1,000 pages", status: "assumed" },
  "speech-models": { usd: 0.0002, note: "Streaming speech-to-text, about $0.0077 a minute, one turn about 1.5 s", status: "assumed" },
  "external-api": { usd: 0, note: "Your own or partner APIs: no per-call price assumed", status: "assumed" },
};

/** Web search tool calls through a tool gateway are priced separately. */
export const WEB_SEARCH_USD = 0.01; // $10 per 1,000 searches (Claude web search tool, checked)

/** Cached input counts this share toward the input-token quota. */
export const CACHED_QUOTA_SHARE = 0.1;
