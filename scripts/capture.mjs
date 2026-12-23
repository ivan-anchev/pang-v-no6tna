// Captures views of the running dev server in the installed Chrome.
// Usage: pnpm capture <out-dir> name="view=side&freeze=light:0.2" [name=query ...] [--size=1920x1080]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [outDir, ...rest] = process.argv.slice(2);
if (!outDir) throw new Error('Usage: pnpm capture <out-dir> name="query" …');
const sizeFlag = rest.find((arg) => arg.startsWith('--size='))?.slice(7) ?? '1920x1080';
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
// Building the character is the slow part, so every shot reuses one page and only its address changes.
await page.goto('http://localhost:5274/');
await page.waitForSelector('body[data-ready="true"]', { timeout: 120_000 });
for (const { name, query } of shots) {
  await page.evaluate((hash) => (location.hash = hash), query);
  await page.waitForTimeout(250);
  const path = join(outDir, `${name}.png`);
  await page.screenshot({ path });
  console.log(path);
}
await browser.close();
process.exitCode = failed ? 1 : 0;
