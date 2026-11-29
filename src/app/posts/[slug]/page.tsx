import { Metadata } from "next";
import { notFound } from "next/navigation";

import PostPage from "@/components/PostPage";
import { getAllPosts, getPost } from "@/lib/posts";

export const revalidate = 3600;
export const dynamicParams = false;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const posts = await getAllPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(decodeURIComponent(slug));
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
  const post = await getPost(decodeURIComponent(slug));
  if (!post) notFound();

  return <PostPage post={post} />;
}
