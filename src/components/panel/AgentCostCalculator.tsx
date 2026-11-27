"use client";

/**
 * Tokens and cost: the back-of-envelope estimate for AI systems. Model calls
 * per second, tokens per minute against quota, quota units needed and cost
 * per task, from the same formulas the agent simulation uses.
 */

import { useState } from "react";
import type { Node } from "@xyflow/react";
import { Coins, Wand2 } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { useCanvasStore, type ComponentNodeData } from "@/store/canvasStore";
import { getProblemById } from "@/data/problems";
import { MODEL_TIERS, MODEL_TIER_ORDER } from "@/data/aiPricing";
import { agentWorkloadFor } from "@/lib/agentWorkload";
import { modelCallCapacity, modelCallUsd, quotaTokensPerCall } from "@/engine/agentSim";
import type { ModelTier } from "@/types/component";

const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const INPUT = "w-full rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1 font-mono text-xs text-zinc-200 outline-none focus:border-cyan-500";

export function AgentCostCalculator() {
  const problemId = useAppStore((s) => s.selectedProblemId);
  const nodes = useCanvasStore((s) => s.nodes);
  const problem = getProblemById(problemId);
  const workload = agentWorkloadFor(problem, nodes.filter((n) => n.type !== "text") as Node<ComponentNodeData>[]);

  const [peak, setPeak] = useState(10);
  const [perDay, setPerDay] = useState(100_000);
  const [steps, setSteps] = useState(5);
  const [input, setInput] = useState(6000);
  const [cachedPct, setCachedPct] = useState(60);
  const [output, setOutput] = useState(300);
  const [tier, setTier] = useState<ModelTier>("medium");

  if (!workload) return null;

  const w = { stepsPerTask: steps, inputTokens: input, cachedShare: cachedPct / 100, outputTokens: output, toolCallsPerStep: 1, tasksPerDay: perDay, streaming: true };
  const calls = peak * steps;
  const tpm = calls * quotaTokensPerCall(w) * 60;
  const unitCap = modelCallCapacity(tier, w);
  const units = Math.ceil(calls / (unitCap * 0.8));
  const spec = MODEL_TIERS[tier];
  const perTask = spec.hourlyUsd
    ? (spec.hourlyUsd * units * 730) / Math.max(1, perDay * 30)
    : steps * modelCallUsd(tier, w);
  const monthly = perTask * perDay * 30;
  const budget = problem?.agentic?.budgetPerTaskUsd;

  function loadProblem() {
    if (!problem?.agentic) return;
    const pw = problem.agentic.workload;
    setPeak(problem.requirements.readsPerSec + problem.requirements.writesPerSec);
    setPerDay(pw.tasksPerDay);
    setSteps(pw.stepsPerTask);
    setInput(pw.inputTokens);
    setCachedPct(Math.round(pw.cachedShare * 100));
    setOutput(pw.outputTokens);
  }

  const field = (label: string, value: number, set: (v: number) => void, step = 1) => (
    <label className="space-y-0.5">
      <span className="text-[11px] text-zinc-400">{label}</span>
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v) && v >= 0) set(v);
        }}
        className={INPUT}
      />
    </label>
  );

  const out: [string, string, boolean?][] = [
    ["Model calls/s at peak", fmt.format(calls)],
    ["Tokens/min against quota", `${fmt.format(tpm / 1e6)}M`],
    ["Quota units at 80%", `${units} × ${spec.example}-class`],
    ["Cost per task", `$${perTask.toFixed(4)}`, budget !== undefined && perTask > budget],
    ["Per month", `$${fmt.format(Math.round(monthly))}`],
  ];

  return (
    <div className="space-y-3 rounded-md border border-violet-500/20 bg-violet-500/[0.04] p-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Coins className="h-3.5 w-3.5 text-violet-300" />
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Tokens and cost</p>
        </div>
        {problem?.agentic && (
          <button onClick={loadProblem} className="flex items-center gap-1 text-[11px] text-violet-300 hover:text-violet-200">
            <Wand2 className="h-3 w-3" /> Use problem numbers
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {field("Peak tasks/s", peak, setPeak, 0.1)}
        {field("Tasks/day", perDay, setPerDay, 1000)}
        {field("Model calls per task", steps, setSteps, 0.5)}
        {field("Input tokens per call", input, setInput, 100)}
        {field("Cached input %", cachedPct, setCachedPct, 5)}
        {field("Output tokens per call", output, setOutput, 50)}
      </div>
      <label className="block space-y-0.5">
        <span className="text-[11px] text-zinc-400">Model tier</span>
        <select value={tier} onChange={(e) => setTier(e.target.value as ModelTier)} className={INPUT}>
          {MODEL_TIER_ORDER.map((t) => (
            <option key={t} value={t}>
              {MODEL_TIERS[t].label} ({MODEL_TIERS[t].example})
            </option>
          ))}
        </select>
      </label>
      <div className="space-y-1">
        {out.map(([k, v, bad]) => (
          <div key={k} className="flex items-center justify-between rounded-md bg-zinc-800 px-2.5 py-1.5">
            <span className="text-xs text-zinc-400">{k}</span>
            <span className={`font-mono text-xs ${bad ? "text-rose-400" : "text-zinc-200"}`}>{v}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-zinc-500">
        Cost per task = calls × (new input × input price + cached × cache price + output × output price).
        {budget !== undefined && ` This problem's budget is $${budget} a task.`} Cached input counts 10% toward the quota.
      </p>
    </div>
  );
}
