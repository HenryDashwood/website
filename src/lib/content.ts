import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import GithubSlugger from "github-slugger";
import path from "path";
import { cache } from "react";
import type { ComponentType } from "react";

import { sortResearchItems } from "@/config/researchOrder";

/**
 * All writing (research notes and blog posts) lives under `src/content/`.
 *
 * - Files inside a topic folder (`src/content/<topic>/.../<slug>.mdx`) appear in the
 *   Research tree and live canonically at `/research/<topic>/.../<slug>`.
 * - Files directly at the root (`src/content/<slug>.mdx`) stay outside the Research tree
 *   and live canonically at `/posts/<slug>`.
 * - Any file with `published: "YYYY-MM-DD"` in its exported `metadata` is a discrete post
 *   and appears in `/posts` and `/feed.xml` (linking to its canonical URL).
 */

export const CONTENT_BASE_PATH = "src/content";

export interface ContentLogEntry {
  date: string;
  note: string;
}

export interface ContentMetadata {
  title: string;
  description?: string;
  /** Setting `published` marks this piece as a discrete post (included in `/posts` and `/feed.xml`). */
  published?: string;
  /** Optional preserved RSS GUID path (e.g. `"/posts/old-slug"`) when a post's URL moved after publication. */
  feedGuid?: string;
  created?: string;
  tags?: string[];
  ogTitle?: string;
  log?: ContentLogEntry[];
}

export interface ContentItem {
  /** Path relative to `src/content/` without `.mdx`, e.g. `"economics/why-cities-exist"` or `"magpie"`. */
  slug: string;
  /** Path segments, e.g. `["economics", "why-cities-exist"]` or `["magpie"]`. */
  path: string[];
  /** Canonical URL path: `/research/<slug>` inside a topic folder, `/posts/<slug>` at root. */
  href: string;
  /** Whether this piece lives inside a topic folder and therefore appears in the Research tree. */
  inResearchTree: boolean;
  title: string;
  description: string | null;
  /** Present when this piece is a published post (included in `/posts` and `/feed.xml`). */
  published: string | null;
  /** Preserved RSS GUID path if this post moved from an earlier URL. */
  feedGuid: string | null;
  created: string | null;
  tags: string[];
  ogTitle: string | null;
  /** Newest first */
  log: ContentLogEntry[];
}

export interface PublishedPost extends ContentItem {
  published: string;
}

export interface ResearchTopic {
  slug: string;
  path: string[];
  title: string;
  /** Items directly inside this topic */
  items: ContentItem[];
  /** Sub-topics */
  topics: ResearchTopic[];
  /** Number of items in this topic and all its sub-topics */
  itemCount: number;
}

export interface ContentHeading {
  depth: 2 | 3;
  text: string;
  id: string;
}

export interface ResearchNavNode {
  slug: string;
  href: string;
  title: string;
  /** A note/post has a page of its own; a folder is a topic made of the items inside it. */
  kind: "note" | "folder";
  /** True when a tree item is also a discrete published post (`metadata.published` is set). */
  isPost?: boolean;
  /** Number of items beneath this node. */
  count: number;
  children: ResearchNavNode[];
}

interface ContentModule {
  default: ComponentType;
  metadata?: Partial<ContentMetadata>;
}

function absolute(...segments: string[]) {
  return path.join(process.cwd(), CONTENT_BASE_PATH, ...segments);
}

function contentFilePath(slug: string) {
  const segments = slug.split("/");
  return absolute(...segments.slice(0, -1), `${segments.at(-1)}.mdx`);
}

function isIgnoredEntry(name: string) {
  return name.startsWith("[") || name.startsWith(".") || name.startsWith("_");
}

function listContentPaths(segments: string[] = []): string[][] {
  const dir = absolute(...segments);
  if (!existsSync(dir)) return [];

  const results: string[][] = [];
  for (const name of readdirSync(dir)) {
    if (isIgnoredEntry(name)) continue;
    const fullPath = path.join(dir, name);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      results.push(...listContentPaths([...segments, name]));
    } else if (stat.isFile() && name.endsWith(".mdx")) {
      results.push([...segments, name.slice(0, -".mdx".length)]);
    }
  }
  return results;
}

/** "questions" -> "Questions", "big-bird" -> "Big Bird", "AI" -> "AI" */
export function humaniseSegment(segment: string) {
  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function toContentItem(segments: string[], metadata: Partial<ContentMetadata> | undefined): ContentItem {
  const slug = segments.join("/");
  const inResearchTree = segments.length > 1;
  const href = inResearchTree ? `/research/${slug}` : `/posts/${slug}`;
  const published = optionalString(metadata?.published);

  if (!inResearchTree && !published) {
    throw new Error(`Root-level content "${slug}" is outside any research folder and must define metadata.published`);
  }

  const log = Array.isArray(metadata?.log)
    ? [...metadata.log].filter((entry) => entry?.date && entry?.note).toSorted((a, b) => b.date.localeCompare(a.date))
    : [];

  return {
    slug,
    path: segments,
    href,
    inResearchTree,
    title: optionalString(metadata?.title) ?? humaniseSegment(segments.at(-1) ?? slug),
    description: optionalString(metadata?.description),
    published,
    feedGuid: optionalString(metadata?.feedGuid),
    created: optionalString(metadata?.created),
    tags: Array.isArray(metadata?.tags) ? metadata.tags.map(String) : [],
    ogTitle: optionalString(metadata?.ogTitle),
    log,
  };
}

export async function importContent(slug: string): Promise<ContentModule> {
  if (!existsSync(contentFilePath(slug))) {
    throw new Error(`Content not found: ${slug}`);
  }
  return (await import(`@/content/${slug}.mdx`)) as ContentModule;
}

async function loadItem(segments: string[]): Promise<ContentItem | null> {
  const slug = segments.join("/");
  try {
    const mod = await importContent(slug);
    return toContentItem(segments, mod.metadata);
  } catch (error) {
    console.error(`Could not load content ${slug}`, error);
    return null;
  }
}

function itemDate(item: ContentItem): string {
  return item.published ?? item.created ?? "";
}

/** Every piece of writing under `src/content/`. */
export const getAllContent = cache(async (): Promise<ContentItem[]> => {
  const items = (await Promise.all(listContentPaths().map(loadItem))).filter(
    (item): item is ContentItem => item !== null
  );
  return items.toSorted((a, b) => itemDate(b).localeCompare(itemDate(a)) || a.title.localeCompare(b.title));
});

/** All published posts (from both topic folders and root), newest first by `published`. */
export const getAllPosts = cache(async (): Promise<PublishedPost[]> => {
  const items = await getAllContent();
  return items
    .filter((item): item is PublishedPost => item.published !== null)
    .toSorted((a, b) => new Date(b.published).getTime() - new Date(a.published).getTime());
});

/** Standalone posts at the root of `src/content/` (served at `/posts/<slug>`). */
export const getStandalonePosts = cache(async (): Promise<PublishedPost[]> => {
  const posts = await getAllPosts();
  return posts.filter((post) => !post.inResearchTree);
});

export async function getStandalonePost(slug: string): Promise<PublishedPost | null> {
  const posts = await getStandalonePosts();
  return posts.find((post) => post.slug === slug) ?? null;
}

/** All items inside topic folders (shown in the Research tree), newest first. */
export const getAllResearchItems = cache(async (): Promise<ContentItem[]> => {
  const items = await getAllContent();
  return items.filter((item) => item.inResearchTree);
});

export async function getResearchItem(slug: string): Promise<ContentItem | null> {
  const items = await getAllResearchItems();
  return items.find((item) => item.slug === slug) ?? null;
}

function byTitle<T extends { title: string }>(a: T, b: T) {
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
}

function sortByParent<T extends { path: string[]; title: string }>(parentSlug: string, items: readonly T[]): T[] {
  return sortResearchItems(
    parentSlug,
    items.map((item) => ({ item, name: item.path.at(-1) ?? item.title, title: item.title }))
  ).map(({ item }) => item);
}

async function buildTopic(segments: string[], items: ContentItem[]): Promise<ResearchTopic | null> {
  const depth = segments.length;
  const inside = items.filter((item) => item.path.length > depth && segments.every((s, i) => item.path[i] === s));
  if (inside.length === 0) return null;

  const direct = inside.filter((item) => item.path.length === depth + 1);
  const directSlugs = new Set(direct.map((item) => item.slug));

  const childNames = [
    ...new Set(inside.filter((item) => item.path.length > depth + 1).map((item) => item.path[depth])),
  ];
  const topics = (
    await Promise.all(
      childNames
        .filter((name) => !directSlugs.has([...segments, name].join("/")))
        .map((name) => buildTopic([...segments, name], items))
    )
  ).filter((t): t is ResearchTopic => t !== null);

  const slug = segments.join("/");
  return {
    slug,
    path: segments,
    title: depth > 0 ? humaniseSegment(segments.at(-1)!) : "Research",
    items: sortByParent(slug, direct),
    topics: sortByParent(slug, topics),
    itemCount: inside.length,
  };
}

/** The root topic: everything inside topic folders. */
export const getResearchRoot = cache(async (): Promise<ResearchTopic> => {
  const items = await getAllResearchItems();
  return (
    (await buildTopic([], items)) ?? {
      slug: "",
      path: [],
      title: "Research",
      items: [],
      topics: [],
      itemCount: 0,
    }
  );
});

export async function getTopic(slug: string): Promise<ResearchTopic | null> {
  const segments = slug.split("/").filter(Boolean);
  let topic: ResearchTopic | undefined = await getResearchRoot();
  for (let i = 0; i < segments.length && topic; i++) {
    const prefix = segments.slice(0, i + 1).join("/");
    topic = topic.topics.find((t) => t.slug === prefix);
  }
  return topic ?? null;
}

/** Every topic below the root, depth first. */
export async function getAllTopics(): Promise<ResearchTopic[]> {
  const walk = (topic: ResearchTopic): ResearchTopic[] => topic.topics.flatMap((t) => [t, ...walk(t)]);
  return walk(await getResearchRoot());
}

/** Items nested directly beneath an item (when a folder shares a name with an item). */
export async function getChildItems(slug: string): Promise<ContentItem[]> {
  const items = await getAllResearchItems();
  const depth = slug.split("/").length;
  return sortByParent(
    slug,
    items.filter((item) => item.path.length === depth + 1 && item.slug.startsWith(`${slug}/`))
  );
}

function buildNav(prefix: string[], items: ContentItem[], bySlug: Map<string, ContentItem>): ResearchNavNode[] {
  const depth = prefix.length;
  const under = items.filter((item) => item.path.length > depth && prefix.every((s, i) => item.path[i] === s));
  const names = [...new Set(under.map((item) => item.path[depth]))];

  const entries = names.map((name) => {
    const nodePath = [...prefix, name];
    const slug = nodePath.join("/");
    const item = bySlug.get(slug);
    const children = buildNav(nodePath, under, bySlug);
    const below = under.filter((n) => n.path.length > nodePath.length && n.slug.startsWith(`${slug}/`));
    const node: ResearchNavNode = {
      slug,
      href: item?.href ?? `/research/${slug}`,
      title: item?.title ?? humaniseSegment(name),
      kind: item ? "note" : "folder",
      isPost: item ? item.published !== null : undefined,
      count: below.length,
      children,
    };
    return { name, title: node.title, kind: node.kind, node };
  });

  return sortResearchItems(prefix.join("/"), entries).map(({ node }) => node);
}

/** The whole research hierarchy, for the tree navigation and outlines. */
export const getResearchNav = cache(async (): Promise<ResearchNavNode[]> => {
  const items = await getAllResearchItems();
  return buildNav([], items, new Map(items.map((item) => [item.slug, item])));
});

/** The nav subtree beneath a folder or item, or null if there is no such node. */
export async function getNavNode(slug: string): Promise<ResearchNavNode | null> {
  let nodes = await getResearchNav();
  let found: ResearchNavNode | null = null;
  const segments = slug.split("/").filter(Boolean);
  for (let i = 0; i < segments.length; i++) {
    const prefix = segments.slice(0, i + 1).join("/");
    found = nodes.find((n) => n.slug === prefix) ?? null;
    if (!found) return null;
    nodes = found.children;
  }
  return found;
}

export function readContentSource(slug: string): string {
  const file = contentFilePath(slug);
  return existsSync(file) ? readFileSync(file, "utf-8") : "";
}

const INTERNAL_LINK = /(?:\]\(|href=["'{]+)(\/(?:research|posts)\/[^)\s"'#?}]+)/g;

/** Map of canonical item href -> slugs of items that link to it. */
export const getBacklinkIndex = cache(async (): Promise<Map<string, string[]>> => {
  const items = await getAllContent();
  const knownHrefs = new Set(items.map((item) => item.href));
  const index = new Map<string, string[]>();

  for (const item of items) {
    const targets = new Set<string>();
    for (const match of readContentSource(item.slug).matchAll(INTERNAL_LINK)) {
      const target = match[1].replace(/\/+$/, "");
      if (target !== item.href && knownHrefs.has(target)) targets.add(target);
    }
    for (const target of targets) {
      index.set(target, [...(index.get(target) ?? []), item.slug]);
    }
  }
  return index;
});

export async function getBacklinks(href: string): Promise<ContentItem[]> {
  const [index, items] = await Promise.all([getBacklinkIndex(), getAllContent()]);
  const sources = new Set(index.get(href) ?? []);
  return items.filter((item) => sources.has(item.slug)).toSorted(byTitle);
}

function plainHeadingText(markdown: string) {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\$([^$]*)\$/g, "$1")
    .replace(/(\*\*|__|\*|_)(.*?)\1/g, "$2")
    .replace(/<[^>]+>/g, "")
    .trim();
}

/**
 * h2 and h3 headings of a piece of content, with the ids rehype-slug gives them.
 * All heading levels go through the slugger so duplicate ids are numbered the same way.
 */
export function getHeadings(slug: string): ContentHeading[] {
  const slugger = new GithubSlugger();
  const headings: ContentHeading[] = [];
  let fence: string | null = null;

  for (const line of readContentSource(slug).split("\n")) {
    const fenceMatch = line.match(/^\s*(```|~~~)/);
    if (fenceMatch) {
      fence = fence === null ? fenceMatch[1] : fence === fenceMatch[1] ? null : fence;
      continue;
    }
    if (fence) continue;

    const match = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const text = plainHeadingText(match[2]);
    const id = slugger.slug(text);
    const depth = match[1].length;
    if (depth === 2 || depth === 3) headings.push({ depth, text, id });
  }
  return headings;
}
