import { describe, it, expect } from "vitest";
import { AGENTIC_CONCEPTS } from "./agenticConcepts";
import { SYSTEM_COMPONENTS } from "./components";
import { MODEL_TIERS, PER_CALL_COST } from "./aiPricing";
import { allStrings, referenceProblems, writingProblems } from "@/lib/contentChecks";
import { AGENTIC_FLAWS, AGENTIC_PRACTICE_TOPICS, AGENTIC_TRADEOFF_CARDS } from "./agentic/practice";
import { TRADEOFF_CARDS } from "./tradeoffCards";

describe("agentic writing rules", () => {
  it("concept cards, agentic components and the price sheet follow them", () => {
    const agenticComponents = SYSTEM_COMPONENTS.filter(
      (c) => c.category === "agent" || ["reranker", "document-parser", "speech-models", "on-device-model"].includes(c.id)
    );
    const texts = [
      ...allStrings(AGENTIC_CONCEPTS),
      ...allStrings(agenticComponents),
      ...allStrings(MODEL_TIERS),
      ...allStrings(PER_CALL_COST),
      ...allStrings(AGENTIC_TRADEOFF_CARDS),
      ...allStrings(AGENTIC_PRACTICE_TOPICS),
      ...allStrings(AGENTIC_FLAWS),
    ];
    expect(writingProblems(texts)).toEqual([]);
  });

  it("the checker catches a dash and a comma before and", () => {
    expect(writingProblems(["fast — cheap", "red, green, and blue"]).length).toBe(2);
  });
});

describe("agentic practice content", () => {
  it("trade-off card ids are unique", () => {
    const ids = TRADEOFF_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every spot-the-flaw diagram uses real components and valid edges", () => {
    const bad = AGENTIC_FLAWS.flatMap((f) => referenceProblems({ nodes: f.nodes, edges: f.edges }).map((i) => `${f.id}: ${i}`));
    expect(bad).toEqual([]);
  });

  it("every practice question has its answer among the options", () => {
    const bad = [...AGENTIC_PRACTICE_TOPICS.flatMap((t) => t.questions), ...AGENTIC_FLAWS].filter(
      (q) => q.correctIndex < 0 || q.correctIndex >= q.options.length
    );
    expect(bad).toEqual([]);
  });
});
