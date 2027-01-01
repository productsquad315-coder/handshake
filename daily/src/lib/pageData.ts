import type { Day, DayTrack } from "./schema";
import { flattenDay, isScreen } from "./flatten";
import { screenText } from "./time";

export type DeckDay = { dayId: string; skill: string; track: DayTrack; cards: { front: string; back: string }[] };

export function deckDays(days: Day[]): DeckDay[] {
  return days.map((d) => ({ dayId: d.id, skill: d.skill, track: d.track, cards: d.cards }));
}

export type ScreenRef = { skill: string; track: DayTrack; section: string; text: string };

/** Text of every screen, keyed `${dayId}:${index}`, so saved items can be shown outside the lesson. */
export function screenIndex(days: Day[]): Record<string, ScreenRef> {
  const out: Record<string, ScreenRef> = {};
  for (const d of days)
    for (const it of flattenDay(d))
      if (isScreen(it)) out[`${d.id}:${it.index}`] = { skill: d.skill, track: d.track, section: it.sectionTitle, text: screenText(it.screen) };
  return out;
}
