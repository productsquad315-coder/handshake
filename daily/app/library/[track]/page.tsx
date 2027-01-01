import FeedView from "@/components/FeedView";
import { publishedDays } from "@/lib/content";
import { feedPosts } from "@/lib/feed";
import { TRACKS, type Track } from "@/lib/schema";

export const dynamicParams = false;

export function generateStaticParams() {
  return TRACKS.map((track) => ({ track }));
}

export default async function Page({ params }: { params: Promise<{ track: string }> }) {
  const { track } = await params;
  return <FeedView track={track as Track} posts={feedPosts(publishedDays(), track as Track)} todayHref="/" />;
}
