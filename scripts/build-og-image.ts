// Renders public/og-image.png (1200 by 630), the social share image, from the
// design tokens and the opening photograph: the pieces, the room they stand in
// and the name in Old Standard.
// The text is laid out by Chromium (Playwright), because the SVG renderer in
// sharp cannot read woff2 fonts.
// Usage: npx tsx scripts/build-og-image.ts
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { darkColors, lightColors, oklchToHex } from "../src/theme/tokens";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const room = oklchToHex(lightColors.room);
const wood = oklchToHex(lightColors.wood);
const ink = oklchToHex(darkColors.ink);

const base64 = (path: string) =>
  readFileSync(join(root, path)).toString("base64");
const display = base64(
  "node_modules/@fontsource/old-standard-tt/files/old-standard-tt-latin-400-normal.woff2"
);
const body = base64(
  "node_modules/@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal.woff2"
);
const photo = base64("public/scenes/start.webp");

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Display";src:url(data:font/woff2;base64,${display}) format("woff2")}
@font-face{font-family:"Body";font-weight:100 900;src:url(data:font/woff2;base64,${body}) format("woff2")}
html,body{margin:0;width:1200px;height:630px;background:${room};overflow:hidden}
img{position:absolute;inset:0 0 0 auto;width:1120px;height:630px;object-fit:cover;translate:9% 0;-webkit-mask-image:linear-gradient(to right,transparent 18%,black 52%)}
div{position:absolute;left:80px;bottom:76px}
h1{margin:0;font:400 124px/1 "Display",serif;letter-spacing:-0.02em;color:${ink}}
p{margin:24px 0 0;font:400 36px/1.3 "Body",sans-serif;color:${wood}}
</style></head><body><img alt="" src="data:image/webp;base64,${photo}"><div><h1>Open<br>Chess</h1><p>Private chess training</p></div></body></html>`;

const main = async () => {
  // Without Playwright: write the page and photograph it with any browser.
  const htmlOut = process.argv[2];
  if (htmlOut) {
    writeFileSync(htmlOut, html);
    return;
  }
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
  console.log("og image written");
};

void main();
