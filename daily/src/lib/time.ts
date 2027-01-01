import type { Day, Level, Screen, Section } from "./schema";

export const WORDS_PER_MINUTE = 200;

export function countWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/** All visible text on a screen (the reading load). */
export function screenText(s: Screen): string {
  switch (s.kind) {
    case "hook":
    case "source":
      return s.body;
    case "text":
      return [s.heading, s.body].filter(Boolean).join(" ");
    case "script":
      return [s.heading, ...s.lines, s.note].filter(Boolean).join(" ");
    case "swap":
      return [s.heading, s.bad, s.good, s.note].filter(Boolean).join(" ");
    case "drill":
      return [s.situation, ...s.options.map((o) => o.text)].join(" ");
    case "branch":
      return s.setup;
    case "record":
      return s.prompt;
    case "task":
      return [s.heading, s.body, ...(s.steps ?? [])].join(" ");
    case "reflect":
      return [s.heading, ...s.prompts].join(" ");
    case "sort":
      return [s.statement, ...s.categories].join(" ");
    case "rewrite":
      return s.bad;
  }
}

/** Words the user reads before acting. Used to check the ~40-word rule. */
export function screenWords(s: Screen): number {
  return countWords(screenText(s));
}

export function readingMinutes(section: Section): number {
  const words = section.screens.reduce((n, s) => n + screenWords(s), 0);
  return words / WORDS_PER_MINUTE;
}

/** Interactive and outside-the-app sections use their planned minutes; reading sections use 200 wpm. */
const PLANNED_TYPES = new Set(["practice", "drills", "branch", "record", "book", "build", "use", "reflect"]);

export function sectionMinutes(section: Section): number {
  if (PLANNED_TYPES.has(section.type)) return section.minutes;
  return readingMinutes(section);
}

export function levelMinutes(day: Day, level: Level): number {
  return day.sections.filter((s) => s.level === level).reduce((n, s) => n + sectionMinutes(s), 0);
}
