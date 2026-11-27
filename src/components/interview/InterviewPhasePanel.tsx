"use client";

import { useState } from "react";
import { useInterviewStore } from "@/store/interviewStore";
import { useAppStore } from "@/store/appStore";
import { getProblemById } from "@/data/problems";
import { getInterviewData } from "@/data/interviewData";
import type { ProblemInterviewData } from "@/data/interviewData";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AGENTIC_GUIDE, AgentEstimation } from "./AgenticGuide";
import {
  ClipboardList,
  Calculator,
  Boxes,
  FileCode2,
  Database,
  Search,
  ChevronRight,
  ChevronDown,
} from "lucide-react";

/** Panel content shown during every interview phase except High-Level Design,
 *  where the panel is hidden so the full canvas is available for building. */
export function InterviewPhasePanel() {
  const currentPhase = useInterviewStore((s) => s.currentPhase);
  const phases = useInterviewStore((s) => s.phases);
  const nextPhase = useInterviewStore((s) => s.nextPhase);
  const selectedProblemId = useAppStore((s) => s.selectedProblemId);
  const problem = getProblemById(selectedProblemId);
  const data = getInterviewData(selectedProblemId);

  const phase = phases[currentPhase];

  return (
    <div className="flex h-full w-full flex-1 flex-col md:w-[300px]">
      {/* Phase header */}
      <div className="border-b border-zinc-800 px-3 py-3">
        <div className="flex items-center gap-2">
          <PhaseIcon icon={phase.icon} />
          <div>
            <p className="text-xs font-semibold text-zinc-200">{phase.name}</p>
            <p className="text-[10px] text-zinc-500">{phase.description}</p>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {currentPhase === 0 && <RequirementsGuide problem={problem} data={data} />}
          {currentPhase === 1 && <EstimationGuide problem={problem} data={data} />}
          {currentPhase === 2 && <CoreEntitiesGuide problem={problem} data={data} />}
          {currentPhase === 3 && <APIDesignGuide problem={problem} data={data} />}
          {currentPhase === 4 && <DataModelGuide problem={problem} data={data} />}
          {currentPhase === 6 && <DeepDiveGuide problem={problem} data={data} />}
        </div>
      </ScrollArea>

      {/* Next phase button */}
      {currentPhase < phases.length - 1 && (
        <div className="border-t border-zinc-800 px-3 py-2">
          <button
            onClick={nextPhase}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700"
          >
            Next: {phases[currentPhase + 1].name}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function PhaseIcon({ icon }: { icon: string }) {
  const cls = "h-4 w-4 text-cyan-500";
  switch (icon) {
    case "ClipboardList":
      return <ClipboardList className={cls} />;
    case "Calculator":
      return <Calculator className={cls} />;
    case "Boxes":
      return <Boxes className={cls} />;
    case "FileCode2":
      return <FileCode2 className={cls} />;
    case "Database":
      return <Database className={cls} />;
    case "LayoutDashboard":
      return null; // High-Level Design phase hides this panel
    case "Search":
      return <Search className={cls} />;
    default:
      return null;
  }
}

// --- Phase-specific guide components ---

function GuideItem({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
        {title}
      </p>
      <div className="space-y-1">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-2 rounded-md bg-zinc-800 px-2.5 py-2">
            <span className="mt-0.5 text-[10px] text-zinc-600">{i + 1}.</span>
            <span className="text-xs leading-relaxed text-zinc-400">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface GuideProps {
  problem: ReturnType<typeof getProblemById>;
  data?: ProblemInterviewData;
}

const IMPORTANCE_DOT: Record<string, string> = {
  critical: "bg-rose-500",
  important: "bg-amber-500",
  "nice-to-have": "bg-zinc-500",
};

const METHOD_COLOR: Record<string, string> = {
  GET: "text-emerald-400",
  POST: "text-cyan-400",
  PUT: "text-amber-400",
  PATCH: "text-amber-400",
  DELETE: "text-rose-400",
};

const ENTITY_TYPE_COLOR: Record<string, string> = {
  sql: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  nosql: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  cache: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  search: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  vector: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  object: "border-zinc-500/30 bg-zinc-500/10 text-zinc-300",
};

/** Section header used by the data-backed reference blocks. */
function RefHeader({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-500/80">
      {children}
    </p>
  );
}

function RequirementsGuide({ problem, data }: GuideProps) {
  const functional = data?.requirements.filter((r) => r.category === "functional") ?? [];
  const nonFunctional = data?.requirements.filter((r) => r.category === "non-functional") ?? [];
  return (
    <>
      {problem && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Problem
          </p>
          <div className="rounded-md bg-zinc-800 px-2.5 py-2">
            <p className="text-xs font-medium text-zinc-200">{problem.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              {problem.description}
            </p>
          </div>
        </div>
      )}
      {data && (
        <div className="space-y-3 rounded-md border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
          <div className="space-y-1.5">
            <RefHeader>Functional — reference</RefHeader>
            {functional.map((r) => (
              <div key={r.id} className="flex items-start gap-2">
                <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${IMPORTANCE_DOT[r.importance]}`} title={r.importance} />
                <span className="text-xs leading-relaxed text-zinc-300">{r.text}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <RefHeader>Non-functional — reference</RefHeader>
            {nonFunctional.map((r) => (
              <div key={r.id} className="flex items-start gap-2">
                <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${IMPORTANCE_DOT[r.importance]}`} title={r.importance} />
                <span className="text-xs leading-relaxed text-zinc-300">{r.text}</span>
              </div>
            ))}
          </div>
          <p className="text-[10px] leading-relaxed text-zinc-600">
            Dot color = priority: <span className="text-rose-400">critical</span>,{" "}
            <span className="text-amber-400">important</span>,{" "}
            <span className="text-zinc-400">nice-to-have</span>. Try listing these yourself first.
          </p>
        </div>
      )}
      {problem?.kind === "agentic" ? (
        <>
          <GuideItem title="First 30 seconds: what makes it hard" items={AGENTIC_GUIDE.hard} />
          <GuideItem title="Functional: what it may do on its own" items={AGENTIC_GUIDE.functional} />
          <GuideItem title="Non-functional: how safe, fast and cheap" items={AGENTIC_GUIDE.nonFunctional} />
        </>
      ) : (
        <>
      <GuideItem
        title="Functional requirements — what it must DO"
        items={[
          "List the core actions: \"Users should be able to ...\"",
          "Keep it to the few features that define the system",
          "Read-heavy or write-heavy? What's the main flow?",
        ]}
      />
      <GuideItem
        title="Non-functional requirements — how WELL"
        items={[
          "Scale: how many users / requests per second?",
          "Latency: how fast must it respond?",
          "Availability vs consistency (CAP) — which matters more here?",
          "Durability, security, geographic distribution?",
        ]}
      />
        </>
      )}
      {problem && problem.constraints.length > 0 && (
        <GuideItem title="Key constraints" items={problem.constraints} />
      )}
    </>
  );
}

function CoreEntitiesGuide({ problem, data }: GuideProps) {
  return (
    <>
      {data && data.dataModel.length > 0 && (
        <div className="space-y-1.5 rounded-md border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
          <RefHeader>Reference entities</RefHeader>
          <div className="flex flex-wrap gap-1">
            {data.dataModel.map((e) => (
              <span key={e.name} className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                {e.name}
              </span>
            ))}
          </div>
        </div>
      )}
      {problem?.kind === "agentic" ? (
        <GuideItem title="List the core entities" items={AGENTIC_GUIDE.entities} />
      ) : (
      <GuideItem
        title="List the core entities"
        items={[
          "Name the main 'things' the system stores or moves",
          "e.g. URL shortener: User, ShortLink, Click",
          "e.g. chat app: User, Conversation, Message",
          "Just the nouns for now — fields and schema come later",
        ]}
      />
      )}
      <div className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-2">
        <p className="text-[10px] font-semibold text-zinc-500">WHY</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          Naming entities early gives your API and data model something concrete to
          operate on — interviewers expect this quick step before you design.
        </p>
      </div>
    </>
  );
}

function EstimationGuide({ problem, data }: GuideProps) {
  return (
    <>
      {problem?.kind === "agentic" && <AgentEstimation problem={problem} />}
      {problem && problem.kind !== "agentic" && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Given numbers
          </p>
          <div className="space-y-1">
            {[
              { label: "Users", value: problem.requirements.users },
              { label: "Reads/sec", value: new Intl.NumberFormat("en-US").format(problem.requirements.readsPerSec) },
              { label: "Writes/sec", value: new Intl.NumberFormat("en-US").format(problem.requirements.writesPerSec) },
              { label: "Storage", value: `${new Intl.NumberFormat("en-US").format(problem.requirements.storageGB)} GB` },
              { label: "Latency SLA", value: `< ${problem.requirements.latencyMs}ms` },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-md bg-zinc-800 px-2.5 py-1.5">
                <span className="text-xs text-zinc-400">{item.label}</span>
                <span className="font-mono text-xs text-zinc-300">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {data && (
        <div className="space-y-1.5 rounded-md border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
          <RefHeader>Estimation hints</RefHeader>
          {[
            { label: "DAU", value: data.estimationHints.dailyActiveUsers },
            { label: "Read/Write", value: data.estimationHints.readWriteRatio },
            { label: "Per item", value: data.estimationHints.storagePerItem },
            { label: "Peak", value: data.estimationHints.peakMultiplier },
          ].map((h) => (
            <div key={h.label}>
              <span className="text-[10px] font-semibold uppercase text-zinc-500">{h.label}: </span>
              <span className="text-[11px] leading-relaxed text-zinc-400">{h.value}</span>
            </div>
          ))}
        </div>
      )}
      {problem?.kind === "agentic" ? (
        <GuideItem title="Estimate" items={AGENTIC_GUIDE.estimate} />
      ) : (
      <GuideItem
        title="Estimate"
        items={[
          "Daily active users -> QPS (queries per second)",
          "Peak QPS (typically 2-5x average)",
          "Storage per record x total records over N years",
          "Bandwidth: QPS x average response size",
          "Cache size: hot data that fits in memory",
          "Number of servers: QPS / single-server capacity",
        ]}
      />
      )}
      <div className="rounded-md border border-cyan-500/30 bg-cyan-500/[0.06] px-2.5 py-2">
        <p className="text-[10px] font-semibold text-cyan-400">CHECK YOUR MATH</p>
        <p className="mt-0.5 text-xs text-zinc-300">
          Open the <span className="font-medium">Capacity</span> tab (right panel) to compute these
          and have them graded against this problem&apos;s numbers.
        </p>
      </div>
    </>
  );
}

function APIDesignGuide({ problem, data }: GuideProps) {
  return (
    <>
      {data && data.referenceAPIs.length > 0 && (
        <div className="space-y-1.5 rounded-md border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
          <RefHeader>Reference APIs — design yours first, then compare</RefHeader>
          {data.referenceAPIs.map((api, i) => (
            <div key={i} className="rounded bg-zinc-800/70 px-2 py-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className={`font-mono text-[10px] font-bold ${METHOD_COLOR[api.method] ?? "text-zinc-400"}`}>
                  {api.method}
                </span>
                <span className="font-mono text-[11px] text-zinc-200">{api.path}</span>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">{api.description}</p>
            </div>
          ))}
        </div>
      )}
      {problem?.kind === "agentic" ? (
        <GuideItem title="Define your APIs and tools" items={AGENTIC_GUIDE.api} />
      ) : (
      <GuideItem
        title="Define your APIs"
        items={[
          "List the core API endpoints (REST or RPC)",
          "Define request/response format for each",
          "Consider authentication and rate limiting",
          "Think about pagination for list endpoints",
          "Define error responses and status codes",
        ]}
      />
      )}
      <div className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-2">
        <p className="text-[10px] font-semibold text-zinc-500">TIP</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          Use text notes on the canvas to draft your API endpoints (&quot;Add Note&quot;).
        </p>
      </div>
      <div className="rounded-md border border-cyan-500/30 bg-cyan-500/[0.06] px-2.5 py-2">
        <p className="text-[10px] font-semibold text-cyan-400">NEXT: HIGH-LEVEL DESIGN</p>
        <p className="mt-0.5 text-xs text-zinc-300">
          Build the diagram <span className="font-medium">one API endpoint at a time</span> — for
          each endpoint, add just the components needed to serve it, then move to the next.
        </p>
      </div>
    </>
  );
}

function DataModelGuide({ problem, data }: GuideProps) {
  return (
    <>
      {data && data.dataModel.length > 0 && (
        <div className="space-y-2 rounded-md border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
          <RefHeader>Reference data model</RefHeader>
          {data.dataModel.map((entity) => (
            <div key={entity.name} className="rounded bg-zinc-800/70 px-2 py-1.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-medium text-zinc-200">{entity.name}</span>
                <span className={`rounded border px-1 py-0.5 text-[9px] font-medium uppercase ${ENTITY_TYPE_COLOR[entity.type] ?? "border-zinc-600 text-zinc-400"}`}>
                  {entity.type}
                </span>
                {entity.partitionKey && (
                  <span className="ml-auto font-mono text-[9px] text-zinc-500" title="Partition / shard key">
                    PK: {entity.partitionKey}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                {entity.fields.map((f) => (
                  <span key={f.name} className="font-mono text-[10px] text-zinc-500" title={f.note}>
                    {f.name}:<span className="text-zinc-600">{f.type}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {problem?.kind === "agentic" ? (
        <GuideItem title="Design your data model" items={AGENTIC_GUIDE.data} />
      ) : (
      <GuideItem
        title="Design your data model"
        items={[
          "Identify the core entities (User, Post, URL, etc.)",
          "Define the key fields for each entity",
          "Determine relationships between entities",
          "Choose SQL vs NoSQL based on access patterns",
          "Think about indexing strategy",
        ]}
      />
      )}
      <div className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-2">
        <p className="text-[10px] font-semibold text-zinc-500">TIP</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          Use text notes on the canvas to sketch your schema.
          Focus on the access patterns, not just the structure.
        </p>
      </div>
    </>
  );
}

function FollowUpItem({ question, hint, answer }: { question: string; hint: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-md bg-zinc-800 px-2.5 py-2">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-start gap-1.5 text-left">
        {open ? (
          <ChevronDown className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" />
        ) : (
          <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" />
        )}
        <span className="text-xs font-medium text-zinc-300">{question}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-1.5 pl-4.5">
          <p className="text-[11px] italic leading-relaxed text-zinc-500">Hint: {hint}</p>
          <p className="text-xs leading-relaxed text-zinc-400">{answer}</p>
        </div>
      )}
    </div>
  );
}

function DeepDiveGuide({ problem, data }: GuideProps) {
  return (
    <>
      {data && data.followUpQuestions.length > 0 && (
        <div className="space-y-1.5">
          <RefHeader>Likely follow-up questions</RefHeader>
          {data.followUpQuestions.map((q) => (
            <FollowUpItem key={q.id} question={q.question} hint={q.hint} answer={q.answer} />
          ))}
        </div>
      )}
      {problem?.kind === "agentic" ? (
        <GuideItem title="Topics to explore (the agent test families)" items={AGENTIC_GUIDE.deepDive} />
      ) : (
      <GuideItem
        title="Topics to explore"
        items={[
          "Single points of failure — what happens if X goes down?",
          "Scaling bottlenecks — what breaks at 10x traffic?",
          "Data consistency — how do you handle conflicts?",
          "Cache invalidation strategy",
          "Monitoring and alerting — what metrics matter?",
          "Security considerations (auth, encryption, rate limiting)",
        ]}
      />
      )}
      {problem && problem.hints.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Hints for {problem.title}
          </p>
          {problem.hints.map((hint, i) => (
            <div key={i} className="rounded-md bg-zinc-800 px-2.5 py-2">
              <p className="text-xs font-medium text-zinc-300">{hint.title}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{hint.content}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
