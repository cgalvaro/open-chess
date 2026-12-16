// Regenerates the favicon, the app icons and the manifest colours from the
// design tokens (the green accent and the paper), drawn like the sidebar mark
// (src/sections/layout/BrandMark.tsx): four squares, flat fills, no gradient.
// Usage: npx tsx scripts/build-app-icons.ts
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { lightColors, oklchToHex } from "../src/theme/tokens";

const pub = resolve(dirname(fileURLToPath(import.meta.url)), "..", "public");
const accent = oklchToHex(lightColors.accent);
const ink = oklchToHex(lightColors.accentInk);
const paper = oklchToHex(lightColors.paper);

/** The mark on a 24 unit grid; `radius` rounds the plate (0 for a full bleed square). */
const mark = (radius: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
  `<rect width="24" height="24" rx="${radius}" fill="${accent}"/>` +
  `<rect x="5" y="5" width="7" height="7" rx="1" fill="${ink}"/>` +
  `<rect x="12" y="12" width="7" height="7" rx="1" fill="${ink}"/>` +
  `<rect x="12" y="5" width="7" height="7" rx="1" fill="${ink}" opacity="0.35"/>` +
  `<rect x="5" y="12" width="7" height="7" rx="1" fill="${ink}" opacity="0.35"/>` +
  `</svg>`;

const png = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 384 })
    .resize(size, size)
    .png()
    .toBuffer();

const ico = (image: Buffer, size: number) => {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.writeUInt8(size, 6);
  head.writeUInt8(size, 7);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(image.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, image]);
};

const main = async () => {
  const rounded = mark(6);
  const square = mark(0);
  writeFileSync(join(pub, "favicon.svg"), rounded + "\n");
  writeFileSync(join(pub, "favicon-16x16.png"), await png(rounded, 16));
  const f32 = await png(rounded, 32);
  writeFileSync(join(pub, "favicon-32x32.png"), f32);
  writeFileSync(join(pub, "favicon.ico"), ico(f32, 32));
  // "any" icons keep the rounded plate; the maskable one is full bleed (the
  // launcher cuts its own shape) and the mark already sits inside the safe zone.
  writeFileSync(join(pub, "android-chrome-192x192.png"), await png(rounded, 192));
  writeFileSync(join(pub, "android-chrome-512x512.png"), await png(rounded, 512));
  writeFileSync(join(pub, "maskable-512x512.png"), await png(square, 512));
  writeFileSync(join(pub, "apple-touch-icon.png"), await png(square, 180));

  const path = join(pub, "site.webmanifest");
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  manifest.theme_color = paper;
  manifest.background_color = paper;
  manifest.icons = [
    { src: "android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    { src: "favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  ];
  writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`app icons: accent ${accent}, ink ${ink}, paper ${paper}`);
};

void main();
