import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { followUpDue, runStats } from "@/lib/habit";
import { emptyDayState, type DayState } from "@/lib/storage";
import { grade, isDue, missingReviews, newReview } from "@/lib/reviews";
import { Rating } from "ts-fsrs";
import { feedPosts, pickBatch, FEED_BATCH } from "@/lib/feed";
import { loadAllDays } from "@/lib/content";
import { addDays, daysBetween, localDay } from "@/lib/dates";

const at = (s: string) => new Date(s);

describe("follow-up", () => {
  const base = { ...emptyDayState("w1-d1"), useIt: true, useItAt: "2027-01-05T09:00:00" };

  it("waits until the next calendar day", () => {
    expect(followUpDue(base, at("2027-01-05T23:00:00"))).toBe(false);
    expect(followUpDue(base, at("2027-01-06T07:00:00"))).toBe(true);
  });
  it("doesn't appear without Use it", () => {
    expect(followUpDue({ ...base, useIt: false }, at("2027-01-07T07:00:00"))).toBe(false);
  });
  it("stops once answered or dropped", () => {
    expect(followUpDue({ ...base, followUp: { status: "tried", at: "x" } }, at("2027-01-07T07:00:00"))).toBe(false);
    expect(followUpDue({ ...base, followUp: { status: "dropped", at: "x" } }, at("2027-01-07T07:00:00"))).toBe(false);
  });
  it("'not yet' comes back the next day", () => {
    const s: DayState = { ...base, followUp: { status: "snoozed", at: "x", snoozeUntil: "2027-01-07" } };
    expect(followUpDue(s, at("2027-01-06T20:00:00"))).toBe(false);
    expect(followUpDue(s, at("2027-01-07T06:00:00"))).toBe(true);
  });
});

describe("run", () => {
  const done = (dayId: string, d: string): DayState => ({ ...emptyDayState(dayId), coreDoneAt: `${d}T10:00:00` });
  it("survives one missed day, not two", () => {
    const st = [done("a", "2027-01-01"), done("b", "2027-01-02"), done("c", "2027-01-04"), done("d", "2027-01-05")];
    expect(runStats(st, at("2027-01-05T20:00:00"))).toEqual({ daysDone: 4, run: 4 });
    expect(runStats(st, at("2027-01-07T20:00:00")).run).toBe(4); // one missed day so far
    expect(runStats(st, at("2027-01-08T20:00:00")).run).toBe(0); // two missed days
    const gap = [done("a", "2027-01-01"), done("b", "2027-01-04")];
    expect(runStats(gap, at("2027-01-04T20:00:00")).run).toBe(1);
  });
  it("is zero with nothing done", () => expect(runStats([], new Date())).toEqual({ daysDone: 0, run: 0 }));
});

describe("dates", () => {
  it("does calendar arithmetic", () => {
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(daysBetween("2027-02-27", "2027-03-01")).toBe(2);
    expect(localDay(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  });
});

describe("reviews", () => {
  const now = at("2027-01-05T10:00:00Z");
  it("adds a day's cards once, after Core", () => {
    const add = missingReviews([{ dayId: "w1-d1", cardCount: 5 }], [], now);
    expect(add).toHaveLength(5);
    expect(missingReviews([{ dayId: "w1-d1", cardCount: 5 }], add, now)).toHaveLength(0);
    expect(add.every((r) => isDue(r, now))).toBe(true);
  });
  it("schedules Easy further out than Again", () => {
    const r = newReview("w1-d1", 0, now);
    const again = grade(r, Rating.Again, now);
    const easy = grade(r, Rating.Easy, now);
    expect(new Date(easy.card.due).getTime()).toBeGreaterThan(new Date(again.card.due).getTime());
    expect(isDue(easy, now)).toBe(false);
    // Survives a JSON round trip (backup).
    const copy = JSON.parse(JSON.stringify(easy));
    expect(grade(copy, Rating.Good, new Date(easy.card.due)).card.reps).toBe(2);
  });
});

describe("feed", () => {
  const days = loadAllDays();
  const posts = feedPosts(days, "sales");
  it("cuts posts from lessons, one idea each, with lesson keys", () => {
    expect(posts.length).toBeGreaterThan(FEED_BATCH);
    expect(posts[0].screen.kind).toBe("hook");
    expect(new Set(posts.map((p) => p.id)).size).toBe(posts.length);
    expect(posts.some((p) => ["task", "reflect", "branch", "record"].includes(p.screen.kind))).toBe(false);
  });
  it("has nothing for tracks with no lessons", () => {
    expect(feedPosts(days.filter((d) => d.track !== "ai"), "ai")).toEqual([]);
  });
  it("gives a fixed batch, unseen first, then the ones seen longest ago", () => {
    const b1 = pickBatch(posts, {});
    expect(b1).toHaveLength(FEED_BATCH);
    const seen = Object.fromEntries(b1.map((p, i) => [p.id, `2027-01-01T00:00:0${i}`]));
    const b2 = pickBatch(posts, seen);
    expect(b2.some((p) => seen[p.id] && b2.indexOf(p) < posts.length - FEED_BATCH)).toBe(false);
    expect(b2[0].id).not.toBe(b1[0].id);
    const all = Object.fromEntries(posts.map((p, i) => [p.id, `2027-01-02T00:00:${String(i).padStart(2, "0")}`]));
    expect(pickBatch(posts, all)[0].id).toBe(posts[0].id);
  });
});
