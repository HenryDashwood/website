#!/usr/bin/env bun

import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.error("Usage: bun run new:post <slug> [title]");
  console.error("");
  console.error("Examples:");
  console.error("  bun run new:post my-new-post");
  console.error('  bun run new:post my-new-post "My New Post Title"');
  process.exit(1);
}

const slug = args[0];
const title =
  args[1] ||
  slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const today = new Date().toISOString().split("T")[0];
const postsDir = path.join(process.cwd(), "src/app/posts");
const postFile = path.join(postsDir, `${slug}.mdx`);
const mediaDir = path.join(process.cwd(), "public/media/posts", slug);

if (existsSync(postFile)) {
  console.error(`Error: Post already exists at ${postFile}`);
  process.exit(1);
}

mkdirSync(postsDir, { recursive: true });

// Metadata lives in the MDX file itself. Optional field: ogTitle (defaults to title).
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
console.log("");
console.log(`Edit ${slug}.mdx to add your content and update the metadata.`);
console.log(`Put post-specific visualisations in src/figures/${slug}/ and import via @/figures/${slug}/<Component>.`);
console.log(`Put media in ${mediaDir}/ and reference as /media/posts/${slug}/<file>.`);
