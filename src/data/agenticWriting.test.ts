import { describe, it, expect } from "vitest";
import { AGENTIC_CONCEPTS } from "./agenticConcepts";
import { SYSTEM_COMPONENTS } from "./components";
import { MODEL_TIERS, PER_CALL_COST } from "./aiPricing";

/** House writing rules for the agentic content: no em or en dash, and no
 *  comma before "and". Classic content is older and left as it is. */
export function writingProblems(texts: Iterable<string>): string[] {
  const bad: string[] = [];
  for (const t of texts) {
    if (/[–—]/.test(t)) bad.push(`dash: ${t.slice(0, 80)}`);
    if (/,\s+and\b/.test(t)) bad.push(`comma before "and": ${t.slice(0, 80)}`);
  }
  return bad;
}

/** Every string inside a value, depth first. */
export function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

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
    ];
    expect(writingProblems(texts)).toEqual([]);
  });

  it("the checker catches a dash and a comma before and", () => {
    expect(writingProblems(["fast — cheap", "red, green, and blue"]).length).toBe(2);
  });
});
