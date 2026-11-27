"use client";

/**
 * Interview guide content for agentic problems: the same seven phases, with
 * the questions, estimates and checks that matter for AI systems, following
 * the "how to answer any question" order of the agentic notes.
 */

import type { Problem } from "@/types/problem";
import { MODEL_TIERS } from "@/data/aiPricing";
import { modelCallUsd, quotaTokensPerCall } from "@/engine/agentSim";

export const AGENTIC_GUIDE = {
  hard: [
    "Name the 2 to 3 things that make it hard, with their keywords (e.g. prompt injection, exactly once, quota at peak)",
    "Say what the worst failure is: the one thing that must never happen",
  ],
  functional: [
    "What must it do: answer, draft, decide or act?",
    "Which tools and data does it need, and who owns each one?",
    "Which actions are irreversible (money moves, messages send, records delete)?",
    "Where does a person stay in the loop: approve, correct or take over?",
  ],
  nonFunctional: [
    "Autonomy: L0 suggests only · L1 acts after approval · L2 acts and can be undone · L3 acts alone inside fixed limits",
    "Tenancy and data class: whose data, how sensitive, where must it stay?",
    "Latency: time to first words (streaming) and time to a finished task",
    "Budget: a ceiling on cost per task, not only per month",
    "Quality bars and evals: how will you know it is good before and after release?",
    "Records: audit, retention and erasure duties",
  ],
  entities: [
    "Run (one task), Step (one model call), Tool call, Approval",
    "Plus what it reads or remembers: Document chunk, Memory, Case",
    "e.g. refunds agent: Case, Turn, RefundAction, Approval",
    "Just the nouns for now; fields come later",
  ],
  estimate: [
    "Model calls/s = peak tasks/s × steps per task",
    "Tokens/min = calls/s × tokens per call × 60 (cached input counts 10% of the quota)",
    "Quota units = tokens/min ÷ the quota of one unit; keep each model under ~80%",
    "Cost per task = steps × (new input × input price + cached × cache price + output × output price)",
    "Add tools, guardrails, search and GPUs; compare with the budget per task",
    "Storage: documents and vectors, run state, traces and the audit log",
  ],
  api: [
    "User endpoints: start a run or send a message, stream events (SSE), approve, cancel",
    "Tool contracts the model sees: name, input schema, output, scope, read or write",
    "Webhooks for late results; check their signatures",
    "An idempotency key on anything that changes the world",
  ],
  data: [
    "Run and step state: session store or the workflow engine's history",
    "Chunks with vectors plus ACL and tenant fields, filtered inside the search",
    "Action ledger: idempotency key, intent and outcome, written before the call",
    "Memory with source, time and scope; erasable on request",
    "Traces with personal data removed; a write-once audit log",
  ],
  deepDive: [
    "Security: direct and indirect prompt injection, exfiltration, sandbox escape",
    "Identity: the agent acts as the user with a scoped token; tenants never mix; personal data redacted",
    "Reliability: provider outage and fallback, quota at 3× traffic, crash mid-run, retries that act twice",
    "Oversight: which actions need a person, and what happens when nobody answers",
    "Cost and latency: runaway loops, cost per task, first token and task time",
    "Quality: the eval gate, grounding, tracing for forensics, erasure",
    "Open the Agent tests tab to play each of these out on your own design",
  ],
  hldChecklist: [
    "Actors and external systems",
    "Entry and edge security: every public door, the WAF, where tokens are checked",
    "Network boundaries: private network, private endpoints, the controlled way out",
    "Identity and access: user identity, a role per service, authorisation of data and of actions",
    "The runtime and its steps, plus a zoom-in on the main piece",
    "Model layer: which models, where they run, what happens when they fail",
    "Data stores: what each holds and how long it keeps it",
    "Async and reliability: queues, retries, durable waits, more than one zone",
    "Safety: guardrails, policy, human approval where the stakes need it",
    "Operate: traces, metrics and alerts, audit log, evals, keys, cost",
    "Numbered flows: the request path, the data path and the failure path",
  ],
};

const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** The given numbers and a worked estimate from the problem's own workload. */
export function AgentEstimation({ problem }: { problem: Problem }) {
  const a = problem.agentic;
  if (!a) return null;
  const w = a.workload;
  const peak = problem.requirements.readsPerSec + problem.requirements.writesPerSec;
  const calls = peak * w.stepsPerTask;
  const tpm = calls * quotaTokensPerCall(w) * 60;
  const medium = MODEL_TIERS.medium;
  const units = Math.ceil(tpm / (medium.tpmQuota * 0.8));
  const perTask = w.stepsPerTask * modelCallUsd("medium", w);
  const rows: [string, string][] = [
    ["Peak tasks/s", fmt.format(peak)],
    ["Tasks/day", fmt.format(w.tasksPerDay)],
    ["Model calls per task", fmt.format(w.stepsPerTask)],
    ["Tokens per call", `${fmt.format(w.inputTokens)} in (${Math.round(w.cachedShare * 100)}% cached) · ${fmt.format(w.outputTokens)} out`],
    ["Budget per task", `$${a.budgetPerTaskUsd}`],
    ["First output / task", `${fmt.format(a.firstOutputSlaMs / 1000)} s / ${fmt.format(a.taskSlaMs / 1000)} s`],
  ];
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Given numbers</p>
      <div className="space-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-2 rounded-md bg-zinc-800 px-2.5 py-1.5">
            <span className="text-xs text-zinc-400">{k}</span>
            <span className="text-right font-mono text-xs text-zinc-300">{v}</span>
          </div>
        ))}
      </div>
      <details className="rounded-md border border-violet-500/20 bg-violet-500/[0.04] p-2.5">
        <summary className="cursor-pointer text-[11px] font-semibold text-violet-300">Worked estimate (try it yourself first)</summary>
        <div className="mt-2 space-y-1 font-mono text-[11px] leading-relaxed text-zinc-400">
          <p>calls/s = {fmt.format(peak)} × {fmt.format(w.stepsPerTask)} = {fmt.format(calls)}</p>
          <p>
            tokens/min ≈ {fmt.format(calls)} × {fmt.format(Math.round(quotaTokensPerCall(w)))} × 60 = {fmt.format(Math.round(tpm / 1e6 * 10) / 10)}M
          </p>
          <p>
            on a {medium.example}-class model: ≈ {units} quota unit{units === 1 ? "" : "s"} at 80%
          </p>
          <p>
            model cost/task ≈ {fmt.format(w.stepsPerTask)} × ${modelCallUsd("medium", w).toFixed(4)} = ${perTask.toFixed(4)}
          </p>
          <p className="font-sans text-zinc-500">
            Routing easy steps to a small model and caching the prompt prefix usually cut this by 2 to 10 times. Check it in the Simulate tab.
          </p>
        </div>
      </details>
    </div>
  );
}
