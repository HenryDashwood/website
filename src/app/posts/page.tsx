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
    <div className="lg:max-w-[1040px]!">
      <div className="max-w-[800px]">
        <h1 className="mb-8!">Blog Posts</h1>

        {years.map((year) => (
          <section key={year} className="mb-10">
            <h2 className="mt-0! mb-2.5! border-0! text-[1.45rem]! leading-none! tabular-nums">{year}</h2>
            <ul className="m-0 list-none! divide-y divide-foreground/10 border-y border-foreground/10 pl-0!">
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
      </div>
    </div>
  );
}

export default PostList;
