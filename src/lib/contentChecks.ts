import { SYSTEM_COMPONENTS } from "@/data/components";
import type { ReferenceSolution } from "@/types/problem";

/** Content checks shared by the data gates (tests). */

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

