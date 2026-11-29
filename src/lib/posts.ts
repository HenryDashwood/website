import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import { cache } from "react";
import type { ComponentType } from "react";

/**
 * Blog posts live in `src/app/posts/<slug>.mdx`.
 * Each post exports its metadata from the MDX file:
 *
 *   export const metadata = {
 *     title: "Why Cities Exist: The Fundamental Trade-off",
 *     description: "The first post in a series on urban economics",
 *     published: "2025-11-02",
 *     tags: ["Economics", "Housing"],
 *     ogTitle: "Why Cities Exist", // optional, defaults to title
 *   };
 */

export const POSTS_BASE_PATH = "src/app/posts";

export interface PostMetadata {
  title: string;
  description?: string;
  published: string;
  tags?: string[];
  ogTitle?: string;
}

export interface Post {
  slug: string;
  title: string;
  description: string | null;
  published: string;
  tags: string[];
  ogTitle: string | null;
}

interface PostModule {
  default: ComponentType;
  metadata?: Partial<PostMetadata>;
}

function postFilePath(slug: string) {
  return path.join(process.cwd(), POSTS_BASE_PATH, `${slug}.mdx`);
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function listPostSlugs(): string[] {
  const dir = path.join(process.cwd(), POSTS_BASE_PATH);
  if (!existsSync(dir)) return [];

  return readdirSync(dir)
    .filter((name) => {
      if (name.startsWith("[") || name.startsWith(".") || name.startsWith("_")) return false;
      return name.endsWith(".mdx") && statSync(path.join(dir, name)).isFile();
    })
    .map((name) => name.slice(0, -".mdx".length));
}

export async function importPost(slug: string): Promise<PostModule> {
  if (!existsSync(postFilePath(slug))) {
    throw new Error(`Post not found: ${slug}`);
  }
  return (await import(`@/app/posts/${slug}.mdx`)) as PostModule;
}

function toPost(slug: string, metadata: Partial<PostMetadata> | undefined): Post {
  const title = optionalString(metadata?.title);
  const published = optionalString(metadata?.published);
  if (!title || !published) {
    throw new Error(`Post "${slug}" is missing required metadata (title, published)`);
  }

  return {
    slug,
    title,
    description: optionalString(metadata?.description),
    published,
    tags: Array.isArray(metadata?.tags) ? metadata.tags.map(String) : [],
    ogTitle: optionalString(metadata?.ogTitle),
  };
}

/** All posts, newest first by published date. */
export const getAllPosts = cache(async (): Promise<Post[]> => {
  const posts = await Promise.all(
    listPostSlugs().map(async (slug) => {
      const mod = await importPost(slug);
      return toPost(slug, mod.metadata);
    })
  );

  return posts.toSorted((a, b) => new Date(b.published).getTime() - new Date(a.published).getTime());
});

export async function getPost(slug: string): Promise<Post | null> {
  const posts = await getAllPosts();
  return posts.find((p) => p.slug === slug) ?? null;
}

export function readPostSource(slug: string): string {
  const file = postFilePath(slug);
  return existsSync(file) ? readFileSync(file, "utf-8") : "";
}
