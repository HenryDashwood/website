import { Metadata } from "next";
import { notFound } from "next/navigation";

import ContentPage from "@/components/ContentPage";
import { getStandalonePost, getStandalonePosts } from "@/lib/content";

export const revalidate = 3600;
export const dynamicParams = false;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const posts = await getStandalonePosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getStandalonePost(decodeURIComponent(slug));
  if (!post) return { title: "Not Found" };

  return {
    title: post.title,
    description: post.description ?? undefined,
    openGraph: {
      images: [{ url: `${process.env.WEBSITE_URL}/api/og?title=${encodeURIComponent(post.ogTitle ?? post.title)}` }],
    },
  };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const post = await getStandalonePost(decodeURIComponent(slug));
  if (!post) notFound();

  return <ContentPage item={post} />;
}
