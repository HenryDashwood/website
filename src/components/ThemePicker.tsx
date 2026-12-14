"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";

type Theme = "system" | "light" | "dark";

const OPTIONS: { value: Theme; label: string; icon: ReactNode }[] = [
  {
    value: "system",
    label: "System",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="2.75" y="3.75" width="14.5" height="9.75" rx="1.75" />
        <path d="M7.25 16.5h5.5M10 13.5v3" />
      </svg>
    ),
  },
  {
    value: "light",
    label: "Light",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <circle cx="10" cy="10" r="3.25" />
        <path d="M10 2.5v1.75M10 15.75v1.75M2.5 10h1.75M15.75 10h1.75M4.7 4.7l1.24 1.24M14.06 14.06l1.24 1.24M15.3 4.7l-1.24 1.24M5.94 14.06 4.7 15.3" />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "Dark",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16.2 12.1A6.5 6.5 0 0 1 7.9 3.8a6.6 6.6 0 1 0 8.3 8.3Z" />
      </svg>
    ),
  },
];

function readTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "system";
}

function applyTheme(scheme: Theme) {
  document.documentElement.dataset.theme = scheme === "system" ? "" : scheme;
  try {
    localStorage.setItem("colour-scheme", scheme);
  } catch {
    // The selection still applies when storage is disabled.
  }
}

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [scheme, setScheme] = useState<Theme>("system");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingFocusIndex = useRef<number | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    if (pendingFocusIndex.current !== null) {
      itemRefs.current[pendingFocusIndex.current]?.focus();
      pendingFocusIndex.current = null;
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "Tab") {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const openMenu = (focusIndex: number | null = null) => {
    const current = readTheme();
    setScheme(current);
    pendingFocusIndex.current = focusIndex;
    setOpen(true);
  };

  const toggle = () => {
    if (open) {
      setOpen(false);
    } else {
      openMenu(null);
    }
  };

  const select = (value: Theme) => {
    setScheme(value);
    applyTheme(value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (open) {
        itemRefs.current[0]?.focus();
      } else {
        const current = readTheme();
        const currentIndex = OPTIONS.findIndex((o) => o.value === current);
        openMenu(currentIndex >= 0 ? currentIndex : 0);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open) {
        itemRefs.current[OPTIONS.length - 1]?.focus();
      } else {
        openMenu(OPTIONS.length - 1);
      }
    }
  };

  const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const activeIndex = itemRefs.current.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      itemRefs.current[(activeIndex + 1) % OPTIONS.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      itemRefs.current[activeIndex <= 0 ? OPTIONS.length - 1 : activeIndex - 1]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      itemRefs.current[OPTIONS.length - 1]?.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative z-30 font-mallory-book text-[15px]">
      <button
        ref={triggerRef}
        type="button"
        title="Colour scheme"
        aria-label="Colour scheme"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
        className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-link ${
          open
            ? "bg-foreground/[0.07] text-foreground"
            : "text-foreground/70 hover:bg-foreground/5 hover:text-foreground"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[18px]">
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor" />
        </svg>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Colour scheme"
          onKeyDown={onMenuKeyDown}
          className="absolute top-full right-0 z-40 mt-1.5 min-w-[144px] rounded-[10px] border border-foreground/15 bg-surface p-1.5 shadow-[0_12px_32px_light-dark(rgba(60,40,0,0.14),rgba(0,0,0,0.38))]"
        >
          {OPTIONS.map((option, i) => {
            const active = scheme === option.value;
            return (
              <button
                key={option.value}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => select(option.value)}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left leading-snug transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-link ${
                  active
                    ? "bg-nav-background/30 text-foreground"
                    : "text-foreground/85 hover:bg-foreground/[0.05] hover:text-foreground"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? "text-foreground" : "text-foreground/60"}>{option.icon}</span>
                  <span>{option.label}</span>
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className={`size-3.5 shrink-0 text-foreground/75 ${active ? "opacity-100" : "opacity-0"}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3.25 8.5 6.5 11.75 12.75 4.75" />
                </svg>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
