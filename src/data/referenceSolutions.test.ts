import { describe, it, expect } from "vitest";
import { PROBLEMS } from "./problems";
import type { ReferenceSolution } from "@/types/problem";
import { referenceProblems } from "@/lib/contentChecks";

describe("reference solutions", () => {
  it("every built-in reference uses real components and valid edges", () => {
    const bad = PROBLEMS.flatMap((p) =>
      referenceProblems(p.referenceSolution).map((i) => `${p.id}: ${i}`)
    );
    expect(bad).toEqual([]);
  });

  it("the check catches a broken diagram", () => {
    const broken: ReferenceSolution = {
      nodes: [{ componentId: "nope", x: 0, y: 0 }, { componentId: "llm", x: 0, y: 0 }, { componentId: "llm", x: 1, y: 1 }],
      edges: [{ source: "llm", target: "ghost" }],
    };
    expect(referenceProblems(broken).length).toBe(3);
  });
});
