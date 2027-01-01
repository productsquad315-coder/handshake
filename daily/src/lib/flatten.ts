import type { Day, Level, Screen, Section } from "./schema";
import { sectionMinutes } from "./time";

export type FlatScreen = {
  index: number;
  sectionIndex: number;
  sectionTitle: string;
  sectionType: Section["type"];
  level: Level;
  screen: Screen;
  /** Estimated minutes this screen takes: its section's minutes split evenly. */
  minutes: number;
};

export type Item = FlatScreen | { index: number; kind: "core-done"; level: "core" } | { index: number; kind: "day-done"; level: Level };

/** Flattens a day into one ordered list of screens, with a "Core done" marker after the last core screen and a final "done" screen. */
export function flattenDay(day: Day): Item[] {
  const items: Item[] = [];
  day.sections.forEach((section, sectionIndex) => {
    const per = sectionMinutes(section) / section.screens.length;
    section.screens.forEach((screen) => {
      items.push({
        index: items.length,
        sectionIndex,
        sectionTitle: section.title,
        sectionType: section.type,
        level: section.level,
        screen,
        minutes: per,
      });
    });
    const next = day.sections[sectionIndex + 1];
    if (section.level === "core" && (!next || next.level !== "core")) {
      items.push({ index: items.length, kind: "core-done", level: "core" });
    }
  });
  const lastLevel = day.sections[day.sections.length - 1].level;
  items.push({ index: items.length, kind: "day-done", level: lastLevel });
  return items;
}

export function isScreen(item: Item): item is FlatScreen {
  return "screen" in item;
}

/** Minutes left in the current level, from this item onward. */
export function minutesLeftInLevel(items: Item[], index: number): number {
  const here = items[index];
  if (!here) return 0;
  let total = 0;
  for (let i = index; i < items.length; i++) {
    const it = items[i];
    if (it.level !== here.level) break;
    if (isScreen(it)) total += it.minutes;
  }
  return total;
}

export function coreDoneIndex(items: Item[]): number {
  return items.findIndex((i) => "kind" in i && i.kind === "core-done");
}

/** Progress segments: one per section, for the segmented bar. */
export function sectionSegments(items: Item[]): { sectionIndex: number; start: number; end: number; level: Level }[] {
  const segs: { sectionIndex: number; start: number; end: number; level: Level }[] = [];
  for (const it of items) {
    if (!isScreen(it)) continue;
    const last = segs[segs.length - 1];
    if (last && last.sectionIndex === it.sectionIndex) last.end = it.index;
    else segs.push({ sectionIndex: it.sectionIndex, start: it.index, end: it.index, level: it.level });
  }
  return segs;
}
