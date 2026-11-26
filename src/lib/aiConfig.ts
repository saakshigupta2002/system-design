import { getComponentById } from "@/data/components";
import type { AiNodeConfig, Isolation, ModelTier, ToolAccess } from "@/types/component";

/** Anything shaped like a component node's data. */
type NodeDataLike = { componentId: string } & AiNodeConfig & Record<string, unknown>;

function defaults(componentId: string): AiNodeConfig {
  return getComponentById(componentId)?.ai ?? {};
}

/** The model tier a node runs, falling back to its component's default. */
export function modelTierOf(d: NodeDataLike): ModelTier {
  return d.modelTier ?? defaults(d.componentId).modelTier ?? "medium";
}

/** What a tool node can do, or undefined when the node is not a tool. */
export function toolAccessOf(d: NodeDataLike): ToolAccess | undefined {
  return d.toolAccess ?? defaults(d.componentId).toolAccess;
}

/** How a data node separates tenants ("shared" when nothing is set). */
export function isolationOf(d: NodeDataLike): Isolation {
  return d.isolation ?? defaults(d.componentId).isolation ?? "shared";
}

/** The agent runtime's step cap, or undefined when there is no cap. */
export function maxStepsOf(d: NodeDataLike): number | undefined {
  return d.maxSteps ?? defaults(d.componentId).maxSteps;
}

/** Hit rate for a cache or semantic cache node. */
export function cacheHitRateOf(d: NodeDataLike, fallback: number): number {
  return d.cacheHitRate ?? defaults(d.componentId).cacheHitRate ?? fallback;
}
