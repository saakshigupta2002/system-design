import { describe, it, expect } from "vitest";
import { PROBLEMS } from "./problems";
import { SYSTEM_COMPONENTS } from "./components";
import type { ReferenceSolution } from "@/types/problem";

const KNOWN = new Set(SYSTEM_COMPONENTS.map((c) => c.id));

/** Problems with a reference diagram: unknown components, duplicate keys and
 *  edges that point nowhere. Empty when the diagram is well formed. */
export function referenceProblems(sol: ReferenceSolution): string[] {
  const issues: string[] = [];
  const keys = new Set<string>();
  for (const n of sol.nodes) {
    if (!KNOWN.has(n.componentId)) issues.push(`unknown component ${n.componentId}`);
    const key = n.id ?? n.componentId;
    if (keys.has(key)) issues.push(`duplicate node ${key} (give it an id)`);
    keys.add(key);
  }
  for (const e of sol.edges) {
    if (!keys.has(e.source)) issues.push(`edge from missing node ${e.source}`);
    if (!keys.has(e.target)) issues.push(`edge to missing node ${e.target}`);
    if (e.source === e.target) issues.push(`self loop on ${e.source}`);
  }
  return issues;
}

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
