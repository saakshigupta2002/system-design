import { describe, it, expect } from "vitest";
import { AGENTIC } from "./index";
import { PROBLEMS } from "../problems";
import { allStrings, referenceProblems, writingProblems } from "@/lib/contentChecks";
import { getInterviewData } from "../interviewData";
import { getEditorial } from "../editorials";
import { LEARNING_PATH } from "../learningPath";
import { solutionToGraph } from "@/lib/solutionGraph";
import { runSimulation } from "@/engine/simulator";
import { runAgentTests } from "@/engine/agentTests";
import { scoreDesign } from "@/scoring/scorer";

/**
 * The gate every agentic problem must pass, like the build checks of the
 * study notes: its own reference design must hold up in the simulator, pass
 * every agent test that applies and reach Architect Level on its own rubric.
 */

describe("agentic problem set", () => {
  it("has unique ids and sources", () => {
    const ids = AGENTIC.map((a) => a.problem.id);
    const sources = AGENTIC.map((a) => a.spec.source);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(sources).size).toBe(sources.length);
    expect(ids.every((id) => id.startsWith("agentic-"))).toBe(true);
  });
});

const SPEC_BY_ID = new Map(AGENTIC.map((a) => [a.problem.id, a.spec]));

for (const problem of PROBLEMS.filter((p) => p.kind === "agentic")) {
  const spec = SPEC_BY_ID.get(problem.id);
  describe(`${spec?.source ?? "AI"} ${problem.title}`, () => {
    const peak = problem.requirements.readsPerSec + problem.requirements.writesPerSec;
    const workload = problem.agentic!.workload;
    const { nodes, edges } = solutionToGraph(problem.referenceSolution);

    it("is well formed and wired into the app", () => {
      expect(referenceProblems(problem.referenceSolution)).toEqual([]);
      expect(getInterviewData(problem.id)).toBeTruthy();
      expect(getEditorial(problem.id)).toBeTruthy();
      expect(LEARNING_PATH.some((t) => t.problemIds.includes(problem.id))).toBe(true);
      expect(problem.agentic!.failureScenarios.length).toBeGreaterThan(0);
      if (spec) {
        expect(spec.hard.length).toBeGreaterThan(0);
        expect(spec.followUps.length).toBeGreaterThan(0);
      }
    });

    it("follows the writing rules", () => {
      expect(writingProblems(allStrings(spec ?? problem.agentic))).toEqual([]);
    });

    it("its reference sustains the peak inside every model quota", () => {
      const sim = runSimulation(nodes, edges, peak, new Set(), problem.requirements.storageGB, workload);
      const over = sim.agent!.models.filter((m) => m.utilization > 1).map((m) => `${m.label} ${Math.round(m.utilization * 100)}%`);
      expect(over).toEqual([]);
      expect(sim.throughput).toBeGreaterThanOrEqual(peak * 0.99);
    });

    it("its reference passes every agent test that applies", () => {
      const results = runAgentTests({ nodes, edges, problem, rps: peak, workload, storageGB: problem.requirements.storageGB });
      const failing = results.filter((r) => r.status === "fail").map((r) => `${r.id}: ${r.detail}`);
      expect(failing).toEqual([]);
    });

    it("its reference reaches Architect Level", () => {
      const r = scoreDesign(nodes, edges, problem);
      const lost = r.categories.flatMap((c) => c.feedback.map((f) => `${c.category}: ${f}`));
      expect(r.rubric).toBe("agentic");
      expect({ total: r.total, lost: r.total >= 86 ? [] : lost }).toEqual({ total: expect.any(Number), lost: [] });
      expect(r.total).toBeGreaterThanOrEqual(86);
    });
  });
}
