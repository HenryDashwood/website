import ResearchOutline from "@/components/ResearchOutline";
import { ResearchNavNode } from "@/lib/content";

export default function ResearchTopicPage({ node }: { node: ResearchNavNode }) {
  return (
    <div className="lg:max-w-[1040px]!">
      <div className="max-w-[800px]">
        <h1>{node.title}</h1>
        <div className="-mt-2 mb-6 flex flex-wrap items-center gap-x-2 font-mallory-book text-sm text-text-muted">
          <span>
            {node.count} {node.count === 1 ? "note" : "notes"}
          </span>
        </div>

        <ResearchOutline nodes={node.children} />
      </div>
    </div>
  );
}
