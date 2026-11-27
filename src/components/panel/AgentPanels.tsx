"use client";

/**
 * Agentic panels: per-node AI settings (Inspect), the agentic problem brief,
 * the workload editor and agent metrics (Simulate) and the Agent tests tab.
 */

import { useMemo, useState } from "react";
import type { Node } from "@xyflow/react";
import { Play, ShieldCheck, ShieldAlert, ShieldX, MinusCircle, Crosshair, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useCanvasStore, type ComponentNodeData } from "@/store/canvasStore";
import { useAppStore } from "@/store/appStore";
import { useSimulationStore } from "@/store/simulationStore";
import { getProblemById } from "@/data/problems";
import { MODEL_TIERS, MODEL_TIER_ORDER, AI_PRICES_CHECKED } from "@/data/aiPricing";
import { STORAGE_ROLES, TOOL_ROLES, roleOf } from "@/data/roles";
import { cacheHitRateOf, isolationOf, maxStepsOf, modelTierOf, toolAccessOf } from "@/lib/aiConfig";
import { agentWorkloadFor } from "@/lib/agentWorkload";
import { runAgentTests, FAMILY_LABEL, summarizeTests, type AgentTestResult, type AgentTestFamily } from "@/engine/agentTests";
import type { AgenticProfile, Problem } from "@/types/problem";
import type { AgentWorkload } from "@/types/simulation";
import type { Isolation, ModelTier, ToolAccess } from "@/types/component";
import { AGENTIC_GUIDE } from "@/components/interview/AgenticGuide";

const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const usd = (v: number) =>
  v === Infinity
    ? "no limit"
    : v > 0 && v < 0.0001
      ? `$${v.toPrecision(2)}`
      : v < 0.01
        ? `$${v.toFixed(4)}`
        : v < 100
          ? `$${v.toFixed(3)}`
          : `$${fmt.format(Math.round(v))}`;
const time = (ms: number) => (ms >= 60_000 ? `${(ms / 60_000).toFixed(1)} min` : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

const INPUT = "mt-1 w-full rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 font-mono text-xs text-zinc-200 outline-none focus:border-cyan-500";
const LABEL = "text-xs text-zinc-400";
const HEAD = "text-xs font-semibold uppercase tracking-wider text-zinc-500";

const AUTONOMY_MEANING: Record<AgenticProfile["autonomy"], string> = {
  L0: "suggests only",
  L1: "acts after approval",
  L2: "acts, reports, can be undone",
  L3: "acts alone inside limits",
};

const STAGE_LABEL: Record<AgenticProfile["stage"], string> = {
  "read-only": "1 · Agents that only read",
  acting: "2 · Change the outside world",
  production: "3 · Production access",
  people: "4 · People at stake",
  "real-time": "5 · Real time and physical",
  "building-block": "6 · Building blocks",
  capstone: "7 · Capstone",
};

// ─────────────────────────── Inspect: node settings ───────────────────────────

export function AiNodeSettings({ nodeId, data }: { nodeId: string; data: ComponentNodeData }) {
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const role = roleOf(data.componentId);
  const isModel = role === "llm" || role === "model-server";
  const access = toolAccessOf(data);
  const isTool = access !== undefined || TOOL_ROLES.has(role);
  const holdsTenantData = STORAGE_ROLES.has(role) || role === "semantic-cache";
  const isRuntime = role === "agent-orchestrator";
  const isSemanticCache = role === "semantic-cache";
  if (!isModel && !isTool && !holdsTenantData && !isRuntime) return null;

  const tier = modelTierOf(data);
  const spec = MODEL_TIERS[tier];
  const steps = maxStepsOf(data);
  const hit = cacheHitRateOf(data, 0.3);

  return (
    <div className="space-y-3 rounded-md border border-violet-500/20 bg-violet-500/[0.04] p-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">AI settings</p>

      {isModel && (
        <div>
          <label className={LABEL}>Model tier</label>
          <select
            className={INPUT}
            value={tier}
            onChange={(e) => updateNodeData(nodeId, { modelTier: e.target.value as ModelTier })}
            aria-label="Model tier"
          >
            {MODEL_TIER_ORDER.map((t) => (
              <option key={t} value={t}>
                {MODEL_TIERS[t].label} ({MODEL_TIERS[t].example})
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            {spec.hourlyUsd
              ? `$${spec.hourlyUsd}/h per GPU server, about ${Math.round(spec.rpmQuota / 60)} calls/s each.`
              : `$${spec.inPerM} in · $${spec.cacheReadPerM} cached · $${spec.outPerM} out per M tokens. First token ~${spec.ttftMs} ms, ${spec.outTokensPerSec} tokens/s.`}{" "}
            Replicas are quota units: capacity comes from {fmt.format(spec.tpmQuota)} tokens/min and{" "}
            {fmt.format(spec.rpmQuota)} requests/min each. Prices checked {AI_PRICES_CHECKED}.
          </p>
        </div>
      )}

      {isModel && (
        <div>
          <label className={LABEL}>First token (ms)</label>
          <input
            type="number"
            min={50}
            step={10}
            placeholder={`${spec.ttftMs} (typical)`}
            value={data.ttftMs ?? ""}
            onChange={(e) => {
              const v = Math.round(Number(e.target.value));
              updateNodeData(nodeId, { ttftMs: e.target.value === "" || !v ? undefined : Math.max(50, v) });
            }}
            className={INPUT}
            aria-label="First token milliseconds"
          />
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Leave empty for the tier&apos;s typical value. Set it only when you have measured it (short cached prompt, thinking off).
          </p>
        </div>
      )}

      {isTool && (
        <div>
          <label className={LABEL}>What this tool can do</label>
          <select
            className={INPUT}
            value={access ?? "read"}
            onChange={(e) => updateNodeData(nodeId, { toolAccess: e.target.value as ToolAccess })}
            aria-label="Tool access"
          >
            <option value="read">Read only</option>
            <option value="write">Write (can be undone)</option>
            <option value="irreversible">Irreversible (money, sending, deleting)</option>
          </select>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Write and irreversible tools need a tool gateway and policy engine; irreversible ones also need an action
            ledger and, below L3, an approval.
          </p>
        </div>
      )}

      {holdsTenantData && (
        <div>
          <label className={LABEL}>Tenant isolation</label>
          <select
            className={INPUT}
            value={isolationOf(data)}
            onChange={(e) => updateNodeData(nodeId, { isolation: e.target.value as Isolation })}
            aria-label="Tenant isolation"
          >
            <option value="shared">Shared by all tenants</option>
            <option value="namespace">Namespace per tenant</option>
            <option value="cell">Cell per tenant group</option>
          </select>
        </div>
      )}

      {isRuntime && (
        <div>
          <label className={LABEL}>Max steps (step cap)</label>
          <input
            type="number"
            min={1}
            max={500}
            placeholder="No cap"
            value={steps ?? ""}
            onChange={(e) => {
              const v = Math.round(Number(e.target.value));
              updateNodeData(nodeId, { maxSteps: e.target.value === "" || !v ? undefined : Math.max(1, v) });
            }}
            className={INPUT}
            aria-label="Max steps"
          />
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            {steps ? `The run stops at step ${steps} and hands over to a person.` : "No cap: a stuck agent keeps calling the model and the bill has no limit."}
          </p>
        </div>
      )}

      {isSemanticCache && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className={LABEL}>Hit rate</label>
            <span className="font-mono text-xs text-cyan-500">{Math.round(hit * 100)}%</span>
          </div>
          <Slider
            aria-label="Semantic cache hit rate"
            value={[Math.round(hit * 100)]}
            onValueChange={(v) => updateNodeData(nodeId, { cacheHitRate: (Array.isArray(v) ? v[0] : v) / 100 })}
            min={0}
            max={90}
            step={1}
          />
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── Inspect: problem brief ───────────────────────────

export function AgentBrief({ problem }: { problem: Problem }) {
  const a = problem.agentic;
  if (!a) return null;
  const load = problem.requirements.readsPerSec + problem.requirements.writesPerSec;
  const rows: [string, string][] = [
    ["Stage", STAGE_LABEL[a.stage]],
    ["Autonomy", `${a.autonomy} · ${AUTONOMY_MEANING[a.autonomy]}`],
    ["Tenancy", a.multiTenant ? "Many tenants" : "One organisation"],
    ["Data", a.dataClass],
    ["One run lasts", a.runLength],
    ["Peak tasks/s", fmt.format(load)],
    ["Tasks/day", fmt.format(a.workload.tasksPerDay)],
    ["Budget per task", usd(a.budgetPerTaskUsd)],
    ["First output", `< ${time(a.firstOutputSlaMs)}`],
    ["Finished task", `< ${time(a.taskSlaMs)}`],
  ];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {a.source && <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">{a.source}</span>}
        {a.patterns.map((p) => (
          <span key={p} className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
            {p}
          </span>
        ))}
      </div>
      <div className="space-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2 rounded-md bg-zinc-800 px-2.5 py-1.5">
            <span className="text-xs text-zinc-400">{label}</span>
            <span className="text-right font-mono text-xs text-zinc-300">{value}</span>
          </div>
        ))}
      </div>
      <details className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-2">
        <summary className="cursor-pointer text-[11px] font-semibold text-zinc-300">What a complete HLD shows (11 checks)</summary>
        <ol className="mt-2 space-y-1">
          {AGENTIC_GUIDE.hldChecklist.map((item, i) => (
            <li key={item} className="flex gap-2 text-[11px] leading-relaxed text-zinc-400">
              <span className="text-zinc-600">{i + 1}.</span>
              {item}
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

// ─────────────────────────── Simulate: workload + metrics ───────────────────────────

function useCurrentWorkload(): { workload: AgentWorkload | undefined; problem: Problem | undefined } {
  const problemId = useAppStore((s) => s.selectedProblemId);
  const nodes = useCanvasStore((s) => s.nodes);
  const override = useSimulationStore((s) => s.agentOverride);
  const problem = getProblemById(problemId);
  const componentNodes = nodes.filter((n) => n.type !== "text") as Node<ComponentNodeData>[];
  return { workload: agentWorkloadFor(problem, componentNodes, override), problem };
}

export function AgentWorkloadEditor() {
  const { workload } = useCurrentWorkload();
  const setOverride = useSimulationStore((s) => s.setAgentOverride);
  const hasOverride = useSimulationStore((s) => Object.keys(s.agentOverride).length > 0);
  if (!workload) return null;
  const field = (key: keyof AgentWorkload, label: string, scale = 1, step = 1) => (
    <div key={key}>
      <label className="text-[11px] text-zinc-400">{label}</label>
      <input
        type="number"
        min={0}
        step={step}
        value={Math.round((workload[key] as number) * scale * 100) / 100}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v) && v >= 0) setOverride({ [key]: v / scale });
        }}
        className={INPUT}
        aria-label={label}
      />
    </div>
  );
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className={HEAD}>One task</p>
        {hasOverride && (
          <button onClick={() => setOverride(null)} className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-300">
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {field("stepsPerTask", "Model calls (steps)")}
        {field("toolCallsPerStep", "Tool calls per step", 1, 0.5)}
        {field("inputTokens", "Input tokens per call", 1, 100)}
        {field("cachedShare", "Cached input %", 100, 5)}
        {field("outputTokens", "Output tokens per call", 1, 50)}
        {field("tasksPerDay", "Tasks per day", 1, 1000)}
      </div>
      <label className="flex items-center gap-2 text-[11px] text-zinc-400">
        <input type="checkbox" checked={workload.streaming} onChange={(e) => setOverride({ streaming: e.target.checked })} />
        Stream tokens to the user
      </label>
    </div>
  );
}

function Metric({ label, value, hint, bad }: { label: string; value: string; hint?: string; bad?: boolean }) {
  return (
    <div className="rounded-md bg-zinc-800 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</p>
      <p className={`font-mono text-sm font-semibold tabular-nums ${bad ? "text-rose-400" : "text-zinc-100"}`}>{value}</p>
      {hint && <p className="text-[10px] text-zinc-500">{hint}</p>}
    </div>
  );
}

export function AgentMetricsCard() {
  const result = useSimulationStore((s) => s.result);
  const { problem } = useCurrentWorkload();
  const a = result?.agent;
  if (!a) return null;
  const profile = problem?.agentic;
  const overBudget = profile ? a.costPerTask > profile.budgetPerTaskUsd : false;
  return (
    <div className="space-y-3">
      <p className={HEAD}>Agent metrics</p>
      <div className="grid grid-cols-2 gap-2">
        <Metric label="Cost per task" value={usd(a.costPerTask)} hint={profile ? `budget ${usd(profile.budgetPerTaskUsd)}` : undefined} bad={overBudget} />
        <Metric label="Per month" value={usd(a.monthlyCost)} hint={`${fmt.format(a.workload.tasksPerDay)} tasks/day`} />
        <Metric
          label="First output"
          value={time(a.firstOutputMs)}
          hint={profile ? `target ${time(profile.firstOutputSlaMs)}` : a.workload.streaming ? "streaming" : "not streaming"}
          bad={profile ? a.firstOutputMs > profile.firstOutputSlaMs : false}
        />
        <Metric
          label="Task time"
          value={time(a.taskTimeMs)}
          hint={profile ? `target ${time(profile.taskSlaMs)}` : `${a.workload.stepsPerTask} steps`}
          bad={profile ? a.taskTimeMs > profile.taskSlaMs : false}
        />
        <Metric label="Model calls/s" value={fmt.format(a.llmCallsPerSec)} hint={`at ${fmt.format(a.tasksPerSec)} tasks/s`} />
        <Metric
          label="Runaway cost"
          value={a.hasLoop ? usd(a.costAtCapPerTask) : "n/a"}
          hint={a.hasLoop ? (a.stepCap ? `capped at ${a.stepCap} steps` : "no step cap") : "no agent loop"}
          bad={a.costAtCapPerTask === Infinity}
        />
      </div>
      <p className="text-[11px] text-zinc-500">
        Per task: models {usd(a.costBreakdown.models)} · tools {usd(a.costBreakdown.tools)} · guardrails {usd(a.costBreakdown.guardrails)}
        {a.costBreakdown.gpus > 0 ? ` · GPUs ${usd(a.costBreakdown.gpus)}` : ""}. Prompt caching saves {usd(a.promptCacheSavingsPerTask)} a task.
      </p>
      {a.models.length > 0 && (
        <div className="space-y-1.5">
          {a.models.map((m) => (
            <div key={m.nodeId} className="rounded-md bg-zinc-800 px-2.5 py-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">
                  {m.label} <span className="text-zinc-500">· {MODEL_TIERS[m.tier as ModelTier]?.example ?? m.tier}</span>
                </span>
                <span className="font-mono text-zinc-400">{fmt.format(m.callsPerSec)}/s</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-700">
                  <div
                    className={`h-full rounded-full ${m.utilization > 1 ? "bg-rose-500" : m.utilization > 0.8 ? "bg-amber-500" : "bg-emerald-500"}`}
                    style={{ width: `${Math.min(100, m.utilization * 100)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-zinc-500">{Math.round(m.utilization * 100)}% of quota</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── Agent tests tab ───────────────────────────

const STATUS_STYLE: Record<AgentTestResult["status"], { icon: typeof ShieldCheck; cls: string; label: string }> = {
  pass: { icon: ShieldCheck, cls: "text-emerald-400", label: "Pass" },
  warn: { icon: ShieldAlert, cls: "text-amber-400", label: "Warn" },
  fail: { icon: ShieldX, cls: "text-rose-400", label: "Fail" },
  na: { icon: MinusCircle, cls: "text-zinc-600", label: "N/A" },
};

const FAMILY_ORDER: AgentTestFamily[] = ["security", "identity", "reliability", "oversight", "inference", "quality"];

export function AgentTestsTab() {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const highlight = useSimulationStore((s) => s.highlightNodeIds);
  const setHighlight = useSimulationStore((s) => s.setHighlight);
  const config = useSimulationStore((s) => s.config);
  const { workload, problem } = useCurrentWorkload();
  const [runAt, setRunAt] = useState(0);
  const [showNa, setShowNa] = useState(false);

  const results = useMemo(() => {
    void runAt;
    if (!workload) return [];
    const componentNodes = nodes.filter((n) => n.type !== "text") as Node<ComponentNodeData>[];
    const rps = problem ? problem.requirements.readsPerSec + problem.requirements.writesPerSec : config.requestsPerSec;
    return runAgentTests({
      nodes: componentNodes,
      edges,
      problem,
      rps: Math.max(rps, 0.01),
      workload,
      storageGB: problem?.requirements.storageGB ?? 0,
    });
  }, [nodes, edges, workload, problem, config.requestsPerSec, runAt]);

  if (!workload) {
    return (
      <p className="py-6 text-center text-xs text-zinc-500">
        Agent tests run on AI designs. Pick an agentic problem, or add an LLM or agent runtime to the canvas.
      </p>
    );
  }
  if (results.length === 0) {
    return <p className="py-6 text-center text-xs text-zinc-500">Add a model (LLM) to the design to run the agent tests.</p>;
  }

  const sum = summarizeTests(results);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className={HEAD}>Agent tests</p>
        <div className="flex gap-1.5">
          {highlight.length > 0 && (
            <Button size="sm" variant="outline" className="h-7 border-zinc-700 px-2 text-[11px] text-zinc-300" onClick={() => setHighlight([])}>
              Clear highlight
            </Button>
          )}
          <Button size="sm" className="h-7 gap-1 bg-cyan-600 px-2 text-[11px] text-white hover:bg-cyan-500" onClick={() => setRunAt(Date.now())}>
            <Play className="h-3 w-3" /> Re-run
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-md bg-emerald-500/10 py-1.5"><p className="font-mono text-base font-semibold text-emerald-400">{sum.pass}</p><p className="text-[10px] text-zinc-500">pass</p></div>
        <div className="rounded-md bg-amber-500/10 py-1.5"><p className="font-mono text-base font-semibold text-amber-400">{sum.warn}</p><p className="text-[10px] text-zinc-500">warn</p></div>
        <div className="rounded-md bg-rose-500/10 py-1.5"><p className="font-mono text-base font-semibold text-rose-400">{sum.fail}</p><p className="text-[10px] text-zinc-500">fail</p></div>
      </div>
      <p className="text-[11px] leading-relaxed text-zinc-500">
        Each test plays out one attack or failure on your design. Click a failing test to light up the path that let it happen.
      </p>
      {FAMILY_ORDER.map((family) => {
        const items = results.filter((r) => r.family === family && (showNa || r.status !== "na"));
        if (items.length === 0) return null;
        return (
          <div key={family} className="space-y-1.5">
            <p className="text-[11px] font-semibold text-zinc-400">{FAMILY_LABEL[family]}</p>
            {items.map((r) => {
              const st = STATUS_STYLE[r.status];
              const Icon = st.icon;
              const clickable = !!r.path?.length;
              return (
                <button
                  key={r.id}
                  onClick={() => clickable && setHighlight(r.path!)}
                  className={`w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-left ${clickable ? "hover:border-zinc-600" : "cursor-default"}`}
                >
                  <div className="flex items-start gap-2">
                    <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${st.cls}`} />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-200">{r.title}</span>
                        {clickable && <Crosshair className="h-3 w-3 shrink-0 text-zinc-500" />}
                      </div>
                      <p className="text-[11px] italic text-zinc-500">{r.simulates}</p>
                      <p className="text-[11px] leading-relaxed text-zinc-300">{r.detail}</p>
                      {r.fix && r.status !== "pass" && <p className="text-[11px] leading-relaxed text-cyan-300/90">Fix: {r.fix}</p>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        );
      })}
      <button onClick={() => setShowNa((v) => !v)} className="text-[11px] text-zinc-500 hover:text-zinc-300">
        {showNa ? "Hide" : "Show"} tests that do not apply ({results.filter((r) => r.status === "na").length})
      </button>
    </div>
  );
}
