"use client";

import { useEffect, useRef } from "react";

export default function ThemePicker() {
  const select = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (select.current) select.current.value = document.documentElement.dataset.theme || "system";
  }, []);

  return (
    <label
      title="Colour scheme"
      className="relative grid size-10 shrink-0 place-items-center rounded-md text-foreground/70 focus-within:outline-2 focus-within:outline-link hover:bg-foreground/5 hover:text-foreground"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[18px]">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor" />
      </svg>
      <select
        ref={select}
        aria-label="Colour scheme"
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        onChange={({ currentTarget }) => {
          const scheme = currentTarget.value;
          document.documentElement.dataset.theme = scheme === "system" ? "" : scheme;
          try {
            localStorage.setItem("colour-scheme", scheme);
          } catch {
            // The selection still applies when storage is disabled.
          }
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
