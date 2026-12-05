import RSS from "rss";

import { getAllPosts, readContentSource } from "@/lib/content";
import { MdxToFeedHtml } from "@/lib/feedHtml";

const siteUrl = (process.env.WEBSITE_URL || "").replace(/\/$/, "");

const feedOptions = {
  title: "Henry Dashwood",
  description: "The RSS feed of henrydashwood.com",
  feed_url: `${siteUrl}/feed.xml`,
  site_url: siteUrl,
  // Readers that show a feed as a show need artwork, and fall back to a
  // placeholder without it. Square, because that is the shape they all assume.
  image_url: `${siteUrl}/api/og?shape=square&title=Henry+Dashwood`,
  language: "en-gb",
};

export async function GET() {
  const posts = await getAllPosts();
  const latestPublished = posts[0]?.published;

  const feed = new RSS({
    ...feedOptions,
    ...(latestPublished ? { pubDate: latestPublished } : {}),
  });

  for (const post of posts) {
    const postUrl = `${siteUrl}${post.href}`;
    const source = readContentSource(post.slug);
    const htmlContent = source ? await MdxToFeedHtml(source, { siteUrl, postUrl }) : "";
    const summary = post.description?.trim() ?? "";

    feed.item({
      title: post.title,
      description: summary || htmlContent,
      url: postUrl,
      ...(post.feedGuid ? { guid: `${siteUrl}${post.feedGuid}` } : {}),
      date: post.published,
      author: "Henry Dashwood",
      categories: post.tags.length > 0 ? post.tags : undefined,
      custom_elements: [{ "content:encoded": { _cdata: htmlContent } }],
    });
  }

  return new Response(feed.xml({ indent: true }), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
