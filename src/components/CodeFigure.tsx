"use client";

import { Children, HTMLAttributes, isValidElement, ReactNode, useEffect, useRef, useState } from "react";

import CodeBlockControls from "./CodeBlockControls";

type FigureProps = HTMLAttributes<HTMLElement> & {
  children?: ReactNode;
  "data-rehype-pretty-code-figure"?: string;
};

const LANGUAGE_LABELS: Record<string, string> = {
  python: "Python",
  py: "Python",
  bash: "Shell",
  shell: "Shell",
  sh: "Shell",
  sql: "SQL",
  yaml: "YAML",
  yml: "YAML",
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  json: "JSON",
  makefile: "Makefile",
  rust: "Rust",
  go: "Go",
};

/** The language rehype-pretty-code recorded on the block's <pre>, if any. */
function languageOf(children: ReactNode): string | null {
  for (const child of Children.toArray(children)) {
    if (isValidElement<{ "data-language"?: string }>(child) && child.props["data-language"]) {
      return child.props["data-language"];
    }
  }
  return null;
}

function labelFor(language: string | null): string | null {
  if (!language || language === "plaintext" || language === "text" || language === "txt") return null;
  return LANGUAGE_LABELS[language] ?? language;
}

export default function CodeFigure({ children, className, ...props }: FigureProps) {
  const figureRef = useRef<HTMLElement>(null);
  const [moreToTheRight, setMoreToTheRight] = useState(false);
  const isCodeFigure = props["data-rehype-pretty-code-figure"] !== undefined;

  // When a long line runs off the right edge, fade that edge until the reader has scrolled to the end.
  useEffect(() => {
    const pre = figureRef.current?.querySelector("pre");
    if (!isCodeFigure || !pre) return;
    const update = () => setMoreToTheRight(pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 1);
    update();
    pre.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(pre);
    return () => {
      pre.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [isCodeFigure]);

  if (!isCodeFigure) {
    return (
      <figure className={className} {...props}>
        {children}
      </figure>
    );
  }

  const label = labelFor(languageOf(children));

  return (
    <figure ref={figureRef} className={["code-figure", className].filter(Boolean).join(" ")} {...props}>
      {label && (
        <div className="code-figure-header not-prose">
          <span>{label}</span>
          <CodeBlockControls figureRef={figureRef} />
        </div>
      )}
      <div className="code-figure-body" data-more-right={moreToTheRight || undefined}>
        {children}
        <div className="code-figure-fade" aria-hidden="true" />
      </div>
    </figure>
  );
}
