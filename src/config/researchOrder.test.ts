import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { RESEARCH_ORDER, sortResearchItems } from "./researchOrder";

const RESEARCH_ROOT = path.join(process.cwd(), "src/app/research");

test("every configured RESEARCH_ORDER folder and entry exists on disk with no duplicates", () => {
  for (const [parentSlug, entries] of Object.entries(RESEARCH_ORDER)) {
    const parentDir = parentSlug ? path.join(RESEARCH_ROOT, ...parentSlug.split("/")) : RESEARCH_ROOT;
    assert.ok(
      existsSync(parentDir) && statSync(parentDir).isDirectory(),
      `Configured research folder "${parentSlug}" does not exist at ${parentDir}`
    );

    const seen = new Set<string>();
    for (const entry of entries) {
      assert.ok(!seen.has(entry), `Duplicate entry "${entry}" in RESEARCH_ORDER["${parentSlug}"]`);
      seen.add(entry);

      const asFile = path.join(parentDir, `${entry}.mdx`);
      const asDir = path.join(parentDir, entry);
      assert.ok(
        existsSync(asFile) || (existsSync(asDir) && statSync(asDir).isDirectory()),
        `Configured entry "${entry}" under "${parentSlug}" matches neither ${asFile} nor ${asDir}`
      );
    }
  }
});

test("sortResearchItems honours configured order including interleaved folders and notes", () => {
  const items = [
    { name: "attention", title: "Attention", kind: "folder" as const },
    { name: "embeddings", title: "Embeddings", kind: "note" as const },
    { name: "tokenisation", title: "Tokenisation", kind: "folder" as const },
    { name: "unlisted-note", title: "Alpha Note", kind: "note" as const },
    { name: "unlisted-folder", title: "Zeta Folder", kind: "folder" as const },
  ];

  const sorted = sortResearchItems("AI", items, {
    AI: ["tokenisation", "embeddings", "attention"],
  });

  assert.deepEqual(
    sorted.map((item) => item.name),
    ["tokenisation", "embeddings", "attention", "unlisted-folder", "unlisted-note"]
  );
});

test("sortResearchItems falls back to folders first then alphabetical when unconfigured", () => {
  const items = [
    { name: "b-note", title: "Beta", kind: "note" as const },
    { name: "a-note", title: "Alpha", kind: "note" as const },
    { name: "z-folder", title: "Zeta", kind: "folder" as const },
    { name: "c-folder", title: "Gamma", kind: "folder" as const },
  ];

  const sorted = sortResearchItems("unknown-topic", items, {});

  assert.deepEqual(
    sorted.map((item) => item.name),
    ["c-folder", "z-folder", "a-note", "b-note"]
  );
});
