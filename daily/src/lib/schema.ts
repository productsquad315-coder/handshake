import { z } from "zod";

export const TRACKS = ["sales", "communication", "eq", "street", "ai"] as const;
/** Day tracks: the five skills, plus "mixed" for Saturday simulations and Sunday reviews. */
export const DAY_TRACKS = [...TRACKS, "mixed"] as const;
export const DAY_KINDS = ["skill", "simulation", "review"] as const;
export const LEVELS = ["core", "deep", "master"] as const;
export const STATUSES = ["draft", "source-checked", "approved"] as const;

export const SECTION_TYPES = [
  "story", // 1. True story, told in full
  "idea", // 2. The idea and why it works
  "technique", // 3. The technique, with exact scripts
  "practice", // Core warm-up practice (sort and rewrite)
  "drills", // 4. Five drills
  "case", // 5. Second case, different industry
  "failure", // 6. When it fails or backfires
  "branch", // 7. Branching conversation
  "record", // 8. Record, replay, compare
  "book", // 9. Book chapter, read outside the app
  "build", // 10. Course lesson or hands-on AI build
  "use", // 11. Use the skill with a real person
  "reflect", // 12. Write down what happened
] as const;

const text = z.string().trim().min(1);

export const DrillOption = z.object({
  text,
  reaction: text,
  why: text,
  best: z.boolean(),
});

export const BranchChoice = z.object({
  text,
  next: text,
  why: text.optional(),
});

export const BranchNode = z.object({
  id: text,
  line: text,
  choices: z.array(BranchChoice).min(1),
});

export const BranchEnding = z.object({
  id: text,
  title: text,
  body: text,
  good: z.boolean(),
});

export const Screen = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("hook"), body: text }),
  z.object({ kind: z.literal("text"), heading: text.optional(), body: text }),
  z.object({
    kind: z.literal("script"),
    heading: text,
    lines: z.array(text).min(1),
    note: text.optional(),
  }),
  z.object({
    kind: z.literal("swap"),
    heading: text.optional(),
    bad: text,
    good: text,
    note: text.optional(),
  }),
  z.object({
    kind: z.literal("drill"),
    practice: z.literal(true),
    situation: text,
    options: z
      .array(DrillOption)
      .min(2)
      .refine((o) => o.filter((x) => x.best).length === 1, "Exactly one option must be best"),
  }),
  z.object({
    kind: z.literal("branch"),
    practice: z.literal(true),
    setup: text,
    start: text,
    nodes: z.array(BranchNode).min(1),
    endings: z.array(BranchEnding).min(1),
  }),
  z.object({
    kind: z.literal("record"),
    practice: z.literal(true),
    prompt: text,
    modelAnswer: text,
    checklist: z.array(text).length(3),
  }),
  z.object({
    kind: z.literal("task"),
    heading: text,
    body: text,
    steps: z.array(text).optional(),
    link: z.object({ label: text, url: z.url() }).optional(),
  }),
  z.object({
    kind: z.literal("reflect"),
    heading: text,
    prompts: z.array(text).min(1),
  }),
  z.object({ kind: z.literal("source"), body: text }),
  z.object({
    kind: z.literal("sort"),
    practice: z.literal(true),
    statement: text,
    categories: z.array(text).min(2),
    answer: z.number().int().min(0),
    why: text,
  }),
  z.object({
    kind: z.literal("rewrite"),
    practice: z.literal(true),
    bad: text,
    model: text,
    note: text.optional(),
  }),
]).superRefine((s, ctx) => {
  if (s.kind === "sort" && s.answer >= s.categories.length) {
    ctx.addIssue({ code: "custom", path: ["answer"], message: "answer must index a category" });
  }
});

export const Section = z.object({
  type: z.enum(SECTION_TYPES),
  level: z.enum(LEVELS),
  title: text,
  /** Planned minutes. Reading screens are also timed at 200 wpm; see time.ts. */
  minutes: z.number().positive(),
  screens: z.array(Screen).min(1),
});

export const Source = z.object({
  id: text,
  title: text,
  author: text,
  url: z.url(),
  location: text,
  checkedOn: z.iso.date(),
  note: text.optional(),
});

export const Card = z.object({ front: text, back: text });

export const Day = z
  .object({
    id: z.string().regex(/^w\d+-d\d+$/),
    week: z.number().int().positive(),
    day: z.number().int().min(1).max(7),
    kind: z.enum(DAY_KINDS).default("skill"),
    track: z.enum(DAY_TRACKS),
    skill: text,
    hook: text,
    useIt: text,
    sections: z.array(Section).min(1),
    sources: z.array(Source),
    cards: z.array(Card).default([]),
    unverified: z.array(text).default([]),
    status: z.enum(STATUSES),
  })
  .superRefine((day, ctx) => {
    const order = LEVELS;
    let last = 0;
    day.sections.forEach((s, i) => {
      const idx = order.indexOf(s.level);
      if (idx < last) {
        ctx.addIssue({ code: "custom", path: ["sections", i, "level"], message: "Sections must run core, then deep, then master" });
      }
      last = idx;
    });
    if (day.kind === "skill" && day.sources.length === 0) {
      ctx.addIssue({ code: "custom", path: ["sources"], message: "A skill day needs at least one checked source" });
    }
    if ((day.kind === "skill") !== (day.track !== "mixed")) {
      ctx.addIssue({ code: "custom", path: ["track"], message: "Skill days use one of the five tracks; weekend days use mixed" });
    }
    if (!day.sections.some((s) => s.level === "core")) {
      ctx.addIssue({ code: "custom", path: ["sections"], message: "A day needs a core section" });
    }
  });

export type Day = z.infer<typeof Day>;
export type Section = z.infer<typeof Section>;
export type Screen = z.infer<typeof Screen>;
export type Source = z.infer<typeof Source>;
export type Track = (typeof TRACKS)[number];
export type DayTrack = (typeof DAY_TRACKS)[number];
export type DayKind = (typeof DAY_KINDS)[number];
export type Level = (typeof LEVELS)[number];
