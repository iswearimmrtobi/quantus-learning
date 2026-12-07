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
/** The drawing clips' screen: as tall as a laptop's, so the editor in the figure has room. */
const DRAWING = { width: 1280, height: 1000 };
const LANGUAGES = ['en', 'de'];
const THEMES = ['light', 'dark'];
/** Between two keys typed, ms: slow enough to follow each one. */
const TYPING = 240;
/** How much slower than the other gestures an arrow is drawn, to follow its stroke. */
const ARROWS = 2;

const WORDS = {
  en: { check: 'Check', current: 'Current I', voltage: 'Voltage U', junction: 'Junction', loop: 'Loop', erase: 'Erase', parallel: 'In parallel', battery: 'Battery', lamp: 'Lamp', reset: 'Reset', fit: 'Fit', close: 'Close' },
  de: { check: 'Prüfen', current: 'Strom I', voltage: 'Spannung U', junction: 'Knoten', loop: 'Masche', erase: 'Radieren', parallel: 'Parallel', battery: 'Batterie', lamp: 'Lampe', reset: 'Zurücksetzen', fit: 'Alles', close: 'Schließen' },
};

/**
 * A clip: the lesson and station it is recorded on (the station's place on the sheet, from 0; a
 * family's lesson also with its variant `given` and its `level`),
 * what of the page it shows (`REGIONS`), on what screen (`viewport`), what it starts from (`setup`, not recorded), and the gesture. The values are the ones the lessons draw from the
 * seed `clip`.
 */
const CLIPS = [
  {
    id: 'value',
    lesson: 'intro-first-steps',
    station: 1,
    region: 'station',
    run: async (page, w) => {
      // 2 kg of apples at 2.60 € per kilogram.
      await typeInto(page, page.locator('.learn-station.expanded input').first(), '5.20 €');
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
      for (const [k, line] of ['s=45km', 't_1', '=2h', 't_2', '=1h'].entries()) {
        // An index is left with the arrow key; a line ends with Enter.
        await page.keyboard.type(line, { delay: TYPING });
        if (line.startsWith('t_')) await page.keyboard.press('ArrowRight');
        else if (k < 4) await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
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
      for (const keys of ['v=s/', 't_1', null, '+t_2']) {
        if (keys) await page.keyboard.type(keys, { delay: TYPING });
        else await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(400);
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
      for (const x of [0, 200, 400]) await drag(page, [x, 22], [x, 76], ARROWS);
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
      // The source against its current arrow, the resistors with theirs: R1 upwards, R2 and R3 downwards.
      await drag(page, [0, 68], [0, 12], ARROWS);
      for (const [x, y, up] of [[0, 180, true], [200, 40, false], [400, 40, false]]) await drag(page, [x, up ? y + 28 : y - 28], [x, up ? y - 28 : y + 28], ARROWS);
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
      // Up and down the whole range first, so the figure and the plot are seen following it.
      const [min, max] = [Number(await slider.getAttribute('min')), Number(await slider.getAttribute('max'))];
      await slideTo(page, slider, [max, min, min + 0.7 * (max - min), min + 0.3 * (max - min), target]);
      await page.waitForTimeout(1500);
      // The clip shows the slider and its plot; the answer below is checked unrecorded.
      await cut();
      // Twelve volts on 15 Ω and 20 Ω, and on the new R3.
      const amperes = Number((12 / 15 + 12 / 20 + 12 / target).toPrecision(4));
      await typeInto(page, page.locator('.learn-station.expanded input:not([type=range])').first(), `${amperes} A`);
      await check(page, w);
    },
  },
  {
    id: 'draw-place',
    lesson: 'intro-drawing',
    station: 0,
    region: 'editor',
    viewport: DRAWING,
    run: async (page) => {
      await placeParts(page);
      await countParts(page, 3);
    },
  },
  {
    id: 'draw-wire',
    lesson: 'intro-drawing',
    station: 0,
    region: 'editor',
    viewport: DRAWING,
    setup: (page) => placeParts(page),
    run: async (page) => {
      await drawWires(page);
      await countParts(page, 6);
    },
  },
  {
    id: 'draw-inspect',
    lesson: 'intro-drawing',
    station: 0,
    region: 'editor',
    viewport: DRAWING,
    setup: async (page) => {
      await placeParts(page);
      await drawWires(page);
    },
    run: (page) => giveValues(page),
  },
  {
    id: 'draw-frame',
    lesson: 'intro-drawing',
    station: 0,
    region: 'editor',
    viewport: DRAWING,
    setup: async (page) => {
      await placeParts(page);
      await drawWires(page);
      await giveValues(page);
    },
    run: async (page, w, cut) => {
      await frame(page, [[85, 95], [155, 145]], w.battery);
      await frame(page, [[410, 95], [470, 145]], w.lamp);
      await page.waitForTimeout(1500);
      // Right, the drawing takes the figure's place: the clip ends before, the check is unrecorded.
      await cut();
      await check(page, w);
    },
  },
  {
    id: 'asked',
    lesson: 'intro-typing',
    station: 1,
    region: 'station',
    run: async (page, w) => {
      await focusField(page);
      await page.keyboard.type('v', { delay: TYPING });
      await page.waitForTimeout(500);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      await page.keyboard.type('t', { delay: TYPING });
      await page.waitForTimeout(500);
      await check(page, w);
    },
  },
  {
    id: 'own',
    lesson: 'ohm',
    given: 'ui',
    level: 1,
    station: 2,
    region: 'station',
    // Optional, it is not opened by itself once the stations before it are done.
    setup: async (page) => {
      await page.locator('.learn-station').filter({ hasText: /own intermediate result|Eigenes Zwischenergebnis/ }).locator('button, [role=button]').first().click();
    },
    run: async (page, w) => {
      const station = page.locator('.learn-station.expanded');
      await choose(page, station.locator('select').nth(0), 'R');
      await choose(page, station.locator('select').nth(1), 'power');
      // The rear-window heater at 12 V drawing 10.5 A: 126 W.
      await typeInto(page, station.locator('input').first(), '126 W');
      await check(page, w);
    },
  },
  {
    id: 'tendency',
    lesson: 'intro-working',
    station: 3,
    region: 'station',
    run: async (page, w) => {
      // R1 out: less current from the supply, R2 as before. The chips: rises, falls, stays.
      const answers = { I: 1, U_2: 2, I_2: 2 };
      const groups = page.locator('.learn-station.expanded [role=radiogroup]');
      for (let k = 0; k < (await groups.count()); k++) {
        const group = groups.nth(k);
        await pointAndClick(page, group.locator('label').nth(answers[await group.getAttribute('aria-label')]));
        await page.waitForTimeout(300);
      }
      await check(page, w);
    },
  },
  {
    id: 'try',
    lesson: 'intro-working',
    station: 4,
    region: 'figure',
    run: async (page, w, cut) => {
      await pointAndClick(page, page.locator('.learn-circuit button.learn-try'));
      await page.waitForTimeout(800);
      // R2, the middle lamp, double-clicked: its inspector, and twice its resistance.
      const shown = (await page.locator('.learn-station.expanded .learn-question').innerText()).replace(/\s+/g, '');
      const doubled = shown.match(/(\d+)Ω/)?.[1];
      if (!doubled) throw new Error('No value for R2 in the question.');
      const at = await screen(page, [300, 100]);
      await moveTo(page, at.x, at.y);
      await page.mouse.dblclick(at.x, at.y);
      await page.waitForTimeout(600);
      const field = page.locator('.inspector-popover input[type=text]').nth(1);
      await pointAndClick(page, field);
      await field.selectText();
      await page.keyboard.type(`${doubled} Ω`, { delay: TYPING });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      await pointAndClick(page, page.locator('.inspector-popover .inspector-close'));
      await page.waitForTimeout(1800);
      await pointAndClick(page, page.locator('.learn-figure-bar').getByRole('button', { name: w.reset, exact: true }));
      await page.waitForTimeout(1200);
      await cut();
      // 12 V on 15 Ω, twice 20 Ω and 12 Ω.
      await typeInto(page, page.locator('.learn-station.expanded input').first(), `${Number((12 / 15 + 12 / (2 * 20) + 12 / 12).toPrecision(4))} A`);
      await check(page, w);
    },
  },
  {
    id: 'erase-zoom',
    lesson: 'intro-marking',
    station: 0,
    region: 'figure',
    setup: async (page, w) => {
      await tool(page, w.current);
      for (const x of [0, 200, 400]) await drag(page, [x, 22], [x, 76]);
    },
    run: async (page, w) => {
      const marks = page.locator('.learn-circuit .learn-marks > *');
      const before = await marks.count();
      // A click on a mark takes it away.
      await pointAndClick(page, marks.first());
      await page.waitForTimeout(600);
      if ((await marks.count()) >= before) throw new Error('The click took no mark away.');
      // "Erase" takes away what it is dragged across: the other two, along the top.
      await tool(page, w.erase);
      await drag(page, [130, 50], [470, 50], ARROWS);
      await page.waitForTimeout(500);
      if (await marks.count()) throw new Error('Erase left marks.');
      // The mouse wheel zooms, "Fit" shows it all again.
      const middle = await screen(page, [200, 110]);
      await moveTo(page, middle.x, middle.y);
      for (let k = 0; k < 3; k++) {
        await page.mouse.wheel(0, -40);
        await page.waitForTimeout(400);
      }
      await page.waitForTimeout(900);
      await pointAndClick(page, page.locator('.learn-circuit .zoom-controls').getByRole('button', { name: w.fit, exact: true }));
      await page.waitForTimeout(1200);
    },
  },
  {
    id: 'signs',
    lesson: 'intro-marking',
    station: 4,
    region: ['figure', 'station'],
    run: async (page, w) => {
      // Into the top junction I1 (drawn upwards), out of it I2 and I3.
      const selects = page.locator('.learn-station.expanded select');
      for (const [k, sign] of ['+', '−', '−'].entries()) await choose(page, selects.nth(k), { label: sign });
      await check(page, w);
    },
  },
  {
    id: 'frame-card',
    lesson: 'ohm',
    given: 'ui',
    level: 1,
    station: 0,
    region: 'page',
    run: async (page, w) => {
      await page.waitForTimeout(600);
      await pointAndClick(page, page.locator('.learn-circuit .frame-label').first());
      // The card read a while, then closed again.
      await page.waitForTimeout(3500);
      await pointAndClick(page, page.locator('[role=dialog]').getByRole('button', { name: w.close, exact: true }));
      await page.waitForTimeout(800);
    },
  },
];

// ---- The drawing of "Eine Schaltung zeichnen", in drawing units: the battery upright on the
// left, R1 along the top, the lamp R2 upright on the right; their pins on the grid of 40.

const PARTS = [
  { item: 0, at: [120, 120], upright: true },
  { item: 1, at: [280, 80] },
  { item: 1, at: [440, 120], upright: true },
];
const WIRES = [
  [[120, 80], [240, 80]],
  [[320, 80], [440, 80]],
  [[440, 160], [120, 160]],
];
/** The palette's "Frame around selection", after the voltage source, the resistor and the wire. */
const FRAME_ITEM = 3;

/** Each part dragged from the palette, turned upright with R where it stands so. */
async function placeParts(page) {
  for (const part of PARTS) {
    const box = await page.locator('.learn-circuit .palette-item').nth(part.item).boundingBox();
    const to = await screen(page, part.at);
    await moveTo(page, box.x + 24, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(150);
    await moveTo(page, to.x, to.y, 30);
    await page.mouse.up();
    await page.waitForTimeout(600);
    if (part.upright) {
      await page.keyboard.press('r');
      await page.waitForTimeout(600);
    }
    await closeInspector(page);
  }
}

async function drawWires(page) {
  for (const [from, to] of WIRES) await drag(page, from, to, 1.5);
}

/** The battery's voltage and R1's resistance in their inspectors; the lamp's left empty. */
async function giveValues(page) {
  for (const [at, value] of [[[120, 120], '12 V'], [[280, 80], '120 Ω'], [[440, 120], null]]) {
    await click(page, at);
    await page.waitForTimeout(600);
    const field = page.locator('.inspector-popover input[type=text]').nth(1);
    if (value) await typeInto(page, field, value);
    else await moveTo(page, ...(await centre(field)));
    await page.waitForTimeout(1000);
    await closeInspector(page);
  }
}

/** The parts within the rectangle selected, framed, and the frame labelled. */
async function frame(page, [from, to], label) {
  await drag(page, from, to);
  await pointAndClick(page, page.locator('.learn-circuit .palette-item').nth(FRAME_ITEM));
  await page.waitForTimeout(500);
  await choose(page, page.locator('.inspector-popover select'), { label });
  await closeInspector(page);
}

async function closeInspector(page) {
  const close = page.locator('.inspector-popover .inspector-close');
  if (await close.count()) await pointAndClick(page, close.first());
}

/** The parts and wires drawn must be `n`. */
async function countParts(page, n) {
  const count = await page.locator('.learn-circuit svg.schematic-canvas g.part').count();
  if (count !== n) throw new Error(`${count} parts and wires drawn, not ${n}.`);
  await page.waitForTimeout(1200);
}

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
  // A part dragged from the palette is a native drag: no mouse moves then, only drag events.
  addEventListener('dragover', show, true);
  addEventListener('drop', () => (dot.style.transform = 'scale(1)'), true);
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

/** A drag from one point of the drawing to another; `slow` times as long as usual. */
async function drag(page, from, to, slow = 1) {
  const a = await screen(page, from);
  const b = await screen(page, to);
  await moveTo(page, a.x, a.y, 18 * slow);
  await page.mouse.down();
  await page.waitForTimeout(120 * slow);
  await moveTo(page, b.x, b.y, 14 * slow);
  await page.mouse.up();
  await page.waitForTimeout(350 * slow);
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

async function centre(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
}

/** A choice in a select: pointed at, then chosen (its list is drawn outside the page). */
async function choose(page, select, value) {
  await moveTo(page, ...(await centre(select)));
  await page.waitForTimeout(400);
  await select.selectOption(value);
  await page.waitForTimeout(700);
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
  await page.keyboard.type(text, { delay: TYPING });
  await page.waitForTimeout(500);
}

/** The slider dragged to each of `values` in turn, with a pause at each. */
async function slideTo(page, slider, values) {
  const [box, min, max] = [await slider.boundingBox(), Number(await slider.getAttribute('min')), Number(await slider.getAttribute('max'))];
  const x = (v) => box.x + 8 + ((box.width - 16) * (v - min)) / (max - min);
  const start = Number(await slider.inputValue());
  await moveTo(page, x(start), box.y + box.height / 2);
  await page.mouse.down();
  for (const value of values) {
    await moveTo(page, x(value), box.y + box.height / 2, 60);
    await page.waitForTimeout(900);
  }
  await page.mouse.up();
  // Exactly there, as a learner would nudge it with the arrow keys.
  await slider.fill(String(values.at(-1)));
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

/** What of the page each region of a clip is. */
const REGIONS = { figure: '.learn-circuit', station: '.learn-station.expanded', editor: '.learn-build-editor' };

/** The box a clip shows: a region, the box around several, or the whole `page`. */
async function regionOf(page, region, viewport) {
  if (region === 'page') return { x: 0, y: 0, width: viewport.width, height: viewport.height };
  const parts = [region].flat().map((r) => page.locator(REGIONS[r]).first());
  // In sight first, so a click in it does not scroll it away from where the clip is cut.
  for (const part of parts) await part.evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
  await page.waitForTimeout(300);
  const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
  const [left, top] = [Math.min(...boxes.map((b) => b.x)), Math.min(...boxes.map((b) => b.y))];
  const [right, bottom] = [Math.max(...boxes.map((b) => b.x + b.width)), Math.max(...boxes.map((b) => b.y + b.height))];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Records `clip`: the frames Chrome paints while the gesture runs (a screencast, a frame on each
 * change), each with its time, so the video keeps the pace of the gesture.
 */
async function record(browser, base, clip, language, theme, dir) {
  const viewport = clip.viewport ?? VIEWPORT;
  const context = await browser.newContext({ viewport, colorScheme: theme });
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
    await page.goto(`${base}#/electrical/lesson/${clip.lesson}?seed=${SEED}&given=${clip.given ?? 'any'}${clip.level ? `&level=${clip.level}` : ''}`);
    await page.locator('.learn-station').first().waitFor();
    // T1 and T2 have no figure.
    if (await page.locator('.learn-circuit').count()) await page.locator('.learn-circuit svg.schematic-canvas').waitFor();
    await page.waitForTimeout(1500);
    // A lesson that opens with a word of welcome: read, and closed.
    const welcome = page.locator('.learn-overlay[role=dialog]');
    if (await welcome.count()) {
      await welcome.getByRole('button').last().click();
      await page.waitForTimeout(500);
    }
    // The stations before it solved, with the test buttons, which then go out of sight, as do the
    // spotlights: the clip shows the gesture alone.
    for (let k = 0; k < clip.station; k++) {
      await page.locator('.learn-station.expanded').getByRole('button', { name: 'Solve', exact: true }).click();
      await page.waitForTimeout(700);
    }
    await page.addStyleTag({ content: '.learn-test, .learn-spotlights { display: none !important; }' });
    await page.waitForTimeout(600);
    // What the clip starts from, done unrecorded.
    if (clip.setup) {
      await clip.setup(page, WORDS[language]);
      await page.waitForTimeout(800);
    }
    const region = await regionOf(page, clip.region, viewport);

    const frames = [];
    const cdp = await context.newCDPSession(page);
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const file = join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      frames.push({ file, time: metadata.timestamp });
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: viewport.width, maxHeight: viewport.height });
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
    return { frames, region, viewport };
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
function encode({ frames, region, viewport }, dir, out) {
  if (frames.length < 2) throw new Error('No frames recorded.');
  const list = frames.map((f, k) => `file '${f.file}'\nduration ${((frames[k + 1]?.time ?? f.time + 1) - f.time).toFixed(3)}`);
  // The concat demuxer takes the last file's duration only if it is named once more.
  writeFileSync(join(dir, 'frames.txt'), `${list.join('\n')}\nfile '${frames.at(-1).file}'\n`);
  const even = (n) => 2 * Math.floor(n / 2);
  const crop = [even(region.width), even(Math.min(region.height, viewport.height - region.y)), even(region.x), even(region.y)].join(':');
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
