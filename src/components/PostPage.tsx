import Date from "@/components/Date";
import NavContentWrapper from "@/components/NavContentWrapper";
import { importPost, Post } from "@/lib/posts";

export default async function PostPage({ post }: { post: Post }) {
  const { default: Markdown } = await importPost(post.slug);

  return (
    <NavContentWrapper>
      <h1>{post.title}</h1>
      <div className="pb-4">
        <Date dateString={post.published} />
      </div>
      <Markdown />
      {post.tags.length > 0 && (
        <div className="font-mallory-book text-text-muted">
          <p>Tags: {post.tags.join(", ")}</p>
        </div>
      )}
    </NavContentWrapper>
  );
}
