// Measures how smoothly the world map runs: frame times while it stands idle (its animations
// only), while the wheel zooms in and out, and while it is dragged, for each style, on the
// electrical subject's map and on a big made-up world in the Map lab.
//
//   npm run measure                        Firefox and Chromium, every case
//   npm run measure -- firefox             one browser
//   npm run measure -- lab circuit         only the cases whose name has all these words
//   npm run measure -- --probe             each case again with one suspect switched off by CSS
//
// Needs the engine built (npm run engine) and the browsers for Playwright (`npx playwright
// install firefox chromium`). Numbers are milliseconds between frames: median, 95th percentile,
// the longest, and how many frames took longer than 33 ms (fewer than 30 a second).

import { chromium, firefox } from '@playwright/test';
import { createServer } from 'vite';

const VIEWPORT = { width: 1440, height: 900 };
const STYLES = ['islands', 'trail', 'circuit', 'plot', 'schematic'];
const BROWSERS = { firefox, chromium };

/** CSS that switches one suspect off, to see what it costs. */
const PROBES = {
  'no fog': '.learn-w-fog, .learn-world-fog { display: none !important; }',
  'no animation': '.learn-world-art, .learn-world-art * { animation: none !important; }',
  'no blur': '.learn-w-clouds, .learn-w-flow, .learn-w-led-green, .learn-w-cpu-crown { filter: none !important; }',
  'no art': '.learn-world-art:not(.learn-world-over) { display: none !important; }',
  'no clouds': '.learn-w-clouds { display: none !important; }',
};

const args = process.argv.slice(2);
const probe = args.includes('--probe');
const words = args.filter((a) => !a.startsWith('--') && !BROWSERS[a]);
const browsers = args.filter((a) => BROWSERS[a]);

const CASES = STYLES.flatMap((style) => [
  { name: `map ${style}`, url: '#/subject/electrical', style },
  { name: `lab ${style}`, url: '#/subject/electrical/map-lab', style, lab: true },
]).filter((c) => words.every((w) => c.name.includes(w)));

/** Starts counting frames in the page; `window.__stop()` gives their times. */
const RECORDER = () => {
  const times = [];
  let on = true;
  const tick = (now) => {
    times.push(now);
    if (on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__stop = () => {
    on = false;
    return times.slice(1).map((t, k) => t - times[k]);
  };
};

const stats = (gaps) => {
  const sorted = [...gaps].sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? NaN;
  return { frames: gaps.length, median: at(0.5), p95: at(0.95), max: sorted.at(-1) ?? NaN, long: gaps.filter((g) => g > 33).length };
};

const SCENARIOS = {
  async idle(page) {
    await page.waitForTimeout(3000);
  },
  async zoom(page) {
    const middle = { x: VIEWPORT.width * 0.4, y: VIEWPORT.height * 0.55 };
    await page.mouse.move(middle.x, middle.y);
    for (const dy of [-60, 60, -60, 60])
      for (let k = 0; k < 20; k++) {
        await page.mouse.wheel(0, dy);
        await page.waitForTimeout(16);
      }
  },
  async drag(page) {
    const from = { x: VIEWPORT.width * 0.4, y: VIEWPORT.height * 0.55 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const dir of [1, -1, 1])
      for (let k = 0; k < 30; k++) {
        await page.mouse.move(from.x + dir * k * 12 - (dir < 0 ? -360 : 0), from.y + k * 4 * dir);
        await page.waitForTimeout(16);
      }
    await page.mouse.up();
  },
};

async function open(browser, base, c, css) {
  const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: 'light' });
  await context.addInitScript(() => {
    localStorage.setItem('quantus-learning.welcome', '1');
    localStorage.setItem('quantus-learning.settings', JSON.stringify({ language: 'en', debug: true, game: true, startView: 'map' }));
  });
  const page = await context.newPage();
  await page.goto(`${base}${c.url}`);
  await page.locator('.learn-world-art').first().waitFor();
  if (c.lab) {
    // The biggest world, the same each time: every slider to its end, then half the topics done.
    await page.locator('.learn-maplab-seed input').fill('measure');
    const sliders = page.locator('.learn-maplab-slider input');
    for (let k = 0; k < 4; k++) await sliders.nth(k).press('End');
    for (let k = 0; k < 20; k++) await sliders.nth(3).press('ArrowLeft');
    await page.locator('.learn-maplab-panel select').selectOption(c.style);
  } else await page.locator('.learn-world-debug select').selectOption(c.style);
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(1500);
  return { context, page };
}

async function measure(browser, name, base, c, css) {
  const { context, page } = await open(browser, base, c, css);
  const cdp = name === 'chromium' ? await context.newCDPSession(page) : undefined;
  if (cdp) await cdp.send('Performance.enable');
  const metrics = async () => {
    if (!cdp) return {};
    const { metrics } = await cdp.send('Performance.getMetrics');
    return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
  };
  const elements = await page.evaluate(() => document.querySelectorAll('.learn-world-art *').length);
  const rows = {};
  try {
    for (const [scenario, run] of Object.entries(SCENARIOS)) {
      const before = await metrics();
      await page.evaluate(RECORDER);
      const begun = Date.now();
      await run(page);
      const gaps = await page.evaluate(() => window.__stop());
      const after = await metrics();
      const ms = (key) => (cdp ? ((after[key] - before[key]) * 1000).toFixed(0) : '');
      rows[scenario] = { ...stats(gaps), seconds: (Date.now() - begun) / 1000, style: ms('RecalcStyleDuration'), layout: ms('LayoutDuration'), script: ms('ScriptDuration') };
    }
  } finally {
    await context.close();
  }
  return { elements, rows };
}

const pad = (s, n) => String(s).padStart(n);
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
try {
  for (const name of browsers.length ? browsers : Object.keys(BROWSERS)) {
    const browser = await BROWSERS[name].launch();
    console.log(`\n${name} ${browser.version()}`);
    console.log(`${'case'.padEnd(28)} ${'scenario'.padEnd(8)} ${pad('frames', 6)} ${pad('median', 7)} ${pad('p95', 6)} ${pad('max', 6)} ${pad('>33ms', 6)} ${pad('secs', 5)}${name === 'chromium' ? `  ${pad('style', 6)} ${pad('layout', 6)} ${pad('script', 6)}` : ''}`);
    try {
      for (const c of CASES)
        for (const [variant, css] of [['', ''], ...(probe ? Object.entries(PROBES) : [])]) {
          const { elements, rows } = await measure(browser, name, base, c, css);
          for (const [scenario, r] of Object.entries(rows)) {
            const label = `${c.name}${variant ? ` (${variant})` : ''}`;
            const line = `${(scenario === 'idle' ? `${label} [${elements}]` : '').padEnd(28)} ${scenario.padEnd(8)} ${pad(r.frames, 6)} ${pad(r.median.toFixed(1), 7)} ${pad(r.p95.toFixed(1), 6)} ${pad(r.max.toFixed(0), 6)} ${pad(r.long, 6)} ${pad(r.seconds.toFixed(1), 5)}`;
            console.log(name === 'chromium' ? `${line}  ${pad(r.style, 6)} ${pad(r.layout, 6)} ${pad(r.script, 6)}` : line);
          }
        }
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
}
