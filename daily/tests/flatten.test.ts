import { describe, expect, it } from "vitest";
import { loadAllDays } from "@/lib/content";
import { coreDoneIndex, flattenDay, isScreen, minutesLeftInLevel, sectionSegments } from "@/lib/flatten";
import { countWords, levelMinutes, readingMinutes } from "@/lib/time";

const day = loadAllDays()[0];
const items = flattenDay(day);

describe("time", () => {
  it("counts words", () => {
    expect(countWords("  one two\nthree ")).toBe(3);
  });
  it("reads at 200 words a minute", () => {
    const sec = { ...day.sections[0], screens: [{ kind: "text" as const, body: Array(400).fill("w").join(" ") }] };
    expect(readingMinutes(sec)).toBe(2);
  });
  it("totals about 2 hours across all levels", () => {
    const total = levelMinutes(day, "core") + levelMinutes(day, "deep") + levelMinutes(day, "master");
    expect(total).toBeGreaterThan(90);
    expect(total).toBeLessThanOrEqual(125);
  });
});

describe("flattenDay", () => {
  it("puts a Core-done marker right after the last core screen", () => {
    const i = coreDoneIndex(items);
    expect(i).toBeGreaterThan(0);
    const before = items[i - 1];
    const after = items[i + 1];
    expect(isScreen(before) && before.level).toBe("core");
    expect(isScreen(after) && after.level).toBe("deep");
  });

  it("ends with a day-done screen", () => {
    const last = items[items.length - 1];
    expect("kind" in last && last.kind).toBe("day-done");
  });

  it("indexes are sequential", () => {
    items.forEach((it, i) => expect(it.index).toBe(i));
  });

  it("time left falls as you move through a level", () => {
    const start = minutesLeftInLevel(items, 0);
    const mid = minutesLeftInLevel(items, 10);
    expect(start).toBeCloseTo(levelMinutes(day, "core"), 5);
    expect(mid).toBeLessThan(start);
    expect(minutesLeftInLevel(items, coreDoneIndex(items))).toBe(0);
  });

  it("has one progress segment per section", () => {
    expect(sectionSegments(items)).toHaveLength(day.sections.length);
  });
});
