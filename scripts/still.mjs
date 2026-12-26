// Takes the picture the page shows while it is getting ready: what the title film starts with.
// The men are kept from getting ready, so neither of them is on the square, nor is his shadow.
// Usage: pnpm still
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const TAKEN = new URL('../src/game/screen/still.webp', import.meta.url);
/** Wider than nearly every window, and as high as most. */
const SIZE = { width: 2580, height: 1080 };
const QUALITY = 0.86;
const MOST_BYTES = 400_000;
/** How long the picture takes to smooth its edges, in milliseconds. */
const SETTLES = 2500;

/** The birds and whoever goes for a walk are somewhere else each time the film starts, so they would be seen to vanish. */
const withoutBirds = {
  name: 'without-birds', enforce: 'pre',
  load: (id) => (id.endsWith('/pigeons.ts') ? `import { Object3D } from 'three'; export const createPigeons = () => new Object3D();` : undefined),
};
const withoutWalkers = {
  name: 'without-walkers', enforce: 'pre',
  transform: (code, id) => {
    if (!id.endsWith('/people.ts')) return undefined;
    const left = code.replace('hangUp(PEOPLE)', 'hangUp(PEOPLE.filter(({ speed }) => speed === 0))');
    if (left === code) throw new Error('Nobody was kept out of the picture.');
    return left;
  },
};

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error', plugins: [withoutBirds, withoutWalkers] });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  // Whoever wants less motion gets a camera that stays where the film starts.
  const page = await browser.newPage({ viewport: SIZE, reducedMotion: 'reduce' });
  await page.route('**/local-assets/**', () => {});
  await page.goto(server.resolvedUrls.local[0]);
  await page.addStyleTag({ content: '.screen, .whose-fight { visibility: hidden }' });
  // First it shows the picture there was before.
  await page.waitForSelector('.still', { state: 'attached' });
  await page.waitForSelector('.still', { state: 'detached', timeout: 60_000 });
  await page.waitForTimeout(SETTLES);
  const png = await page.screenshot();
  if ((await page.getAttribute('body', 'data-screen')) !== 'loading') throw new Error('The men got ready after all, so the picture is not kept.');
  const webp = Buffer.from(await page.evaluate(asWebp, { png: png.toString('base64'), quality: QUALITY }), 'base64');
  if (webp.length > MOST_BYTES) throw new Error(`The picture has ${webp.length} bytes, and may have ${MOST_BYTES}.`);
  writeFileSync(TAKEN, webp);
  console.log(`${TAKEN.pathname}: ${webp.length} bytes`);
} finally {
  await browser.close();
  await server.close();
}

/** Runs in the page. */
async function asWebp({ png, quality }) {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas.toDataURL('image/webp', quality).split(',')[1];
}
