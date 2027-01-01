import type { Day, Screen, Track } from "./schema";
import { flattenDay, isScreen } from "./flatten";

/** Feed posts are cut from approved lessons. Kept small: one idea each. */
export type FeedPost = {
  id: string; // `${dayId}:${flatIndex}`, the same key the lesson uses for Save
  dayId: string;
  index: number;
  week: number;
  skill: string;
  track: Track;
  section: string;
  screen: Screen;
};

const POSTABLE = new Set(["hook", "script", "swap", "drill", "sort", "rewrite"]);

export function feedPosts(days: Day[], track: Track): FeedPost[] {
  const out: FeedPost[] = [];
  for (const day of days.filter((d) => d.track === track)) {
    for (const it of flattenDay(day)) {
      if (!isScreen(it)) continue;
      const s = it.screen;
      // Headline ideas (headed text in the idea and failure sections) also make good posts.
      const headedIdea = s.kind === "text" && !!s.heading && (it.sectionType === "idea" || it.sectionType === "failure");
      if (!POSTABLE.has(s.kind) && !headedIdea) continue;
      out.push({ id: `${day.id}:${it.index}`, dayId: day.id, index: it.index, week: day.week, skill: day.skill, track, section: it.sectionTitle, screen: s });
    }
  }
  return out;
}

export const FEED_BATCH = 10;

/**
 * One visit's batch: posts you haven't seen first, then the ones seen longest ago.
 * Fixed size, then the feed ends. There is no "load more".
 */
export function pickBatch(posts: FeedPost[], seen: Record<string, string>, size = FEED_BATCH): FeedPost[] {
  const unseen = posts.filter((p) => !seen[p.id]);
  const old = posts.filter((p) => seen[p.id]).sort((a, b) => seen[a.id].localeCompare(seen[b.id]));
  return [...unseen, ...old].slice(0, size);
}
