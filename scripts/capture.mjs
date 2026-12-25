// Captures views of the running dev server in the installed Chrome.
// Usage: pnpm capture <out-dir> name="view=side&still=light:0.17" [name=query ...] [--size=1920x1080] [--port=5274]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [outDir, ...rest] = process.argv.slice(2);
if (!outDir) throw new Error('Usage: pnpm capture <out-dir> name="query" …');
const sizeFlag = rest.find((arg) => arg.startsWith('--size='))?.slice(7) ?? '1920x1080';
const port = rest.find((arg) => arg.startsWith('--port='))?.slice(7) ?? '5274';
const [width, height] = sizeFlag.split('x').map(Number);
const shots = rest.filter((arg) => !arg.startsWith('--')).map((arg) => {
  const split = arg.indexOf('=');
  return { name: arg.slice(0, split), query: arg.slice(split + 1) };
});

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
let failed = false;
page.on('console', (message) => {
  failed ||= message.type() === 'error';
  if (message.type() !== 'debug') console.log(`[${message.type()}] ${message.text()}`);
});
page.on('pageerror', (error) => {
  failed = true;
  console.log(`[pageerror] ${error.message}`);
});
// Building a fighter is the slow part, so every shot reuses one page and only its address changes.
await page.goto(`http://localhost:${port}/#${shots[0]?.query ?? ''}`);
const ready = () => page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
await ready();
for (const { name, query } of shots) {
  await page.evaluate((hash) => (location.hash = hash), query);
  // The page hears of it a moment later, and another fighter or look takes a while to get ready.
  await page.waitForTimeout(50);
  await ready();
  await page.waitForTimeout(250);
  const path = join(outDir, `${name}.png`);
  await page.screenshot({ path });
  console.log(path);
}
await browser.close();
process.exitCode = failed ? 1 : 0;
