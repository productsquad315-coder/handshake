import type { Day } from "./schema";
import { levelMinutes } from "./time";

export type DaySummary = {
  id: string;
  week: number;
  day: number;
  track: Day["track"];
  skill: string;
  hook: string;
  useIt: string;
  status: Day["status"];
  screens: number;
  minutes: { core: number; deep: number; master: number };
};

export function summarise(d: Day): DaySummary {
  return {
    id: d.id,
    week: d.week,
    day: d.day,
    track: d.track,
    skill: d.skill,
    hook: d.hook,
    useIt: d.useIt,
    status: d.status,
    screens: d.sections.reduce((n, s) => n + s.screens.length, 0),
    minutes: { core: levelMinutes(d, "core"), deep: levelMinutes(d, "deep"), master: levelMinutes(d, "master") },
  };
}
