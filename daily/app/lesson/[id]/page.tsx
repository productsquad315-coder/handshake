import { notFound } from "next/navigation";
import LessonPlayer from "@/components/LessonPlayer";
import { publishedDays } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  const days = publishedDays();
  // Static export needs at least one path; "none" renders a not-found page.
  return days.length ? days.map((d) => ({ id: d.id })) : [{ id: "none" }];
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const day = publishedDays().find((d) => d.id === id);
  if (!day) notFound();
  return <LessonPlayer day={day} />;
}
