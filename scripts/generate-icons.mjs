#!/usr/bin/env node
// PWA 아이콘을 생성한다. 네 갈래 실(참여·안전·공정·책임) 브랜드 마크를 딥 모스 바탕에 얹는다.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const outDir = path.resolve("public/icons");
await mkdir(outDir, { recursive: true });

function markSvg({ maskable = false } = {}) {
  const scale = maskable ? 0.72 : 1;
  const offset = (512 - 512 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="#263a2e"/>
  <circle cx="404" cy="112" r="58" fill="#f4e5c3" opacity="0.16"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">
    <rect x="70" y="70" width="372" height="372" rx="104" fill="#f7f6ee" opacity="0.08"/>
    <path d="M112 176c44-38 82 36 128 0s78-32 160 0" fill="none" stroke="#e0a84a" stroke-width="26" stroke-linecap="round"/>
    <path d="M112 230c44 38 82-36 128 0s78 32 160 0" fill="none" stroke="#9fc0a1" stroke-width="26" stroke-linecap="round"/>
    <path d="M112 284c44-38 82 36 128 0s78-32 160 0" fill="none" stroke="#e08a66" stroke-width="26" stroke-linecap="round"/>
    <path d="M112 338c44 38 82-36 128 0s78 32 160 0" fill="none" stroke="#8fc2bc" stroke-width="26" stroke-linecap="round"/>
  </g>
  ${maskable ? "" : '<circle cx="112" cy="112" r="18" fill="#f4e5c3" opacity="0.55"/>'}
</svg>`;
}

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="120" fill="#263a2e"/>
  <path d="M104 176c46-40 86 38 134 0s82-34 168 0" fill="none" stroke="#e0a84a" stroke-width="30" stroke-linecap="round"/>
  <path d="M104 232c46 40 86-38 134 0s82 34 168 0" fill="none" stroke="#9fc0a1" stroke-width="30" stroke-linecap="round"/>
  <path d="M104 288c46-40 86 38 134 0s82-34 168 0" fill="none" stroke="#e08a66" stroke-width="30" stroke-linecap="round"/>
  <path d="M104 344c46 40 86-38 134 0s82 34 168 0" fill="none" stroke="#8fc2bc" stroke-width="30" stroke-linecap="round"/>
</svg>`;

await writeFile(path.join(outDir, "favicon.svg"), favicon, "utf8");
await sharp(Buffer.from(markSvg())).resize(512, 512).png().toFile(path.join(outDir, "icon-512.png"));
await sharp(Buffer.from(markSvg())).resize(192, 192).png().toFile(path.join(outDir, "icon-192.png"));
await sharp(Buffer.from(markSvg({ maskable: true }))).resize(512, 512).png().toFile(path.join(outDir, "icon-maskable-512.png"));
await sharp(Buffer.from(markSvg())).resize(180, 180).png().toFile(path.join(outDir, "apple-touch-icon.png"));

console.log("PWA 아이콘 생성 완료: public/icons");
