// Renders the app icon to PNG with the pre-installed Chromium. Run once: node scripts/make-icons.mjs
import { chromium } from "playwright";
const html = (size) => `<html><body style="margin:0"><div style="width:${size}px;height:${size}px;background:#111113;display:flex;align-items:center;justify-content:center;">
<div style="display:flex;gap:${size * 0.035}px;align-items:flex-end;height:${size * 0.42}px">
${["#ff8a4c", "#6ea8ff", "#ff7ab6", "#74c97a", "#b39bff"].map((c, i) => `<div style="width:${size * 0.075}px;height:${(0.45 + i * 0.13) * size * 0.42}px;background:${c};border-radius:${size * 0.02}px"></div>`).join("")}
</div></div></body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(html(size));
  await page.screenshot({ path: `public/icons/icon-${size}.png` });
}
await browser.close();
console.log("icons written");
