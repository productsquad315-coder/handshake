import fs from "node:fs";
import path from "node:path";
import { Day } from "./schema";

const DAYS_DIR = path.join(process.cwd(), "content", "days");

/** Reads and validates every day file. Throws on invalid content, so a bad file fails the build. */
export function loadAllDays(dir = DAYS_DIR): Day[] {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const raw = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      const parsed = Day.safeParse(raw);
      if (!parsed.success) {
        throw new Error(`Invalid content in ${f}:\n${parsed.error.message}`);
      }
      if (parsed.data.id !== f.replace(/\.json$/, "")) {
        throw new Error(`${f}: id "${parsed.data.id}" must match the file name`);
      }
      return parsed.data;
    });
}

/** Only approved days ship, unless INCLUDE_DRAFTS=1 (preview builds, clearly marked). */
export function publishedDays(includeDrafts = process.env.INCLUDE_DRAFTS === "1"): Day[] {
  return loadAllDays()
    .filter((d) => includeDrafts || d.status === "approved")
    .sort((a, b) => a.week - b.week || a.day - b.day);
}
