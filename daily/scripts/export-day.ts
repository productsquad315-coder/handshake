// Writes a readable Markdown version of a day, for review: npx tsx scripts/export-day.ts w1-d1
import fs from "node:fs";
import { loadAllDays } from "../src/lib/content";
import { levelMinutes, sectionMinutes } from "../src/lib/time";
import type { Screen } from "../src/lib/schema";

const id = process.argv[2] ?? "w1-d1";
const day = loadAllDays().find((d) => d.id === id);
if (!day) throw new Error(`No day ${id}`);

const L: string[] = [];
const m = (n: number) => `${Math.round(n)} min`;
L.push(`# ${day.id}: ${day.skill}`, "");
L.push(`Status: **${day.status}**. Generated from \`content/days/${day.id}.json\`. Don't edit this file; edit the JSON.`, "");
L.push(`Estimated time (200 words a minute for reading): Core ${m(levelMinutes(day, "core"))}, Deep ${m(levelMinutes(day, "deep"))}, Master ${m(levelMinutes(day, "master"))}.`, "");
L.push(`**Use it:** ${day.useIt}`, "");

function screen(s: Screen): string[] {
  switch (s.kind) {
    case "hook": return [`> **Hook:** ${s.body}`];
    case "text": return [s.heading ? `**${s.heading}.** ${s.body}` : s.body];
    case "source": return [`*${s.body}*`];
    case "script": return [`**${s.heading}** (say this)`, ...s.lines.map((l) => `- ${l}`), ...(s.note ? [`*${s.note}*`] : [])];
    case "swap": return [`${s.heading ? `**${s.heading}.** ` : ""}Instead of ${s.bad} → ask ${s.good}`];
    case "drill": return [
      `**Drill (practice, invented people).** ${s.situation}`,
      ...s.options.map((o, i) => `${i + 1}. ${o.best ? "✅ " : ""}${o.text}\n   - Reaction: ${o.reaction}\n   - Why: ${o.why}`),
    ];
    case "branch": {
      const out = [`**Branching conversation (practice, invented people).** ${s.setup}`, ""];
      for (const n of s.nodes) {
        out.push(`- **${n.id}:** ${n.line}`);
        for (const c of n.choices) out.push(`  - ${c.text} → *${c.next}*${c.why ? ` (${c.why})` : ""}`);
      }
      for (const e of s.endings) out.push(`- **${e.id}** ${e.good ? "✅" : "❌"} ${e.title}: ${e.body}`);
      return out;
    }
    case "record": return [`**Record (practice).** ${s.prompt}`, `- Model answer: ${s.modelAnswer}`, ...s.checklist.map((c) => `- [ ] ${c}`)];
    case "task": return [`**${s.heading}.** ${s.body}`, ...(s.steps ?? []).map((x, i) => `${i + 1}. ${x}`), ...(s.link ? [`Link: ${s.link.url}`] : [])];
    case "reflect": return [`**${s.heading}**`, ...s.prompts.map((p) => `- ${p}`)];
    case "sort": return [`**Sort (practice).** ${s.statement} → **${s.categories[s.answer]}**. ${s.why}`];
    case "rewrite": return [`**Rewrite out loud (practice).** ${s.bad} → model: ${s.model}${s.note ? ` (${s.note})` : ""}`];
  }
}

let n = 0;
for (const sec of day.sections) {
  L.push(`## ${sec.level.toUpperCase()} · ${sec.title} (${m(sectionMinutes(sec))}; planned ${sec.minutes})`, "");
  for (const s of sec.screens) {
    n++;
    const lines = screen(s);
    L.push(`${n}. ${lines[0]}`, ...lines.slice(1).map((x) => "   " + x.replace(/\n/g, "\n   ")), "");
  }
}
L.push("## Review cards", "", ...day.cards.map((c) => `- **Q:** ${c.front}  \n  **A:** ${c.back}`), "");
L.push("## Sources (all opened and checked)", "", ...day.sources.map((s) => `- [${s.title}](${s.url}), ${s.author}. Checked ${s.checkedOn}. Where: ${s.location}.${s.note ? ` ${s.note}` : ""}`), "");
L.push("## UNVERIFIED", "", ...day.unverified.map((u) => `- ${u}`), "");
fs.mkdirSync("content/review", { recursive: true });
fs.writeFileSync(`content/review/${day.id}.md`, L.join("\n"));
console.log(`wrote content/review/${day.id}.md`);
