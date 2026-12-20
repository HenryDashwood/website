"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import ThemePicker from "@/components/ThemePicker";
import type { ResearchNavNode } from "@/lib/content";

interface MenuItem {
  href: string;
  title: string;
  count: number | null;
  current: boolean;
}

interface Crumb {
  label: string;
  href?: string;
  current?: boolean;
  menu?: { items: MenuItem[]; numbered: boolean; footer: { href: string; label: string } };
}

interface RunningHeadProps {
  research: ResearchNavNode[];
  posts: { href: string; title: string }[];
  sequences: string[];
}

const PANEL_WIDTH = 340;

function isWithin(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function buildCrumbs(pathname: string, { research, posts, sequences }: RunningHeadProps): Crumb[] | null {
  if (pathname === "/") return null;
  const crumbs: Crumb[] = [{ label: "Contents", href: "/#contents" }];

  if (pathname.startsWith("/research/")) {
    const segments = pathname.slice("/research/".length).split("/").map(decodeURIComponent);
    let nodes = research;
    for (let i = 0; i < segments.length; i++) {
      const slug = segments.slice(0, i + 1).join("/");
      const node = nodes.find((n) => n.slug === slug);
      if (!node) break;
      if (i === segments.length - 1) {
        crumbs.push({ label: node.title, current: true });
        break;
      }
      crumbs.push({
        label: node.title,
        href: node.href,
        menu:
          node.children.length > 0
            ? {
                numbered: sequences.includes(node.slug),
                items: node.children.map((child) => ({
                  href: child.href,
                  title: child.title,
                  count: child.children.length > 0 ? child.count : null,
                  current: isWithin(pathname, child.href),
                })),
                footer: {
                  href: node.href,
                  label: node.kind === "folder" ? `Open the ${node.title} outline` : `Open ${node.title}`,
                },
              }
            : undefined,
      });
      nodes = node.children;
    }
  } else if (pathname === "/projects") {
    crumbs.push({ label: "Projects", current: true });
  } else if (pathname === "/posts") {
    crumbs.push({ label: "Posts", current: true });
  } else if (pathname.startsWith("/posts/")) {
    crumbs.push({ label: "Posts", href: "/posts" });
    const post = posts.find((p) => p.href === pathname);
    if (post) crumbs.push({ label: post.title, current: true });
  }

  return crumbs;
}

function Chevron() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export default function RunningHeadClient(props: RunningHeadProps) {
  const rawPathname = usePathname() ?? "/";
  const pathname = rawPathname.replace(/\/+$/, "") || "/";
  const crumbs = buildCrumbs(pathname, props);

  // The open menu belongs to the page it was opened on, so navigating closes it.
  const [open, setOpen] = useState<{ index: number; left: number; width: number; path: string } | null>(null);
  const openIndex = open && open.path === pathname ? open.index : null;

  const headerRef = useRef<HTMLElement>(null);
  const trailRef = useRef<HTMLOListElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const panelId = useId();

  // On narrow screens the trail scrolls sideways: keep the current page in view.
  useEffect(() => {
    const trail = trailRef.current;
    if (trail) trail.scrollLeft = trail.scrollWidth;
    // pathname is intentionally a dependency so the effect re-runs on navigation.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [pathname]);

  useEffect(() => {
    if (openIndex === null) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!trailRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      buttonRefs.current[openIndex]?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openIndex]);

  if (!crumbs) return null;

  const toggle = (index: number) => {
    if (openIndex === index) {
      setOpen(null);
      return;
    }
    const header = headerRef.current?.getBoundingClientRect();
    const button = buttonRefs.current[index]?.getBoundingClientRect();
    if (!header || !button) return;
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 16);
    const left = Math.max(8, Math.min(button.left - header.left, header.width - width - 8));
    setOpen({ index, left, width, path: pathname });
  };

  const menu = openIndex !== null ? crumbs[openIndex]?.menu : undefined;

  return (
    <header ref={headerRef} className="relative z-30 border-b border-foreground/15 font-mallory-book text-[15px]">
      <nav
        aria-label="Breadcrumb"
        className="mx-auto flex max-w-[calc(800px+4rem)] items-center justify-between px-2 sm:px-4 md:px-6 lg:max-w-[calc(1040px+4rem)]"
      >
        <ol
          ref={trailRef}
          className="m-0! flex [scrollbar-width:none] list-none! items-center overflow-x-auto py-1 pl-0! whitespace-nowrap text-foreground/70 [&::-webkit-scrollbar]:hidden"
        >
          {crumbs.map((crumb, i) => (
            <li key={`${i}-${crumb.label}`} className="flex shrink-0 items-center">
              {i > 0 && (
                <span aria-hidden="true" className="px-0.5 opacity-40">
                  /
                </span>
              )}
              {crumb.current ? (
                <span aria-current="page" className="px-2 py-2 text-foreground">
                  {crumb.label}
                </span>
              ) : crumb.menu ? (
                <button
                  ref={(el) => {
                    buttonRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => toggle(i)}
                  aria-expanded={openIndex === i}
                  aria-controls={openIndex === i ? panelId : undefined}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-2 hover:text-foreground ${
                    openIndex === i ? "bg-foreground/[0.07] text-foreground" : ""
                  }`}
                >
                  {crumb.label}
                  <Chevron />
                </button>
              ) : (
                <Link href={crumb.href!} className="rounded-md px-2 py-2 text-inherit! hover:text-foreground!">
                  {crumb.label}
                </Link>
              )}
            </li>
          ))}
        </ol>
        <ThemePicker />
      </nav>

      {menu && open && (
        <div
          ref={panelRef}
          id={panelId}
          style={{ left: open.left, width: open.width }}
          className="absolute top-full mt-1 max-h-[70vh] overflow-y-auto rounded-[10px] border border-foreground/15 bg-surface p-2.5 shadow-[0_12px_32px_rgba(60,40,0,0.14)]"
        >
          <ul className="m-0! list-none! pl-0!">
            {menu.items.map((item, n) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.current ? "page" : undefined}
                  className={`flex items-center justify-between gap-3 rounded-md px-2.5 py-2 leading-snug text-foreground! hover:no-underline! ${
                    item.current ? "bg-nav-background/30" : "hover:bg-foreground/[0.05]"
                  }`}
                >
                  <span className="flex items-baseline gap-2.5">
                    {menu.numbered && <span className="w-4 shrink-0 text-[13px] text-foreground/50">{n + 1}</span>}
                    {item.title}
                  </span>
                  {item.count !== null && <span className="text-[13px] text-foreground/55">{item.count}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-2 border-t border-foreground/10 px-2.5 pt-2.5 pb-1 text-sm">
            <Link href={menu.footer.href} className="text-foreground!">
              {menu.footer.label} →
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
