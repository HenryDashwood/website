#!/usr/bin/env bun

import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.error("Usage: bun run new:research <topic/slug> [title]");
  console.error("");
  console.error("Examples:");
  console.error('  bun run new:research economics/urban-theory "Urban Theory Notes"');
  console.error("  bun run new:research biology/genomics/crispr");
  process.exit(1);
}

const slug = args[0].replace(/^\/+|\/+$/g, "");
if (!slug.includes("/")) {
  console.error("Error: Research notes must live inside a topic folder (e.g. economics/my-note).");
  process.exit(1);
}

const leaf = slug.split("/").pop()!;
const title =
  args[1] ||
  leaf
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const today = new Date().toISOString().split("T")[0];
const contentRoot = path.join(process.cwd(), "src/content");
const noteFile = path.join(contentRoot, `${slug}.mdx`);
const mediaDir = path.join(process.cwd(), "public/media/research", slug);

if (existsSync(noteFile)) {
  console.error(`Error: Content already exists at ${noteFile}`);
  process.exit(1);
}

mkdirSync(path.dirname(noteFile), { recursive: true });

// Metadata lives in the MDX file itself.
// Add `published: "YYYY-MM-DD"` to also publish this note to /posts and /feed.xml.
const mdxContent = `export const metadata = {
  title: ${JSON.stringify(title)},
  description: "",
  created: "${today}",
  tags: [],
  log: [{ date: "${today}", note: "Started this note" }],
};

`;

writeFileSync(noteFile, mdxContent);

console.log(`✓ Created research note: ${slug}`);
console.log(`  - ${noteFile}`);
console.log(`  - URL: /research/${slug}`);
console.log("");
console.log(`Edit ${noteFile} to add your content.`);
console.log(`Put note-specific visualisations in src/figures/${leaf}/ and import via @/figures/${leaf}/<Component>.`);
console.log(`Put media in ${mediaDir}/ and reference as /media/research/${slug}/<file>.`);
