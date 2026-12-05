import { Metadata } from "next";
import { notFound } from "next/navigation";

import ContentPage from "@/components/ContentPage";
import ResearchTopicPage from "@/components/ResearchTopicPage";
import { getAllResearchItems, getAllTopics, getNavNode, getResearchItem } from "@/lib/content";

export const revalidate = 3600;
export const dynamicParams = false;

interface PageProps {
  params: Promise<{ slug: string[] }>;
}

export async function generateStaticParams() {
  const [items, topics] = await Promise.all([getAllResearchItems(), getAllTopics()]);
  const paths = new Map<string, string[]>();
  for (const entry of [...items, ...topics]) paths.set(entry.slug, entry.path);
  return [...paths.values()].map((slug) => ({ slug }));
}

async function resolve(slug: string[]) {
  const slugPath = slug.map(decodeURIComponent).join("/");
  const item = await getResearchItem(slugPath);
  if (item) return { item, topic: null };
  const topic = await getNavNode(slugPath);
  if (topic && topic.kind === "folder") return { item: null, topic };
  return null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolve(slug);
  if (!resolved) return { title: "Not Found" };

  const entry = resolved.item ?? resolved.topic!;
  const ogTitle = resolved.item?.ogTitle ?? entry.title;
  return {
    title: entry.title,
    description: resolved.item?.description ?? undefined,
    openGraph: {
      images: [{ url: `${process.env.WEBSITE_URL}/api/og?title=${encodeURIComponent(ogTitle)}` }],
    },
  };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const resolved = await resolve(slug);
  if (!resolved) notFound();

  return resolved.item ? <ContentPage item={resolved.item} /> : <ResearchTopicPage node={resolved.topic!} />;
}
