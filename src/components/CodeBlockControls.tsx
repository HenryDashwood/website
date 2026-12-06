"use client";

import { RefObject, useCallback, useEffect, useState } from "react";

interface CodeBlockControlsProps {
  figureRef: RefObject<HTMLElement | null>;
}

function fallbackCopyText(text: string): boolean {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  document.body.appendChild(textArea);
  textArea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textArea);
  }
  return copied;
}

export default function CodeBlockControls({ figureRef }: CodeBlockControlsProps) {
  const [copied, setCopied] = useState(false);

  const onCopy = useCallback(async () => {
    const codeText = figureRef.current?.querySelector("pre code")?.textContent || "";
    if (!codeText) return;

    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      return;
    } catch {
      if (fallbackCopyText(codeText)) {
        setCopied(true);
      }
    }
  }, [figureRef]);

  useEffect(() => {
    if (!copied) return;
    const timeoutId = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeoutId);
  }, [copied]);

  return (
    <button type="button" className="copy-code-button" onClick={onCopy} aria-live="polite">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {copied ? (
          <path fill="none" stroke="currentColor" strokeWidth="2" d="m5 12.5 4.5 4.5L19 7.5" />
        ) : (
          <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M9 9h10v12H9zM5 15V3h10" />
        )}
      </svg>
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
