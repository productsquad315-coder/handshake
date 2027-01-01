import { describe, expect, it } from "vitest";
import { loadAllDays, publishedDays } from "@/lib/content";
import { Day } from "@/lib/schema";
import { levelMinutes, screenWords } from "@/lib/time";

const days = loadAllDays();
const READING = new Set(["hook", "text", "script", "swap", "source"]);
const MAX_WORDS = 42; // "about 40 words at most"

describe("content files", () => {
  it("all parse against the schema", () => {
    expect(days.length).toBeGreaterThan(0);
  });

  for (const day of days) {
    describe(day.id, () => {
      it("opens with the hook as its first screen", () => {
        const first = day.sections[0].screens[0];
        expect(first.kind).toBe("hook");
        expect(first.kind === "hook" && first.body).toBe(day.hook);
      });

      it(`keeps reading screens to about 40 words (max ${MAX_WORDS})`, () => {
        const long = day.sections.flatMap((s) =>
          s.screens.filter((x) => READING.has(x.kind) && screenWords(x) > MAX_WORDS).map((x) => `${s.title}: ${screenWords(x)} words`),
        );
        expect(long).toEqual([]);
      });

      it("has five drills in Core", () => {
        const drills = day.sections.filter((s) => s.level === "core").flatMap((s) => s.screens.filter((x) => x.kind === "drill"));
        expect(drills).toHaveLength(5);
      });

      it("Core fits in about 15 minutes", () => {
        expect(levelMinutes(day, "core")).toBeLessThanOrEqual(16);
      });

      it("every source was checked, and story/case sections cite one", () => {
        for (const s of day.sources) expect(s.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        for (const sec of day.sections.filter((x) => ["story", "case"].includes(x.type))) {
          expect(sec.screens.some((x) => x.kind === "source"), sec.title).toBe(true);
        }
      });

      it("branch endings and links are all reachable and valid", () => {
        for (const sec of day.sections) {
          for (const sc of sec.screens) {
            if (sc.kind !== "branch") continue;
            const ids = new Set([...sc.nodes.map((n) => n.id), ...sc.endings.map((e) => e.id)]);
            expect(ids.has(sc.start)).toBe(true);
            for (const n of sc.nodes) for (const c of n.choices) expect(ids.has(c.next), `${n.id} -> ${c.next}`).toBe(true);
            // Every ending reachable from start.
            const seen = new Set<string>();
            const stack = [sc.start];
            while (stack.length) {
              const id = stack.pop()!;
              if (seen.has(id)) continue;
              seen.add(id);
              sc.nodes.find((n) => n.id === id)?.choices.forEach((c) => stack.push(c.next));
            }
            for (const e of sc.endings) expect(seen.has(e.id), `ending ${e.id}`).toBe(true);
            expect(sc.endings.some((e) => e.good)).toBe(true);
          }
        }
      });
    });
  }
});

describe("schema rules", () => {
  const base = JSON.parse(JSON.stringify(days[0]));

  it("rejects a drill with two best answers", () => {
    const d = JSON.parse(JSON.stringify(base));
    const drill = d.sections.flatMap((s: { screens: { kind: string }[] }) => s.screens).find((x: { kind: string }) => x.kind === "drill");
    drill.options.forEach((o: { best: boolean }) => (o.best = true));
    expect(Day.safeParse(d).success).toBe(false);
  });

  it("rejects sections out of level order", () => {
    const d = JSON.parse(JSON.stringify(base));
    d.sections.reverse();
    expect(Day.safeParse(d).success).toBe(false);
  });

  it("rejects practice dialogue not labelled as practice", () => {
    const d = JSON.parse(JSON.stringify(base));
    const drill = d.sections.flatMap((s: { screens: { kind: string }[] }) => s.screens).find((x: { kind: string }) => x.kind === "drill");
    drill.practice = false;
    expect(Day.safeParse(d).success).toBe(false);
  });

  it("rejects a source without a checked date", () => {
    const d = JSON.parse(JSON.stringify(base));
    delete d.sources[0].checkedOn;
    expect(Day.safeParse(d).success).toBe(false);
  });
});

describe("publishing", () => {
  it("production ships only approved days", () => {
    const shipped = publishedDays(false);
    expect(shipped.every((d) => d.status === "approved")).toBe(true);
  });
  it("preview builds can include drafts", () => {
    expect(publishedDays(true).length).toBe(days.length);
  });
});
