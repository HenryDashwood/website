/**
 * Custom content-based ordering for the research menus, topic outlines and the home page contents.
 *
 * Keyed by folder slug ("" for the top level). Each array lists direct children —
 * folder names or note filenames without `.mdx` — in the order they should appear.
 * Folders and notes can be interleaved freely. Any unlisted item appears after listed
 * items in the default fallback order (folders first, then alphabetical by title).
 */
export const RESEARCH_ORDER: Record<string, readonly string[]> = {
  "": ["AI", "machine-learning", "statistics", "maths", "tools", "economics", "biology"],
  AI: [
    "tokenisation",
    "embeddings",
    "positional-encoding",
    "attention",
    "alternatives-to-attention",
    "long-context",
    "systems",
    "papers",
    "architecture-vs-computing-power",
    "audio",
  ],
  "AI/tokenisation": ["overview", "byte-pair-encoding", "sentencepiece"],
  "AI/positional-encoding": ["overview", "rope-and-extrapolation"],
  "AI/attention": ["attention-intuition", "self-attention", "causal-attention", "flash-attention"],
  "AI/long-context": ["longer-contexts", "training-and-evaluation"],
  "AI/systems": ["cuda-kernels", "kv-cache", "sequence-parallelism"],
  "AI/papers": ["longformer", "big-bird", "reformer", "linformer", "performer"],
  "AI/audio": ["representing-audio-data", "vocoders"],
  "machine-learning": [
    "gradient-descent",
    "random-forests",
    "classification-metrics",
    "gain-lift-and-deciles",
    "imbalanced-data",
    "interpretability",
    "decision-optimisation",
  ],
  "machine-learning/interpretability": [
    "feature-importance",
    "partial-dependence-and-ale",
    "population-stability-index",
  ],
  "machine-learning/decision-optimisation": ["profit-curves", "continuous-outcomes", "dynamic-decisions", "drift"],
  statistics: [
    "descriptive-statistics",
    "probability",
    "hypothesis-testing",
    "linear-regression",
    "logistic-regression",
    "bayesian-data-analysis",
  ],
  maths: [
    "quadratic-formula",
    "product-rule",
    "quotient-rule",
    "chain-rule",
    "partial-derivatives",
    "trapezium-rule",
    "the-art-of-doing-science-and-engineering",
  ],
  tools: [
    "pytorch",
    "matplotlib",
    "image-processing",
    "geospatial",
    "scrapy",
    "db-workflow",
    "programming-cheatsheet",
  ],
  "tools/geospatial": ["geopandas-and-projections", "joins-and-proximity"],
  economics: [
    "why-cities-exist",
    "alonso-muth-mills-model",
    "rosen-roback-model",
    "ideas-and-economic-growth",
    "microeconomics-for-managers-chapter-2",
  ],
};

/**
 * Folders whose notes are meant to be read in order (their order comes from `RESEARCH_ORDER`).
 * A note in one of these folders ends with a numbered list of the folder's notes, and the
 * folder's menu in the running head numbers them. Notes in any other folder get neither.
 */
export const RESEARCH_SEQUENCES: ReadonlySet<string> = new Set([
  "AI/tokenisation",
  "AI/positional-encoding",
  "AI/attention",
  "AI/long-context",
  "machine-learning/decision-optimisation",
]);

export interface OrderableResearchItem {
  name: string;
  title: string;
  kind?: "folder" | "note";
}

function rankIn(order: readonly string[] | undefined, name: string): number {
  if (!order) return 0;
  const index = order.indexOf(name);
  return index === -1 ? order.length : index;
}

/**
 * Sort direct children of `parentSlug` using `orderMap` (defaulting to `RESEARCH_ORDER`).
 * Listed items appear first in their configured order (even interleaving folders and notes);
 * unlisted items follow with folders first, then alphabetically by title.
 */
export function sortResearchItems<T extends OrderableResearchItem>(
  parentSlug: string,
  items: readonly T[],
  orderMap: Record<string, readonly string[]> = RESEARCH_ORDER
): T[] {
  const order = orderMap[parentSlug];
  return items.toSorted((a, b) => {
    const rankDiff = rankIn(order, a.name) - rankIn(order, b.name);
    if (rankDiff !== 0) return rankDiff;
    if (a.kind !== b.kind) return Number(a.kind === "note") - Number(b.kind === "note");
    return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
  });
}
