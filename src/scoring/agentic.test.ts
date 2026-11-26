import { describe, it, expect } from "vitest";
import { scoreDesign } from "./scorer";
import { goodDesign, problemWith } from "@/test-agent-fixtures";
import { makeNode, makeEdge } from "@/test-helpers";

describe("agentic rubric", () => {
  it("grades an agentic problem on the five agentic categories", () => {
    const { nodes, edges } = goodDesign();
    const r = scoreDesign(nodes, edges, problemWith());
    expect(r.rubric).toBe("agentic");
    expect(r.categories.map((c) => c.category)).toEqual([
      "Inference & Scale",
      "Reliability",
      "Cost & Latency",
      "Security & Safety",
      "Evals & Operations",
      "Problem Fit",
    ]);
  });

  it("a design built the way the notes teach reaches Architect Level", () => {
    const { nodes, edges } = goodDesign();
    const replicated = nodes.map((n) =>
      ["ledger", "vec", "sess", "approve", "wf", "secrets", "registry", "trace", "audit", "rt"].includes(n.id)
        ? { ...n, data: { ...n.data, replicas: 2 } }
        : n
    );
    const withFeedback = [...replicated, makeNode("fb", "feedback-labels", { replicas: 2 }), makeNode("usage", "usage-ledger", { replicas: 2 })];
    const r = scoreDesign(withFeedback, [...edges, makeEdge("app", "fb")], problemWith());
    const lost = r.categories.flatMap((c) => c.feedback);
    expect(lost).toEqual([]);
    expect(r.total).toBeGreaterThanOrEqual(86);
  });

  it("removing the guardrail and the tool gateway costs security points", () => {
    const { nodes, edges } = goodDesign();
    const good = scoreDesign(nodes, edges, problemWith());
    const keep = (id: string) => !["guard", "tg"].includes(id);
    const broken = scoreDesign(
      nodes.filter((n) => keep(n.id)),
      [...edges.filter((e) => keep(e.source) && keep(e.target)), makeEdge("gw", "app"), makeEdge("rt", "pay")],
      problemWith()
    );
    const sec = (r: typeof good) => r.categories.find((c) => c.category === "Security & Safety")!.score;
    expect(sec(broken)).toBeLessThan(sec(good));
  });

  it("free mode with a model on the canvas uses the agentic rubric", () => {
    const r = scoreDesign(
      [makeNode("c", "client"), makeNode("app", "app-server"), makeNode("m", "llm")],
      [makeEdge("c", "app"), makeEdge("app", "m")]
    );
    expect(r.rubric).toBe("agentic");
  });

  it("classic designs keep the classic rubric", () => {
    const r = scoreDesign([makeNode("c", "client"), makeNode("app", "app-server")], [makeEdge("c", "app")]);
    expect(r.rubric).toBe("classic");
    expect(r.categories[0].category).toBe("Scalability");
  });
});
