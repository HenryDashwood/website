#!/usr/bin/env bun

import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.error("Usage: bun run new:post <slug-or-topic/slug> [title]");
  console.error("");
  console.error("Examples:");
  console.error('  bun run new:post my-new-post "My New Post"              # standalone post at /posts/my-new-post');
  console.error(
    '  bun run new:post economics/my-post "Urban Growth"       # post inside Economics at /research/economics/my-post'
  );
  process.exit(1);
}

const slug = args[0].replace(/^\/+|\/+$/g, "");
const leaf = slug.split("/").pop()!;
const inTopicFolder = slug.includes("/");
const title =
  args[1] ||
  leaf
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const today = new Date().toISOString().split("T")[0];
const contentRoot = path.join(process.cwd(), "src/content");
const postFile = path.join(contentRoot, `${slug}.mdx`);
const mediaSubdir = inTopicFolder ? `research/${slug}` : `posts/${slug}`;
const mediaDir = path.join(process.cwd(), "public/media", mediaSubdir);

if (existsSync(postFile)) {
  console.error(`Error: Content already exists at ${postFile}`);
  process.exit(1);
}

mkdirSync(path.dirname(postFile), { recursive: true });

// Setting `published` includes this piece in /posts and /feed.xml.
// Optional fields: ogTitle (defaults to title), feedGuid (if moving an existing post's URL).
const mdxContent = `export const metadata = {
  title: ${JSON.stringify(title)},
  description: "",
  published: "${today}",
  tags: [],
};

`;

writeFileSync(postFile, mdxContent);

console.log(`✓ Created post: ${slug}`);
console.log(`  - ${postFile}`);
console.log(`  - URL: ${inTopicFolder ? `/research/${slug}` : `/posts/${slug}`}`);
console.log("");
console.log(`Edit ${postFile} to add your content and update the metadata.`);
console.log(`Put interactive visualisations in src/figures/${leaf}/ and import via @/figures/${leaf}/<Component>.`);
console.log(`Put media in ${mediaDir}/ and reference as /media/${mediaSubdir}/<file>.`);
