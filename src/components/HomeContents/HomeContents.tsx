import { getResearchNav, getStandalonePosts } from "@/lib/content";

import HomeContentsClient from "./HomeContentsClient";

/** Standalone pages shown by name at the top of the contents rather than among the posts. */
const PAGE_SLUGS = ["weltanschauung", "books", "publications"];

/** Everything on the site, on the home page: pages, posts and every research topic. */
export default async function HomeContents() {
  const [research, standalone] = await Promise.all([getResearchNav(), getStandalonePosts()]);
  const pages = [
    { href: "/projects", title: "Projects" },
    ...PAGE_SLUGS.map((slug) => standalone.find((post) => post.slug === slug))
      .filter((post) => post !== undefined)
      .map(({ href, title }) => ({ href, title })),
  ];
  const posts = standalone
    .filter((post) => !PAGE_SLUGS.includes(post.slug))
    .map(({ href, title, published }) => ({ href, title, year: published.slice(0, 4) }));

  return <HomeContentsClient pages={pages} posts={posts} research={research} />;
}
