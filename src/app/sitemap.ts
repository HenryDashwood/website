import { getAllContent, getAllTopics } from "@/lib/content";

export default async function sitemap() {
  const [items, topics] = await Promise.all([getAllContent(), getAllTopics()]);

  const links = [
    {
      url: process.env.WEBSITE_URL,
      lastModified: new Date(),
    },
    {
      url: `${process.env.WEBSITE_URL}/projects`,
      lastModified: new Date(),
    },
    ...items.map((item) => {
      const date = item.published ?? item.created;
      return {
        url: `${process.env.WEBSITE_URL}${item.href}`,
        lastModified: date ? new Date(date) : new Date(),
      };
    }),
    ...topics.map((topic) => ({
      url: `${process.env.WEBSITE_URL}/research/${topic.slug}`,
      lastModified: new Date(),
    })),
  ];
  return links;
}
