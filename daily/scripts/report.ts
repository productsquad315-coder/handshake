import { loadAllDays } from "../src/lib/content";
import { readingMinutes, sectionMinutes, screenWords } from "../src/lib/time";
for (const d of loadAllDays()) {
  console.log(d.id, d.status);
  for (const s of d.sections) {
    const maxW = Math.max(...s.screens.map(screenWords));
    console.log(`  ${s.level.padEnd(6)} ${s.type.padEnd(9)} planned ${String(s.minutes).padStart(2)}  counted ${sectionMinutes(s).toFixed(1).padStart(5)}  reading ${readingMinutes(s).toFixed(1)}  screens ${s.screens.length}  maxWords ${maxW}`);
  }
}
