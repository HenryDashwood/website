import ResearchBreadcrumbs from "@/components/ResearchBreadcrumbs";
import ResearchOutline from "@/components/ResearchOutline";
import { ResearchNavNode } from "@/lib/content";

export default function ResearchTopicPage({ node }: { node: ResearchNavNode }) {
  const parentPath = node.slug.split("/").slice(0, -1);

  return (
    <>
      <h1>{node.title}</h1>
      <div className="-mt-2 mb-6 flex flex-wrap items-center gap-x-2 font-mallory-book text-sm text-text-muted">
        {parentPath.length > 0 && (
          <>
            <ResearchBreadcrumbs path={parentPath} />
            <span aria-hidden="true">·</span>
          </>
        )}
        <span>
          {node.count} {node.count === 1 ? "note" : "notes"}
        </span>
      </div>

      <ResearchOutline nodes={node.children} />
    </>
  );
}
