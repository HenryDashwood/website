import type { Metadata } from "next";

import Date from "@/components/Date";
import ListRow from "@/components/ListRow";
import { getAllPosts } from "@/lib/content";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Blog Posts",
  description: "Blog Posts",
  openGraph: {
    images: [
      {
        url: `${process.env.WEBSITE_URL}/api/og?title=Blog%20Posts`,
      },
    ],
  },
};

async function PostList() {
  const posts = await getAllPosts();
  const years = [...new Set(posts.map((p) => p.published.slice(0, 4)))];

  return (
    <>
      <h1>Blog Posts</h1>
      <p className="mb-8 text-text-muted">
        Finished pieces, published once. Ongoing notes and topic folders are in the sidebar.
      </p>

      {years.map((year) => (
        <section key={year} className="mb-8 max-w-3xl">
          <h2 className="mt-0! mb-1! border-0! font-mallory-book! text-xs! font-semibold tracking-wider text-text-muted uppercase">
            {year}
          </h2>
          <ul className="m-0 list-none! divide-y divide-black/10 border-y border-black/10 pl-0!">
            {posts
              .filter((p) => p.published.startsWith(year))
              .map((post) => (
                <ListRow
                  key={post.slug}
                  href={post.href}
                  title={post.title}
                  meta={post.tags.join(", ")}
                  date={<Date dateString={post.published} />}
                />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export default PostList;
