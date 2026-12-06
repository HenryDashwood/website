"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { ResearchNavNode } from "@/lib/content";

interface HomeContentsProps {
  pages: { href: string; title: string }[];
  posts: { href: string; title: string; year: string }[];
  research: ResearchNavNode[];
}

const RECENT_POSTS = 5;

interface SearchEntry {
  href: string;
  title: string;
  context: string;
}

function flatten(nodes: ResearchNavNode[], trail: string[] = []): SearchEntry[] {
  return nodes.flatMap((node) => [
    { href: node.href, title: node.title, context: trail.join(" / ") },
    ...flatten(node.children, [...trail, node.title]),
  ]);
}

const rowLink =
  "flex justify-between gap-3 rounded-md px-2 py-1.5 -mx-2 text-foreground! hover:bg-foreground/[0.05] hover:no-underline!";
const sectionHeading = "mt-0! mb-3! flex items-baseline gap-2.5 text-[1.75rem]! leading-none!";

export default function HomeContentsClient({ pages, posts, research }: HomeContentsProps) {
  const [query, setQuery] = useState("");
  const entries = useMemo(
    () => [...posts.map(({ href, title }) => ({ href, title, context: "Posts" })), ...flatten(research)],
    [posts, research]
  );
  const needle = query.trim().toLowerCase();
  const matches = needle ? entries.filter((entry) => entry.title.toLowerCase().includes(needle)) : [];

  return (
    <section id="contents" aria-label="Contents" className="mt-14 mb-16 scroll-mt-6 font-mallory-book">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-5">
        <nav
          aria-label="Pages"
          className="flex flex-wrap gap-x-7 gap-y-1 font-arizona-flare text-[1.6rem] leading-tight"
        >
          {pages.map((page) => (
            <Link key={page.href} href={page.href} className="text-foreground!">
              {page.title}
            </Link>
          ))}
        </nav>
        <label className="w-full sm:w-80">
          <span className="sr-only">Filter</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter"
            className="w-full rounded-lg border border-foreground/30 bg-[#fbf5e9] px-3.5 py-2.5 text-base text-foreground placeholder:text-foreground/50"
          />
        </label>
      </div>

      <div className="border-t-2 border-foreground pt-8">
        {needle ? (
          matches.length > 0 ? (
            <ul className="m-0! max-w-2xl list-none! pl-0! text-[15px]">
              {matches.map((entry) => (
                <li key={entry.href}>
                  <Link href={entry.href} className={rowLink}>
                    <span>{entry.title}</span>
                    <span className="text-foreground/55">{entry.context}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-0! text-foreground/60">Nothing matches “{query.trim()}”.</p>
          )
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-10 gap-y-11">
            <section>
              <h2 className={sectionHeading}>
                <Link href="/posts" className="text-foreground!">
                  Posts
                </Link>
              </h2>
              <ul className="m-0! list-none! pl-0! text-[15px]">
                {posts.slice(0, RECENT_POSTS).map((post) => (
                  <li key={post.href}>
                    <Link href={post.href} className={rowLink}>
                      <span>{post.title}</span>
                      <span className="text-foreground/50">{post.year}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/posts" className={rowLink}>
                    All posts →
                  </Link>
                </li>
              </ul>
            </section>

            {research.map((topic) => (
              <section key={topic.slug}>
                <h2 className={sectionHeading}>
                  <Link href={topic.href} className="text-foreground!">
                    {topic.title}
                  </Link>
                  <span className="font-mallory-book text-sm text-foreground/55">{topic.count}</span>
                </h2>
                <ul className="m-0! list-none! pl-0! text-[15px]">
                  {topic.children.map((child) => (
                    <li key={child.slug}>
                      <Link href={child.href} className={rowLink}>
                        <span>{child.title}</span>
                        {child.children.length > 0 && <span className="text-foreground/50">{child.count}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
