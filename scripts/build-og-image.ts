// Renders public/og-image.png (1200 by 630), the social share image, from the
// design tokens: the paper, the ink, the green app mark and the name in
// Epilogue (read from @fontsource-variable/epilogue). Flat fills, no gradient.
// The text is laid out by Chromium (Playwright), because the SVG renderer in
// sharp cannot read woff2 fonts.
// Usage: npx tsx scripts/build-og-image.ts
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { lightColors, oklchToHex } from "../src/theme/tokens";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const accent = oklchToHex(lightColors.accent);
const accentInk = oklchToHex(lightColors.accentInk);
const paper = oklchToHex(lightColors.paper);
const ink = oklchToHex(lightColors.ink);
const muted = oklchToHex(lightColors.muted);

const font = readFileSync(
  join(
    root,
    "node_modules/@fontsource-variable/epilogue/files/epilogue-latin-wght-normal.woff2"
  )
).toString("base64");

const mark =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="220" height="220">` +
  `<rect width="24" height="24" rx="6" fill="${accent}"/>` +
  `<rect x="5" y="5" width="7" height="7" rx="1" fill="${accentInk}"/>` +
  `<rect x="12" y="12" width="7" height="7" rx="1" fill="${accentInk}"/>` +
  `<rect x="12" y="5" width="7" height="7" rx="1" fill="${accentInk}" opacity="0.35"/>` +
  `<rect x="5" y="12" width="7" height="7" rx="1" fill="${accentInk}" opacity="0.35"/>` +
  `</svg>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Epilogue Variable";font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2")}
html,body{margin:0;width:1200px;height:630px;background:${paper};font-family:"Epilogue Variable",sans-serif}
main{display:flex;align-items:center;gap:72px;height:630px;padding:0 120px;box-sizing:border-box}
h1{margin:0;font-size:112px;line-height:1.05;font-weight:600;letter-spacing:-0.02em;color:${ink}}
p{margin:24px 0 0;font-size:40px;font-weight:400;color:${muted}}
</style></head><body><main>${mark}<div><h1>Open Chess</h1><p>Private chess training</p></div></main></body></html>`;

const main = async () => {
  // Playwright is not a project dependency (and has no types here).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let pw: any;
  try {
    pw = require("playwright");
  } catch {
    pw = require("playwright-core");
  }
  const browser = await pw.chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(
    join(root, "public", "og-image.png"),
    await page.screenshot({ type: "png" })
  );
  await browser.close();
  console.log(`og image: paper ${paper}, ink ${ink}, accent ${accent}`);
};

void main();
