# AGENTS.md

This file guides coding agents working in this repository.

# Linting and formatting

Linting uses [oxlint](https://oxc.rs/docs/guide/usage/linter) (config in `.oxlintrc.json`) and formatting uses Bun's built-in [`bun fmt`](https://bun.com/docs/format) (config in the `[fmt]` section of `bunfig.toml`). Neither ESLint nor Prettier is used.

```bash
# Lint (with autofix)
bun run lint

# Format code
bun run format

# Check formatting
bun run format:check
```

## Architecture Overview

This is a Next.js 16 personal website built with the App Router, TypeScript, and MDX for blog posts. The project uses Bun as the package manager and runtime.

### Content Management System

All writing — both blog posts and research notes — lives as single MDX files in `src/content/`:

- **Topic folders** (`src/content/<topic>/.../<slug>.mdx`) appear in the Research topics (home page contents and running-head menus) and live canonically at `/research/<topic>/.../<slug>`.
- **Root-level files** (`src/content/<slug>.mdx`) stay outside the Research topics and live canonically at `/posts/<slug>`.
- **Published posts** are any files (whether at root or inside a topic folder) that export `published: "YYYY-MM-DD"` in their `metadata`. They appear in `/posts` and `/feed.xml`, linking to their canonical URL.

Metadata is exported directly from each MDX file:

```js
export const metadata = {
  title: "Post Title",
  description: "Post description",
  published: "YYYY-MM-DD", // marks the piece as a discrete post (included in /posts and /feed.xml)
  created: "YYYY-MM-DD", // optional, typically used for living research notes
  tags: ["Tag1", "Tag2"],
  ogTitle: "Optional shorter OG title", // optional, defaults to title
  feedGuid: "/posts/old-slug", // optional, preserves RSS GUID if a post's URL moved
  log: [{ date: "YYYY-MM-DD", note: "First notes" }], // optional revision log
};
```

The `src/lib/content.ts` module provides:

- `getAllContent()` - fetches every MDX piece under `src/content/`
- `getAllPosts()` - fetches all pieces with `published`, sorted newest first (used by `/posts` and `/feed.xml`)
- `getStandalonePosts()` / `getStandalonePost(slug)` - root-level posts served by `src/app/posts/[slug]/page.tsx`
- `getAllResearchItems()` / `getResearchItem(slug)` - topic-folder pieces served by `src/app/research/[...slug]/page.tsx`
- `getResearchNav()` / `getAllTopics()` / `getNavNode(slug)` - builds the Research hierarchy used by the running head, home page contents and topic outlines
- `getBacklinks(href)` / `getHeadings(slug)` - cross-site backlinks and table of contents
- `importContent(slug)` / `readContentSource(slug)` - dynamically imports or reads the raw MDX source

### MDX Configuration

MDX is configured in `next.config.mjs` with the following plugins:

- `remark-gfm` - GitHub Flavoured Markdown
- `remark-math` - Maths notation support
- `rehype-katex` - KaTeX math rendering (requires importing `katex/dist/katex.min.css` in layout)
- `rehype-pretty-code` - Code syntax highlighting with Shiki, using the site's own theme in `src/lib/shikiTheme.json` (blocks are rendered by `CodeFigure.tsx`: language label, Copy button, edge fade)

### Styling

The site uses Tailwind CSS with custom fonts:

- Arizona Flare (display font, headings)
- Source Serif 4 (body text, from Google Fonts)
- Mallory Book (sans-serif for UI, tables, asides)
- JetBrains Mono (code, from Google Fonts)

Local font files are in `src/app/assets/` and loaded via `next/font/local`; Google Fonts via `next/font/google`, both in `src/app/layout.tsx`.

Custom Tailwind classes are defined in `tailwind.config.ts`:

- Font families: `font-source-serif`, `font-arizona-flare`, `font-mallory-book`, `font-code`
- Custom colour: `navBackground` (#faad19)

The typography plugin from `@tailwindcss/typography` is enabled for prose styling.

### Component Architecture

Shared site UI components live in `src/components/` (flat files for single-file components; folders only for multi-file groups like `RunningHead/` and `LocalImage/`):

- `ContentPage.tsx` - Unified page renderer for both posts and research notes (breadcrumbs, date, TOC, backlinks, revision log)
- `Content.tsx` - Content container component (rendered inside `src/app/layout.tsx` below `RunningHead`)
- `Date.tsx` - Formats and displays dates consistently
- `RunningHead/` - The bar at the top of every page except home: a trail (`Contents / AI / Attention / Note`) whose folder steps open menus of what the folder contains
- `HomeContents/` - The site's contents on the home page (`/#contents`): standalone pages, recent posts, every research topic, and a filter
- `LocalImage/` - Image wrapper components (`LocalImage`, `LocalImageGrid`, `LocalImageSideBySide`)
- `viz.tsx` - Shared interactive chart/diagram primitives (`Axes`, `Chart`, `Figure`, `Slider`, etc.)

Interactive figures and visualisations specific to a post or research note live in `src/figures/<slug>/` (imported via `@/figures/<slug>/<Component>`), keeping `src/content/` purely MDX files. Promote a component to `src/components/` only when a second post or note uses it.

### Media

- Site-wide assets (headshot, social icons) live in `public/images/`.
- Post media lives in `public/media/posts/<slug>/` (referenced as `/media/posts/<slug>/<file>`).
- Research note media lives in `public/media/research/<note-path>/` (referenced as `/media/research/<note-path>/<file>`).

### RSS Feed

RSS feed is generated at `/feed.xml` via `src/app/feed.xml/route.ts` and `src/lib/feedHtml.ts`:

- Parses MDX via `unified` + `remark-mdx` + `remark-gfm` + `remark-math`
- Renders maths to standalone MathML via `rehype-katex` (`output: "mathml"`)
- Unpacks `LocalImage`, `LocalImageGrid`, `LocalImageSideBySide`, and `Image` into `<figure>`/`<figcaption>` with absolute URLs
- Replaces interactive React components with a link back to the post (or an optional `feedLabel` / `feedImage`)
- Sanitizes HTML with `sanitize-html` and puts the post's short `description` in `<description>` and full HTML in `<content:encoded>`
- Uses `rss` package to generate the XML feed

### Environment Variables

Required in `.env`:

- `WEBSITE_URL` - Base URL for the site (used in metadata, RSS, OpenGraph)

### Path Aliases

TypeScript is configured with `@/*` alias pointing to `src/*` directory.

## Working with Posts and Research Notes

All content lives in `src/content/`:

- Run `bun run new:post <slug> [title]` for a standalone post at `src/content/<slug>.mdx` (canonical URL `/posts/<slug>`, excluded from the Research tree), or `bun run new:post <topic>/<slug> [title]` for a published post filed under a Research topic (canonical URL `/research/<topic>/<slug>`, included in both the Research tree and `/posts` + `/feed.xml`).
- Run `bun run new:research <topic>/<slug> [title]` for a living research note at `src/content/<topic>/<slug>.mdx` (add `published: "YYYY-MM-DD"` later to publish it as a post without moving the file).
- Put interactive visualisations in `src/figures/<slug>/` and import them via `@/figures/<slug>/<Component>`.
- Put media in `public/media/posts/<slug>/` (standalone posts) or `public/media/research/<path>/` (topic content).
- Every folder under `src/content/` gets a topic page at `/research/<folder>`, titled from the folder name, showing its whole subtree as an outline.
- `src/app/layout.tsx` renders the `RunningHead` and content container once for the entire site. The home page (`src/app/page.mdx`) holds the intro and the full contents; there is no sidebar.
- `src/config/researchOrder.ts` defines the custom display order of research folders and entries (interleaving folders and entries where helpful; unlisted entries fall back to folders-first alphabetical order).
- `RESEARCH_SEQUENCES` in the same file lists folders whose notes are read in order. Each note in such a folder ends with a numbered list of the folder's notes, and the folder's running-head menu is numbered. Other folders have no ordering UI.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
