import { addDays, daysBetween, localDay } from "./dates";
import type { DayState } from "./storage";
import type { DayTrack, Track } from "./schema";

/** The follow-up shows on a later calendar day than the "Use it" tap, until answered or dropped. */
export function followUpDue(s: DayState, now: Date): boolean {
  if (!s.useIt || !s.useItAt) return false;
  const today = localDay(now);
  if (localDay(s.useItAt) >= today) return false;
  const f = s.followUp;
  if (!f) return true;
  if (f.status === "tried" || f.status === "dropped") return false;
  return !f.snoozeUntil || today >= f.snoozeUntil;
}

export function snoozeUntilTomorrow(now: Date): string {
  return addDays(localDay(now), 1);
}

export type Outcome = "worked" | "mixed" | "didnt";

export type UseRecord = {
  id: string;
  dayId: string;
  skill: string;
  track: DayTrack;
  at: string;
  outcome: Outcome;
  whatHappened: string;
};

export const OUTCOME_LABEL: Record<Outcome, string> = { worked: "Worked", mixed: "Mixed", didnt: "Didn't work" };

/**
 * Days with Core finished, and the current run. A single missed day doesn't
 * break the run; two missed days in a row do.
 */
export function runStats(states: DayState[], now: Date): { daysDone: number; run: number } {
  const days = [...new Set(states.filter((s) => s.coreDoneAt).map((s) => localDay(s.coreDoneAt!)))].sort();
  if (!days.length) return { daysDone: 0, run: 0 };
  const today = localDay(now);
  let run = 0;
  let last = today;
  for (let i = days.length - 1; i >= 0; i--) {
    const gap = daysBetween(days[i], last);
    if (gap > 2) break;
    run++;
    last = days[i];
  }
  return { daysDone: states.filter((s) => s.coreDoneAt).length, run };
}

export type NoteRecord = {
  id: string;
  track: Track | "";
  source: string;
  idea: string;
  where: string;
  happened: string;
  createdAt: string;
  updatedAt: string;
};

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
