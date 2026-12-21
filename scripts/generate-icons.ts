/**
 * Genera los iconos PNG a partir de public/icons/icon.svg con el Chromium de Playwright.
 * Uso: pnpm exec tsx scripts/generate-icons.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const dir = join(process.cwd(), 'public', 'icons');
const svg = readFileSync(join(dir, 'icon.svg'), 'utf8');
// A sangre (sin esquinas redondeadas): el sistema aplica su propia máscara
const fullBleed = svg.replace('rx="112"', 'rx="0"');
const BACKGROUND = '#a4492b';

const targets = [
  { file: 'icon-192.png', size: 192, svg },
  { file: 'icon-512.png', size: 512, svg },
  { file: 'icon-maskable-512.png', size: 512, svg: fullBleed, scale: 0.8 },
  { file: 'apple-touch-icon.png', size: 180, svg: fullBleed, scale: 0.9 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  const inner = t.scale ?? 1;
  await page.setContent(
    `<body style="margin:0;background:${t.scale ? BACKGROUND : 'transparent'};display:grid;place-items:center;width:${t.size}px;height:${t.size}px">
       <div style="width:${t.size * inner}px;height:${t.size * inner}px">${t.svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
     </body>`,
  );
  await page.screenshot({ path: join(dir, t.file), omitBackground: !t.scale });
  console.log(`✓ ${t.file}`);
}
await browser.close();
