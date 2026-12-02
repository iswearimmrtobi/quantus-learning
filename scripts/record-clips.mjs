// Records the clips "Zeig mir, wie" (src/clips.ts) from the Einführung, into public/clips/.
//
//   npm run clips                 every clip, in both languages and themes
//   npm run clips -- loops value  only these
//
// Needs the engine built (npm run engine), a Chromium for Playwright (`npx playwright install
// chromium`, or CLIPS_CHROME=/path/to/chrome) and ffmpeg with libvpx-vp9 on the PATH. Each clip
// opens its lesson at a fixed seed, solves the stations before it with the test buttons, then
// does the gesture with a visible pointer; it fails when the station does not turn right, so a
// clip that no longer shows what works is never kept.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const OUT = 'public/clips';
const SEED = 'clip';
const VIEWPORT = { width: 1280, height: 800 };
const LANGUAGES = ['en', 'de'];
const THEMES = ['light', 'dark'];

const WORDS = {
  en: { check: 'Check', current: 'Current I', voltage: 'Voltage U', junction: 'Junction', loop: 'Loop', parallel: 'In parallel' },
  de: { check: 'Prüfen', current: 'Strom I', voltage: 'Spannung U', junction: 'Knoten', loop: 'Masche', parallel: 'Parallel' },
};

/**
 * A clip: the lesson and station it is recorded on (the station's place on the sheet, from 0),
 * what of the page it shows, and the gesture. The values are the ones the lessons draw from the
 * seed `clip`.
 */
const CLIPS = [
  {
    id: 'value',
    lesson: 'intro-first-steps',
    station: 1,
    region: 'station',
    run: async (page, w) => {
      await typeInto(page, page.locator('.learn-station.expanded input').first(), '0.2 A');
      await check(page, w);
    },
  },
  {
    id: 'given',
    lesson: 'intro-typing',
    station: 0,
    region: 'station',
    run: async (page, w) => {
      await focusField(page);
      for (const [k, line] of ['U=24V', 'R_1', '=100Ohm', 'R_2', '=150Ohm'].entries()) {
        // An index is left with the arrow key; a line ends with Enter.
        await page.keyboard.type(line, { delay: 110 });
        if (line.startsWith('R_')) await page.keyboard.press('ArrowRight');
        else if (k < 4) await page.keyboard.press('Enter');
        await page.waitForTimeout(250);
      }
      await check(page, w);
    },
  },
  {
    id: 'equation',
    lesson: 'intro-typing',
    station: 2,
    region: 'station',
    run: async (page, w) => {
      await focusField(page);
      for (const keys of ['I=U/', 'R_1', null, '+R_2']) {
        if (keys) await page.keyboard.type(keys, { delay: 120 });
        else await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(200);
      }
      await check(page, w);
    },
  },
  {
    id: 'current-arrows',
    lesson: 'intro-marking',
    station: 0,
    region: 'figure',
    run: async (page, w) => {
      await tool(page, w.current);
      // A stroke counts for what it starts on: start in the part's body, away from the wires.
      for (const x of [0, 200, 400]) await drag(page, [x, 22], [x, 76]);
      await check(page, w);
    },
  },
  {
    id: 'voltage-arrows',
    lesson: 'intro-marking',
    station: 1,
    region: 'figure',
    run: async (page, w) => {
      await tool(page, w.voltage);
      // The source against its current arrow, the resistors with theirs (all drawn downwards).
      await drag(page, [0, 68], [0, 12]);
      for (const [x, y] of [[0, 180], [200, 40], [400, 40]]) await drag(page, [x, y - 28], [x, y + 28]);
      await check(page, w);
    },
  },
  {
    id: 'junctions',
    lesson: 'intro-marking',
    station: 2,
    region: 'figure',
    run: async (page, w) => {
      await tool(page, w.junction);
      for (const y of [0, 220]) await click(page, [200, y]);
      await check(page, w);
    },
  },
  {
    id: 'loops',
    lesson: 'intro-marking',
    station: 3,
    region: 'figure',
    run: async (page, w) => {
      await tool(page, w.loop);
      for (const x of [100, 300]) await circle(page, [x, 110], 45);
      await check(page, w);
    },
  },
  {
    id: 'reduce',
    lesson: 'intro-working',
    station: 0,
    region: 'station',
    run: async (page, w) => {
      for (let step = 0; step < 2; step++) {
        const chips = page.locator('.learn-station.expanded .learn-options.chips label');
        await pointAndClick(page, chips.nth(0));
        await pointAndClick(page, chips.nth(1));
        await pointAndClick(page, page.getByRole('button', { name: w.parallel, exact: true }));
        await page.waitForTimeout(500);
      }
      await check(page, w);
    },
  },
  {
    id: 'fault',
    lesson: 'intro-working',
    station: 1,
    region: 'figure',
    run: async (page, w) => {
      await click(page, [200, 100]);
      await check(page, w);
    },
  },
  {
    id: 'slider',
    lesson: 'intro-working',
    station: 2,
    region: 'station',
    run: async (page, w, cut) => {
      const slider = page.locator('.learn-station.expanded input[type=range]').first();
      // The value asked: the first resistance the question names, as shown.
      const shown = (await page.locator('.learn-station.expanded').innerText()).replace(/\s+/g, '');
      const target = Number(shown.match(/=(\d+)Ω/)?.[1]);
      if (!target) throw new Error('No value of R3 in the question.');
      await slideTo(page, slider, target);
      await page.waitForTimeout(1200);
      // The clip shows the slider and its plot; the answer below is checked unrecorded.
      await cut();
      // Twelve volts on 15 Ω and 20 Ω, and on the new R3.
      const amperes = Number((12 / 15 + 12 / 20 + 12 / target).toPrecision(4));
      await typeInto(page, page.locator('.learn-station.expanded input:not([type=range])').first(), `${amperes} A`);
      await check(page, w);
    },
  },
];

// ---- The pointer, drawn into the page so it shows in the video.

const POINTER = () => {
  const dot = document.createElement('div');
  dot.id = 'clip-pointer';
  Object.assign(dot.style, {
    position: 'fixed', left: '0', top: '0', width: '22px', height: '22px', margin: '-11px 0 0 -11px', borderRadius: '50%',
    background: 'rgba(230, 120, 30, 0.45)', border: '2px solid rgb(200, 90, 20)', pointerEvents: 'none', zIndex: '99999',
    transition: 'transform 80ms', display: 'none',
  });
  const show = (e) => {
    dot.style.display = 'block';
    dot.style.left = `${e.clientX}px`;
    dot.style.top = `${e.clientY}px`;
  };
  addEventListener('mousemove', show, true);
  addEventListener('mousedown', () => (dot.style.transform = 'scale(0.7)'), true);
  addEventListener('mouseup', () => (dot.style.transform = 'scale(1)'), true);
  addEventListener('DOMContentLoaded', () => document.body.append(dot));
};

let mouse = { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
async function moveTo(page, x, y, steps = 18) {
  await page.mouse.move(x, y, { steps });
  mouse = { x, y };
}

/** A point of the drawing (drawing units) on the screen, by the figure's transform. */
async function screen(page, [x, y]) {
  return page.evaluate(
    ([x, y]) => {
      const svg = document.querySelector('.learn-circuit svg.schematic-canvas');
      const g = svg.querySelector(':scope > g');
      const m = g.getAttribute('transform').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)\s*scale\(([-\d.]+)\)/);
      const box = svg.getBoundingClientRect();
      return { x: box.left + Number(m[1]) + Number(m[3]) * x, y: box.top + Number(m[2]) + Number(m[3]) * y };
    },
    [x, y],
  );
}

async function drag(page, from, to) {
  const a = await screen(page, from);
  const b = await screen(page, to);
  await moveTo(page, a.x, a.y);
  await page.mouse.down();
  await moveTo(page, b.x, b.y, 14);
  await page.mouse.up();
  await page.waitForTimeout(350);
}

async function click(page, at) {
  const p = await screen(page, at);
  await moveTo(page, p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(90);
  await page.mouse.up();
  await page.waitForTimeout(350);
}

async function circle(page, centre, radius) {
  const c = await screen(page, centre);
  const scale = (await screen(page, [centre[0] + radius, centre[1]])).x - c.x;
  const at = (k) => ({ x: c.x + scale * Math.cos((k / 24) * 2 * Math.PI), y: c.y + scale * Math.sin((k / 24) * 2 * Math.PI) });
  await moveTo(page, at(0).x, at(0).y);
  await page.mouse.down();
  for (let k = 1; k <= 24; k++) await page.mouse.move(at(k).x, at(k).y, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(350);
}

async function pointAndClick(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await moveTo(page, box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await page.mouse.up();
  await page.waitForTimeout(250);
}

/** The station's first math field, ready for keys: a key typed at once may come before it is. */
async function focusField(page) {
  await pointAndClick(page, page.locator('.learn-station.expanded math-field').first());
  await page.waitForTimeout(500);
}

async function typeInto(page, locator, text) {
  await pointAndClick(page, locator);
  await page.keyboard.type(text, { delay: 120 });
  await page.waitForTimeout(250);
}

async function slideTo(page, slider, value) {
  const [box, min, max] = [await slider.boundingBox(), Number(await slider.getAttribute('min')), Number(await slider.getAttribute('max'))];
  const x = (v) => box.x + 8 + ((box.width - 16) * (v - min)) / (max - min);
  const start = Number(await slider.inputValue());
  await moveTo(page, x(start), box.y + box.height / 2);
  await page.mouse.down();
  await moveTo(page, x(value), box.y + box.height / 2, 30);
  await page.mouse.up();
  // Exactly there, as a learner would nudge it with the arrow keys.
  await slider.fill(String(value));
  await page.waitForTimeout(500);
}

/** The tool chosen; a station may have chosen it already, and a second click would put it away. */
async function tool(page, name) {
  const button = page.getByRole('button', { name, exact: true }).first();
  if ((await button.getAttribute('aria-pressed')) !== 'true') await pointAndClick(page, button);
}

/** "Check", and the station must be solved. */
async function check(page, w) {
  const station = page.locator('.learn-station.expanded');
  const id = await station.getAttribute('aria-labelledby');
  await pointAndClick(page, station.getByRole('button', { name: w.check, exact: true }));
  await page.locator(`.learn-station.solved[aria-labelledby="${id}"]`).waitFor({ timeout: 8000 });
  await page.waitForTimeout(1400);
}

// ---- Recording.

/**
 * Records `clip`: the frames Chrome paints while the gesture runs (a screencast, a frame on each
 * change), each with its time, so the video keeps the pace of the gesture.
 */
async function record(browser, base, clip, language, theme, dir) {
  const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: theme });
  await context.addInitScript(
    ([settings]) => {
      localStorage.setItem('quantus-learning.welcome', '1');
      localStorage.setItem('quantus-learning.settings', settings);
    },
    [JSON.stringify({ language, theme, debug: true })],
  );
  await context.addInitScript(POINTER);
  const page = await context.newPage();
  try {
    await page.goto(`${base}#/lesson/${clip.lesson}?seed=${SEED}&given=any`);
    await page.locator('.learn-circuit svg.schematic-canvas').waitFor();
    await page.waitForTimeout(1500);
    // The stations before it solved, with the test buttons, which then go out of sight, as do the
    // spotlights: the clip shows the gesture alone.
    for (let k = 0; k < clip.station; k++) {
      await page.locator('.learn-station.expanded').getByRole('button', { name: 'Solve', exact: true }).click();
      await page.waitForTimeout(700);
    }
    await page.addStyleTag({ content: '.learn-test, .learn-spotlights { display: none !important; }' });
    await page.waitForTimeout(600);
    const region = await page.locator(clip.region === 'figure' ? '.learn-circuit' : '.learn-station.expanded').first().boundingBox();

    const frames = [];
    const cdp = await context.newCDPSession(page);
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const file = join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      frames.push({ file, time: metadata.timestamp });
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: VIEWPORT.width, maxHeight: VIEWPORT.height });
    let recording = true;
    const cut = async () => {
      if (recording) await cdp.send('Page.stopScreencast');
      recording = false;
    };
    // A still moment first, so the loop starts calmly.
    await page.mouse.move(mouse.x, mouse.y + 1);
    await page.waitForTimeout(400);
    await clip.run(page, WORDS[language], cut);
    await cut();
    return { frames, region };
  } catch (error) {
    // What the page showed when it failed, to see why.
    const shot = join(tmpdir(), `clip-failed-${clip.id}.${language}.${theme}.png`);
    await page.screenshot({ path: shot }).catch(() => {});
    error.message = `${error.message.split('\n')[0]} (see ${shot})`;
    throw error;
  } finally {
    await context.close();
  }
}

/** The frames as a video at their own pace, cut to the region, scaled down, as VP9. */
function encode({ frames, region }, dir, out) {
  if (frames.length < 2) throw new Error('No frames recorded.');
  const list = frames.map((f, k) => `file '${f.file}'\nduration ${((frames[k + 1]?.time ?? f.time + 1) - f.time).toFixed(3)}`);
  // The concat demuxer takes the last file's duration only if it is named once more.
  writeFileSync(join(dir, 'frames.txt'), `${list.join('\n')}\nfile '${frames.at(-1).file}'\n`);
  const even = (n) => 2 * Math.floor(n / 2);
  const crop = [even(region.width), even(Math.min(region.height, VIEWPORT.height - region.y)), even(region.x), even(region.y)].join(':');
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'frames.txt'),
    '-vf', `crop=${crop},scale='min(720,iw)':-2,fps=20,format=yuv420p`,
    '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', '-row-mt', '1', '-an', out,
  ]);
}

const only = process.argv.slice(2);
const clips = CLIPS.filter((c) => !only.length || only.includes(c.id));
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch(process.env.CLIPS_CHROME ? { executablePath: process.env.CLIPS_CHROME } : {});
const work = mkdtempSync(join(tmpdir(), 'clips-'));
mkdirSync(OUT, { recursive: true });
let failed = 0;
try {
  for (const clip of clips)
    for (const language of LANGUAGES)
      for (const theme of THEMES) {
        const name = `${clip.id}.${language}.${theme}.webm`;
        try {
          const dir = mkdtempSync(join(work, 'clip-'));
          encode(await record(browser, base, clip, language, theme, dir), dir, join(OUT, name));
          console.log(`${name}  ${(statSync(join(OUT, name)).size / 1024).toFixed(0)} kB`);
        } catch (error) {
          failed++;
          console.error(`${name}: ${error.message.split('\n')[0]}`);
        }
      }
} finally {
  await browser.close();
  await server.close();
  rmSync(work, { recursive: true, force: true });
}
const total = readdirSync(OUT).reduce((sum, f) => sum + statSync(join(OUT, f)).size, 0);
console.log(`${OUT}: ${(total / 1024 / 1024).toFixed(2)} MB`);
process.exit(failed ? 1 : 0);
