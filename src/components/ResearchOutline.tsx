import Link from "next/link";

import type { ResearchNavNode } from "@/lib/content";

function NoteRow({ node }: { node: ResearchNavNode }) {
  return (
    <div className="py-1">
      <Link href={node.href}>{node.title}</Link>
    </div>
  );
}

function OutlineNodes({ nodes, depth }: { nodes: ResearchNavNode[]; depth: number }) {
  return (
    <ul className={`m-0 list-none! ${depth > 0 ? "ml-1.5 border-l border-black/15 pl-4!" : "pl-0!"}`}>
      {nodes.map((node) => (
        <li key={node.slug}>
          {node.kind === "folder" ? (
            <>
              <div className="flex items-baseline gap-2 py-1.5">
                <span className={`font-semibold ${depth === 0 ? "font-arizona-flare text-2xl" : "text-lg"}`}>
                  {node.title}
                </span>
                <span className="font-mallory-book text-sm text-text-muted">
                  {node.count} {node.count === 1 ? "note" : "notes"}
                </span>
              </div>
              <OutlineNodes nodes={node.children} depth={depth + 1} />
            </>
          ) : (
            <>
              <NoteRow node={node} />
              {node.children.length > 0 && <OutlineNodes nodes={node.children} depth={depth + 1} />}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Every folder and note beneath a point in the hierarchy. */
export default function ResearchOutline({ nodes }: { nodes: ResearchNavNode[] }) {
  return <OutlineNodes nodes={nodes} depth={0} />;
}
