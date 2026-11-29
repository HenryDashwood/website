import { getAllPosts } from "@/lib/posts";
import { getAllNotes, getAllTopics } from "@/lib/research";

export default async function sitemap() {
  const [posts, notes, topics] = await Promise.all([getAllPosts(), getAllNotes(), getAllTopics()]);

  const links = [
    {
      url: process.env.WEBSITE_URL,
      lastModified: new Date(),
    },
    ...posts.map((post) => ({
      url: `${process.env.WEBSITE_URL}/posts/${post.slug}`,
      lastModified: post.published,
    })),
    ...notes.map((note) => ({
      url: `${process.env.WEBSITE_URL}/research/${note.slug}`,
      lastModified: note.created ? new Date(note.created) : new Date(),
    })),
    ...topics.map((topic) => ({
      url: `${process.env.WEBSITE_URL}/research/${topic.slug}`,
      lastModified: new Date(),
    })),
  ];
  return links;
}
