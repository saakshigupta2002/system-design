/**
 * One spec per agentic problem builds everything the app needs from it: the
 * Problem (canvas, simulator, tests, rubric), the interview answer key
 * (requirements, APIs and tools, data model, follow-ups) and the editorial
 * (what makes it hard, clarify, capacity, decisions, failures, at 10×).
 *
 * The content comes from the agentic system design notes: the 20 AI
 * questions (Q1 to Q20) and the 26 agentic problems (P1 to P26).
 */

import type { AgenticProfile, FailureScenario, Problem, ReferenceSolution } from "@/types/problem";
import type { DataModelEntity, FollowUpQuestion, ProblemInterviewData, ReferenceAPI } from "@/data/interviewData";
import type { Editorial, EditorialSection } from "@/data/editorials";

export interface AgenticSpec {
  /** App id, e.g. "agentic-p05-refund-agent". */
  id: string;
  /** Where it comes from in the notes: "Q1" to "Q20" or "P1" to "P26". */
  source: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  /** The question as an interviewer asks it. */
  question: string;
  /** Who uses it and how much, shown as "Users". */
  users: string;
  /** Peak tasks (questions, messages, runs) per second. */
  peakTasksPerSec: number;
  /** Data the design must hold, GB. */
  storageGB: number;
  profile: Omit<AgenticProfile, "source" | "patterns" | "failureScenarios">;
  patterns: string[];
  tags: string[];
  /** What makes it hard: [title, explanation]. */
  hard: [string, string][];
  /** Clarifying questions with the answer to assume: [ask, assume]. */
  clarify: [string, string][];
  functional: string[];
  nonFunctional: string[];
  /** Progressive hints: [title, content]. The last ones may start "Advanced:". */
  hints: [string, string][];
  reference: ReferenceSolution;
  /** Why each box is there, keyed by node id (or componentId). */
  componentNotes: Record<string, string>;
  /** Capacity estimate rows: [estimate, how, result]. */
  capacity: [string, string, string][];
  /** Key decisions: [decision, options considered, choice, why]. */
  decisions: [string, string, string, string][];
  failures: FailureScenario[];
  /** At 10×: [when, what breaks first, the fix]. */
  scale: [string, string, string][];
  followUps: Omit<FollowUpQuestion, "id">[];
  apis: ReferenceAPI[];
  dataModel: DataModelEntity[];
  /** Estimation hints shown in interview mode. */
  estimation: ProblemInterviewData["estimationHints"];
}

export interface AgenticEntry {
  spec: AgenticSpec;
  problem: Problem;
  interview: ProblemInterviewData;
  editorial: Editorial;
}

function editorialFor(s: AgenticSpec): Editorial {
  const sections: EditorialSection[] = [
    { heading: "What makes it hard", bullets: s.hard.map(([t, x]) => `${t}: ${x}`) },
    { heading: "Clarify first", table: { headers: ["Ask", "Assume"], rows: s.clarify.map(([a, b]) => [a, b]) } },
    {
      heading: "Requirements",
      bullets: [...s.functional.map((f) => `Functional: ${f}`), ...s.nonFunctional.map((n) => `Non-functional: ${n}`)],
    },
    {
      heading: "Capacity and cost",
      table: { headers: ["Estimate", "How", "Result"], rows: s.capacity.map((r) => [...r]) },
      callouts: [
        {
          kind: "tip",
          text: "Say the cost formula out loud: calls × tokens per call × price. Run the reference in the Simulate tab to see the same numbers.",
        },
      ],
    },
    {
      heading: "Key decisions",
      table: { headers: ["Decision", "Options", "Choice", "Why"], rows: s.decisions.map((r) => [...r]) },
    },
    {
      heading: "Failure scenarios",
      table: { headers: ["What goes wrong", "What catches it"], rows: s.failures.map((f) => [f.failure, f.caughtBy]) },
      callouts: [{ kind: "note", text: "The Agent tests tab plays out these failures on your own design." }],
    },
    { heading: "At 10×", table: { headers: ["When", "What breaks first", "The fix"], rows: s.scale.map((r) => [...r]) } },
  ];
  return {
    summary: `${s.question} ${s.hard.map(([t]) => t).join(". ")}.`,
    componentNotes: s.componentNotes,
    sections,
  };
}

export function defineAgentic(s: AgenticSpec): AgenticEntry {
  const problem: Problem = {
    id: s.id,
    title: s.title,
    difficulty: s.difficulty,
    description: s.question,
    requirements: {
      readsPerSec: s.peakTasksPerSec,
      writesPerSec: 0,
      storageGB: s.storageGB,
      latencyMs: s.profile.taskSlaMs,
      users: s.users,
    },
    constraints: [...s.hard.map(([t, x]) => `${t}: ${x}`), ...s.clarify.map(([a, b]) => `${a} ${b}`)],
    hints: s.hints.map(([title, content]) => ({ title, content })),
    referenceSolution: s.reference,
    tags: ["Agentic", s.source, ...s.tags],
    kind: "agentic",
    agentic: { ...s.profile, source: s.source, patterns: s.patterns, failureScenarios: s.failures },
  };
  const interview: ProblemInterviewData = {
    problemId: s.id,
    requirements: [
      ...s.functional.map((text, i) => ({
        id: `f${i + 1}`,
        text,
        category: "functional" as const,
        importance: (i < 3 ? "critical" : "important") as "critical" | "important",
      })),
      ...s.nonFunctional.map((text, i) => ({
        id: `n${i + 1}`,
        text,
        category: "non-functional" as const,
        importance: (i < 3 ? "critical" : "important") as "critical" | "important",
      })),
    ],
    followUpQuestions: s.followUps.map((f, i) => ({ ...f, id: `q${i + 1}` })),
    referenceAPIs: s.apis,
    dataModel: s.dataModel,
    estimationHints: s.estimation,
  };
  return { spec: s, problem, interview, editorial: editorialFor(s) };
}
