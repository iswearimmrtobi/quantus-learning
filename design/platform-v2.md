# Platform v2: lessons as data

The design of the next pack format, agreed in outline and not built yet. A lesson becomes a data file that
combines building blocks the app provides; only advanced lessons add a small TypeScript script, run
in a sandbox. How the platform works today is in [platform.md](platform.md).

## Context

Packs today are TypeScript programs (`content/<subject>/`, built to `pack.js` and `import()`ed by
`src/packs/loader.ts`). A lesson is 300–900 lines: texts inline as `{ en, de }`, per-variant
`switch`es, `drawUntil` loops, list juggling for wrong answers. Kirchhoff alone has 108 `en:` texts in
649 lines. No teacher wants to write that. The problems:
1. Texts are mixed with the task.
2. Pack code runs in the learner's page.
3. A lesson needs several files.
4. Its structure is free-form.

The goal isn't less porting work: lessons should **not be programs at all**. A lesson
declares a task, and a GUI lesson editor (an idea for later) could edit the same files.

## The principle: lessons combine, the app computes

- **The intelligence moves into the app,** as trusted building blocks written once by developers
  and reviewed in this repo:
  - value draws (pick, range, E-series, "nice" values)
  - circuit shapes (loop, series, parallel, named topologies such as bridge, two-loop, star-delta)
  - logic functions
  - **station kinds that work out their own answers, wrong options and working.** For example a
    `kv-neighbours` station computes the right rows and plausible wrong ones itself.
- **A lesson only chooses and combines:** which variants, which scenarios with which values, which
  circuit, which stations in which parts, which hints and cards.
- **The blocks cover every official lesson.** Electrical, maths and digital-intro are written in
  YAML only, with no script. If an official lesson needs something new, it becomes a block in the app.
- **Advanced lessons can add a script,** in TypeScript, run in **QuickJS compiled to WASM** (see
  "Scripts" below). A script only computes data for the YAML's slots. It never writes texts and
  never decides the page structure.

## A pack

```
<pack>/
  pack.yaml               # id, version, format, languages, levels, milestones, world, order, builds-on
  locales/de.yaml         # every text of the pack, one file per language
  locales/en.yaml
  cards.yaml              # the info cards: formula, symbols, figure; texts by key
  einfuehrung/<id>.yaml   # introductory lessons: the same lesson format, without draws
  lessons/<id>.yaml       # one file per lesson
  exams/<id>.yaml         # a story told once, parts a), b), c) taken from lessons
```
Texts the app shares (the intro line, the figure caption, the default title, question and hints of
the "Gegeben", "Gesucht" and "Eigenes Zwischenergebnis" stations) live in the **app's** locales,
not in every pack, as they do today in `content/electrical/common.ts`.

## The lesson file: B1 Ohm in full (replaces ~340 lines of `ohm/generator.ts` + `scenarios.ts`)

```yaml
id: ohm
family: B1
cards: [quantities, ohm, units]

variants:                          # "Gegeben": what is given, what is asked
  ui: { asks: resistance, open: [R] }
  ur: { asks: current }
  ir: { asks: voltage, open: [U] }

scenarios:                         # texts in the locales under scenario.<id>
  cutter:      { voltages: [6, 9, 12], current: 1..4 step 0.5 }
  toaster:     { voltages: [230],      current: 2.5..5.5 step 0.1 }
  rear-window: { voltages: [12],       current: 5..12 step 0.5 }
  # ...

values:
  u:     { pick: scenario.voltages, unit: V }
  i:     { draw: scenario.current,  unit: A }
  r:     { is: u / i,     unit: Ω }
  lower: { is: u * 0.8,   unit: V, digits: 3 }
nice:                              # drawn again until these have at most 3 digits
  ui: [i]
  ur: [r]
  ir: [i, r]

circuit:
  loop:
    - { id: U, kind: voltageSource, u: u, frame: source, label: scenario.source, card: quantities }
    - { id: R, kind: resistor,      r: r, frame: device, label: scenario.device, card: ohm }

text: text.{variant}

parts:
  - title: part.a
    task: task.given
    stations:
      - given: { ui: [u, i], ur: [u, r], ir: [i, r] }
      - asked: [asks]
  - title: part.b
    task: task.calculate.{asks}
    stations:
      - value:
          id: asks
          part: R
          quantity: asks
          question: question.{asks}
          formula: { resistance: r = u / i, current: i = u / r, voltage: u = r * i }
          hints:
            - { text: hint.law, card: ohm }
            - { text: hint.solved-for, card: ohm }
            - formula
      - milliamperes: { when: asks == current and i < 1 }
      - own
  - title: part.c
    stations:
      - tendency:
          id: lower
          question: question.lower
          change: { U.u: lower }
          ask: [R.current, R.resistance]
          hints:
            - { text: hint.lower.1, card: quantities }
            - { text: hint.lower.2, card: ohm }
            - hint.lower.3

further:
  - value:
      id: double
      part: R
      quantity: current
      change: { R.r: 2 * r }
      formula: i = u / (2 * r)
      question: question.double
      hints: [hint.double.1, { text: hint.double.2, card: ohm }, formula]
```

What the app derives so that the lesson doesn't have to write it:
- the Lösungsweg (`worked(...)`) and the solution text from `formula` and the values
- the station titles from the quantity ("Widerstand $R$")
- the decoys for "Gegeben"
- the shuffled options of the tendency station
- the locks: `after` defaults to the stations of the earlier parts.

Keys are relative to the lesson: `hint.law` means `ohm.hint.law`. `{…}` inside a key looks up a
value, so `task.calculate.{asks}` becomes `task.calculate.current`.

**The same pattern for logic: D26 KV map** (replaces ~90 dense lines):
```yaml
id: kv-map
family: D26
cards: [kv-map, row-index]
variants:
  three: { inputs: [A, B, C] }
  four:  { inputs: [A, B, C, D] }
values:
  f:   { logic-function: { inputs: inputs, ones: { three: 3..5, four: 5..9 } } }
  row: { row-of: f }
text: text
figure: { truth-table: f }
parts:
  - title: part.a
    stations:
      - kv-neighbours: { id: neighbours, row: row, hints: [hint.n1, { text: hint.n2, card: kv-map }, hint.n3] }
  - title: part.b
    stations:
      - kv-fill: { id: fill, function: f }
```

## Scripts: TypeScript in QuickJS (only for advanced lessons)

- **Where it plugs in:** a lesson names a script, `script: lessons/<id>.ts`. YAML slots then take
  values from it: `values: { groups: { script: groups } }`, `options: { script: wrongRows }`,
  `circuit: { script: network }`.
- **What a script looks like:**
  ```ts
  import type { Context, LogicFunction } from '@quantus-learning/script';  // types only
  export function groups(ctx: Context): number[][] {
    const f = ctx.values.f as LogicFunction;
    // ... any logic, loops, helpers
  }
  ```
  - The script gets `ctx`: `random` (the seeded generator, provided by the app),
    `variant`, `scenario`, and the values drawn so far.
  - It returns plain JSON, which is checked against the schema of the slot it fills.
    Texts only come back as `{ key, params }`, so wording stays in the locales.
- **Build:** esbuild (already used by `scripts/build-packs.mjs`) bundles each script to one plain
  JS string inside `pack.json`, without imports. The types come from a `.d.ts` the SDK publishes,
  so authors get type checks and autocomplete in their editor.
- **Run:**
  - The app lazily loads the QuickJS WASM module (`quickjs-emscripten`, roughly 0.5–1 MB) only when
    a lesson with a script opens.
  - Each run gets a fresh context, holding only the script and `ctx`. There is no `fetch`, DOM,
    storage, `Date` or `Math.random`.
  - It has a memory limit, a stack limit, and an interrupt deadline of e.g. 200 ms. A script that
    breaks a limit or throws gives an error card with its message.
- **Determinism:** randomness only from `ctx.random`, so fingerprints work the same for scripted
  lessons.
- **Who runs scripts:** the manifest says `scripts: true` for a pack that has any, and the start page
  can show it. `config.json` gets `allowScripts` (default true; a host can switch it off), and a
  pack with scripts then loads its script-free lessons only.
- **Tests:** the same generic test over every lesson runs scripted ones through QuickJS too
  (Vitest, node).

## Texts and locales

```yaml
# locales/de.yaml
ohm:
  title: Ohmsches Gesetz
  summary: Spannung, Strom und Widerstand einer Last, mit U = R·I.
  variants: { ui: Spannung und Strom, ur: Spannung und Widerstand, ir: Strom und Widerstand }
  scenario:
    toaster:
      setting: Ein Toaster bräunt zwei Scheiben Brot mit seinem Heizelement.
      source: Steckdose
      device: { nom: das Heizelement, acc: das Heizelement, at: am Heizelement }
  text:
    ui: "{setting} {device.nom|capital} liegt an {u} und nimmt einen Strom von {i} auf."
    ur: "{setting} {device.nom|capital} hat einen Widerstand von {r} und liegt an {u}."
    ir: "{setting} {device.nom|capital} hat einen Widerstand von {r}; es fließt ein Strom von {i}."
  task:
    given: Benennen Sie Gegebenes und Gesuchtes mit Formelzeichen.
    calculate:
      current: Berechnen Sie den Strom durch {device.acc}.
```
```yaml
# locales/en.yaml: no cases. {device.acc} falls back to the plain name
ohm:
  scenario:
    toaster:
      device: the heating element
```
- **Placeholders:**
  - `{u}` is a value, formatted by the app with its unit per language: `230\,\mathrm{V}`, a decimal comma in German.
  - `{device.acc}` is a grammar form. If a language doesn't have that form, the plain name is used.
  - `{rows|list}` is a list joined per language: "3, 5 und 7".
  - `|capital` capitalises the first letter.
  - `$…$` is LaTeX, with `\sym{r}` as today.
- **Fallback:** `pack.yaml` names its languages and a fallback. The build lists every missing key per
  language; a key missing in the fallback language is an error.
- **Translators** get one file per language and never see structure or logic.

## Cards, Einführung, exams

- **`cards.yaml`:** per card its id, formula, symbols (symbol, unit, name key) and an optional
  figure (a circuit as in a lesson). Body, more and example are under `card.<id>` in the locales.
- **Einführung:** the same lesson format, with fixed values instead of draws.
- **Exam:** one story (text key plus scenarios and values), its parts each naming a lesson's stations, and
  `carry` for the later parts that use earlier results. This still has to be worked out against
  `content/electrical/exams/motorhome.ts`.

## Loading and security

1. **Build** (`npm run packs` or the pack server): YAML is checked against the JSON Schema; every key
   used must exist; every station kind must be known to this app version. The output is a single
   `pack.json`. It holds no JavaScript the page runs: a lesson's script is only a string for QuickJS.
2. **The app** gets it with `fetch` + `JSON.parse` (no `import()` any more) and checks it against the
   same schema again, because a server is never trusted. It refuses packs that are too large,
   unknown kinds or an unknown format.
3. **The lesson interpreter** (app code) turns lesson + seed + variant into today's `Sheet`. Redrawing
   until values are "nice" is capped (e.g. 1000 tries, then an error card).
4. **Rendering:** texts are plain text with `$…$` only, no HTML. KaTeX keeps `trust: false` (the
   default in `quantus/desktop/src/components/Katex.tsx`), plus limits on size and macro expansion.

Then a pack can do this:
- show wrong or offensive text
- give a broken task (shown as an error)
- run a script that burns up to its time limit.

A pack can't:
- run code in the page (scripts only run inside QuickJS)
- read storage or results
- reach the network
- change the layout.

## What moves where

| Today (in each pack) | Then |
|---|---|
| `sdk/values`, `sdk/scenarios`, `sdk/random`, `sdk/circuit`, `sdk/logic`, `sdk/builders` | the app's interpreter and blocks |
| the helpers of each lesson (wrong options, neighbours, topologies) | station kinds and blocks in `src/kinds/` and in the app |
| `common.ts` texts | the app's locales |
| a `*.test.ts` per lesson | one generic test over every lesson (8 seeds against the engine, fingerprints) |
| `content/**/*.ts` | `content/**/*.yaml` |

All packs get rewritten. Fingerprints may change, and saved sheets are reset with the existing notice.

## Open questions

- Should the blocks in the app be fine-grained (many small stations and shapes) or coarser (whole
  topologies)? This decides how much a lesson can vary without a PR.
- How exams carry values between parts.
- The exact expression syntax (`u / i`, `asks == current and i < 1`): arithmetic, comparison,
  `and`/`or`, nothing more.
- Which lessons of today need which new blocks: an inventory over all three packs.


## Next

- An inventory: for every lesson of today, the blocks and station kinds it needs.
- The spec worked out in full, the JSON Schemas, and the examples (B1 Ohm, D26 KV map, one made-up
  scripted lesson), with a test that validates them.
- A spike that runs the example script in `quickjs-emscripten` with its limits, for size and time.
- Later: a GUI lesson editor that edits the same files.
