// Has two browsers play each other over the local server, with real key presses: from the first screen to a rematch, until one of them closes.
// Lay the page out first (`pnpm build && node tooling/lay-out-online.ts`). Usage: node scripts/two-pages.mjs <out-dir> [--delay=<ms each way>] [--size=1280x720] [--film] [--menu-stays] [--seconds=170]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const [outDir, ...rest] = process.argv.slice(2);
if (!outDir) throw new Error('Usage: node scripts/two-pages.mjs <out-dir> [--delay=<ms each way>] [--size=1280x720]');
const flag = (name, otherwise) => rest.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? otherwise;
const delay = Number(flag('delay', '0'));
const [width, height] = flag('size', '1280x720').split('x').map(Number);
const [SERVER, LINE] = [8797, 8798];
mkdirSync(outDir, { recursive: true });

const said = [];
const began = Date.now();
/** Whatever happens, everything is closed again by then. */
const deadline = began + Number(flag('seconds', '170')) * 1000;
const note = (text) => (said.push(`${((Date.now() - began) / 1000).toFixed(1)} s  ${text}`), console.log(said.at(-1)));
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

const server = spawn('npx', ['wrangler', 'dev', '--port', String(SERVER), '--show-interactive-dev-session=false'], { detached: true, stdio: 'ignore', env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
/** Passes everything on so many milliseconds later, both ways, so between two pages it is late twice. */
const late = createServer((page) => {
  const on = connect(SERVER, '127.0.0.1');
  for (const [from, to] of [[page, on], [on, page]]) {
    from.on('data', (data) => setTimeout(() => to.writable && to.write(data), delay / 2));
    from.on('close', () => setTimeout(() => to.destroy(), delay / 2));
    from.on('error', () => {});
  }
}).listen(LINE);
const browsers = [];
const stop = async () => {
  // First of all: whoever is still playing fails once his browser is closed, and that ends this at once.
  try { process.kill(-server.pid); } catch {}
  await Promise.allSettled(browsers.map((browser) => browser.close()));
  late.close();
  writeFileSync(join(outDir, 'said.txt'), said.join('\n'));
};

async function open(name) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (message) => message.type() === 'error' && note(`${name} [error] ${message.text()}`));
  page.on('pageerror', (error) => note(`${name} [pageerror] ${error.message}`));
  // Keeps every change of what the bars say, and how many pictures it takes.
  await page.addInitScript(() => {
    const seen = (window.__seen = { states: [], pictures: 0, held: 0 });
    const look = () => {
      seen.pictures++;
      const bars = [...document.querySelectorAll('.health')].map((bar) => Math.round(Number(/[\d.]+/.exec(bar.style.transform)?.[0] ?? 1) * 1000) / 10);
      const won = [...document.querySelectorAll('.side')].map((side) => side.querySelectorAll('.won').length);
      if (document.querySelector('.noted')?.textContent) seen.held++;
      const state = `${bars.join('/')} ${won.join(':')}`;
      if (bars.length && seen.states.at(-1) !== state) seen.states.push(state);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(`http://localhost:${LINE}/`);
  return { name, page, browser };
}
const screen = ({ page }) => page.evaluate(() => document.body.dataset.screen);
const text = ({ page }, of) => page.evaluate((of) => document.querySelector(of)?.textContent ?? null, of);
const isOn = ({ page }, name, timeout = 60_000) => page.waitForFunction((name) => document.body.dataset.screen === name, name, { timeout });
let shots = 0;
const shoot = async (what, ...players) => {
  shots++;
  await Promise.all(players.map(({ name, page }) => page.screenshot({ path: join(outDir, `${String(shots).padStart(2, '0')}-${what}-${name}.png`) })));
};
const press = ({ page }, key, ms = 60) => page.keyboard.press(key, { delay: ms });

/** Goes at him with whatever comes to hand until the match is over. */
async function fight({ page }, forward, moves, waits, isOver) {
  while (!isOver()) {
    await page.keyboard.down(forward);
    await pause(250 + Math.random() * 250);
    for (const key of moves[Math.floor(Math.random() * moves.length)]) await page.keyboard.press(key, { delay: 40 });
    await page.keyboard.up(forward);
    await pause(waits * (0.5 + Math.random()));
  }
}

/** Keeps every picture of so many milliseconds, each named after when it was taken. */
async function film({ name, page }, ms) {
  const folder = join(outDir, `film-${name}`);
  mkdirSync(folder, { recursive: true });
  const session = await page.context().newCDPSession(page);
  session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    writeFileSync(join(folder, `${Math.round(metadata.timestamp * 1000)}.jpg`), Buffer.from(data, 'base64'));
    void session.send('Page.screencastFrameAck', { sessionId });
  });
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 640, maxHeight: 360, everyNthFrame: 1 });
  await pause(ms);
  await session.send('Page.stopScreencast');
}

async function pick(player, man) {
  await isOn(player, 'first', 90_000);
  if (man === 0) await shoot('ways', player);
  await press(player, 'Enter');
  if (man === 1) await press(player, 'ArrowDown');
  await pause(500);
  if (man === 0) await shoot('men', player);
  await press(player, 'Enter');
}

const tooLong = setTimeout(async () => {
  note('FAILED: it takes too long');
  await stop();
  process.exit(1);
}, deadline - began);
try {
  for (let i = 0; !(await fetch(`http://127.0.0.1:${SERVER}/online`).then(({ status }) => status === 204, () => false)); i++) {
    if (i > 120) throw new Error('The server does not come up');
    await pause(250);
  }
  note(`server up, ${delay} ms from page to page`);
  const [xiao, six] = await Promise.all([open('xiao-pang'), open('no6tna')]);
  for (const player of [xiao, six]) await isOn(player, 'opening', 90_000).catch(() => {});
  note('both pages loaded');
  await Promise.all([xiao, six].map((player) => press(player, 'Enter')));
  await pick(xiao, 0);
  await isOn(xiao, 'waiting');
  await pause(1200);
  note(`first waits: "${await text(xiao, '.waits h2')}" ${await text(xiao, '.since')}`);
  await shoot('waiting', xiao);
  await pick(six, 1);
  await Promise.all([isOn(xiao, 'fight', 10_000), isOn(six, 'fight', 10_000)]);
  note('matched, both in the match');
  await pause(1100);
  await shoot('entrance', xiao, six);
  await press(six, 'Enter');
  await pause(1500);
  note('one skipped the first entrance');
  await press(xiao, 'Enter');
  await pause(1900);
  await shoot('marked', xiao, six);
  // The secret, asked for by one and cut short by the other.
  for (const key of ['4', 'p', 'h']) await six.page.keyboard.down(key);
  await pause(80);
  for (const key of ['4', 'p', 'h']) await six.page.keyboard.up(key);
  await pause(3500);
  await shoot('secret', xiao, six);
  await press(xiao, 'Enter');
  await pause(1200);
  await shoot('secret-cut-short', xiao, six);
  let over = false;
  const isOver = () => over || Date.now() > deadline;
  const play = [
    fight(xiao, 'd', [['g'], ['g'], ['t'], ['f', 'f', 'g']], 80, isOver),
    fight(six, 'ArrowLeft', [['j', 'j'], ['k'], ['i'], ['ArrowUp']], 1100, isOver),
  ];
  if (rest.includes('--film')) await Promise.all([xiao, six].map((player) => film(player, 9000)));
  await pause(1000);
  await press(six, 'Escape');
  await pause(500);
  await shoot('menu', xiao, six);
  // Left open now and then until the match is over, which mustn't matter to the next one.
  if (!rest.includes('--menu-stays')) await press(six, 'Escape');
  for (let i = 0; i < 2 && (await screen(xiao)) === 'fight'; i++) {
    await pause(4000);
    await shoot('fight', xiao, six);
  }
  await Promise.all([isOn(xiao, 'result', 200_000), isOn(six, 'result', 200_000)]);
  over = true;
  await Promise.all(play);
  const results = await Promise.all([xiao, six].map(async (player) => `${await text(player, '.result h2')}, ${await player.page.evaluate(() => [...document.querySelectorAll('.score')].map((score) => score.innerText.replace(/\s+/g, ':')).join())}`));
  note(`over: ${results.join(' | ')} ${results[0] === results[1] ? 'SAME' : 'DIFFERENT'}`);
  const seen = await Promise.all([xiao, six].map(({ page }) => page.evaluate(() => window.__seen)));
  writeFileSync(join(outDir, 'seen.json'), JSON.stringify(seen));
  note(`${seen.map(({ states }) => states.length).join(' and ')} changes of the bars, ${JSON.stringify(seen[0].states) === JSON.stringify(seen[1].states) ? 'the same in the same order' : 'NOT the same'}; pictures ${seen.map(({ pictures }) => pictures).join('/')}, held up in ${seen.map(({ held }) => held).join('/')}`);
  await pause(1000);
  await press(xiao, 'Enter');
  await pause(700);
  note(`one wants a rematch: "${await text(xiao, '.wants')}" | "${await text(six, '.wants')}"`);
  await shoot('rematch', xiao, six);
  await press(six, 'Enter');
  await Promise.all([isOn(xiao, 'fight', 5000), isOn(six, 'fight', 5000)]);
  note('both in the next match');
  await pause(4500);
  await six.page.keyboard.down('ArrowLeft');
  await pause(900);
  await six.page.keyboard.up('ArrowLeft');
  await shoot('again', xiao, six);
  for (let i = 0; i < 6; i++) await press(six, 'k').then(() => pause(700));
  note(`in the rematch the bars say ${(await xiao.page.evaluate(() => window.__seen.states.at(-1)))} | ${(await six.page.evaluate(() => window.__seen.states.at(-1)))}`);
  await six.browser.close();
  const closed = Date.now();
  await isOn(xiao, 'ended', 15_000);
  note(`the other closed his page: ${((Date.now() - closed) / 1000).toFixed(1)} s later it says "${await text(xiao, '.ended h2')}" "${await text(xiao, '.why')}"`);
  await pause(700);
  await shoot('gone', xiao);
  await press(xiao, 'Enter');
  await isOn(xiao, 'waiting', 3000);
  note(`one key later: "${await text(xiao, '.waits h2')}" ${await text(xiao, '.since')}`);
} catch (error) {
  note(`FAILED: ${error.message}`);
  await Promise.allSettled(browsers.flatMap((browser) => browser.contexts()).flatMap((context) => context.pages()).map((page, i) => page.screenshot({ path: join(outDir, `failed-${i}.png`) })));
  process.exitCode = 1;
} finally {
  clearTimeout(tooLong);
  await stop();
}
