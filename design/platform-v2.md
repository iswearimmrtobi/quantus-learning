# Platform v2: lessons as data

The design of the next pack format, agreed in outline and not built yet. A lesson becomes a data file that
combines building blocks the app provides; later, advanced lessons may add a small TypeScript script,
run in a sandbox (v2.1). The Formelsammlung grows into a book a subject can be learnt from, and a
desktop editor lets teachers write and test lessons without code. How the platform works today is
in [platform.md](platform.md); the work is milestone M21 in [PLAN.md](../PLAN.md).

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
declares a task, and a desktop lesson editor (below) edits the same files.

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
- **Advanced lessons can add a script (v2.1),** in TypeScript, run in **QuickJS compiled to WASM** (see
  "Scripts" below). A script only computes data for the YAML's slots. It never writes texts and
  never decides the page structure.

## A pack

```
<pack>/
  pack.yaml               # id, version, format, licence (required), languages, levels, milestones, world, order, builds-on
  locales/de.yaml         # every text of the pack, one file per language
  locales/en.yaml
  book/book.yaml          # the Formelsammlung: its chapters in order
  book/<chapter>.yaml     # a chapter's topics: their blocks and figures, by id
  book/de/<chapter>.md    # a chapter's prose, one Markdown file per language
  book/en/<chapter>.md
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

`card:` names a topic of the Formelsammlung: `ohm`, a section of it `ohm#solved-for`, or another
pack's `electrical:ohm`.

**Expressions** (`is:`, `when:`, `formula:`, `change:`, decoys, plot curves) are one
dialect everywhere, parsed by the engine: numbers and value names, `+ - * / ^`, comparisons,
`and`/`or`, and the functions `sqrt abs min max round floor ceil log exp sin cos`, with `sum`
over an item list. Nothing else.

**Blocks are small:** stations are single pieces (`value`, `tendency`, `given` …) a lesson combines.
A circuit is either a named topology (`loop`, `series`, `parallel`, `bridge`, `two-loop`,
`star-delta`, …) or a free circuit drawn in the editor and stored as Quantus elements, its parts'
values bound to value names (`R.r: r`).

**Decoys:** a kind makes its own wrong options; a lesson whose kind's defaults don't fit may add
`decoys: [u * i, i / u]` as expressions.

**YAML, restricted:** YAML 1.2 core schema (so `no` stays a string), no anchors, aliases, merge keys
or tags. Files stay simple, and the editor writes them back exactly.

**Ranges are compact strings,** parsed and checked by the build and shown as fields in the editor:
`1..4 step 0.5`, a list `[6, 9, 12]`, an E-series `E12(100..10k)`.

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

## Scripts: TypeScript in QuickJS (v2.1, only for advanced lessons)

Not part of v2: the official packs need no script, so the data format ships first. The editor never
edits scripts; it opens them in the system's editor. Fixed rules for when they come:
- Official packs never use scripts; whatever an official lesson needs becomes an app block.
- Scripts fill lesson slots only, never the Formelsammlung.
- Each run has 200 ms, plus memory and stack limits; a host can switch scripts off (`allowScripts`).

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

## The Formelsammlung: a book of topics

Today a card is one formula, its symbols, a circuit and a few paragraphs. In v2 the Formelsammlung
is enough to **learn the whole subject from**; the cards become compact views of it.

### Chapters, topics, cards

- **One book per pack.** `book/book.yaml` lists the chapters in order.
- **A chapter** is one page (e.g. "Grundstromkreis") made of several **atomic topics** (Ohm's law,
  electrical power, …).
- **A topic** is a list of blocks, with an id, a title and optional `needs:` and `aliases:`.
- **A card** is a compact view of one topic: the blocks the author marks `card: true` (typically the
  formula, its symbols, one figure). The rest shows only in the full view.
- Lessons, hints and exams link topics, not chapters: `ohm`, `ohm#solved-for`, `electrical:ohm`.
- **Ids are stable.** A renamed topic lists its old ids under `aliases:`, so lessons and saved
  links keep working. The build fails on any reference that leads nowhere.

### Files: structure in YAML, prose in Markdown

Prose by locale key is unworkable for a book, so a chapter's prose is **Markdown, one file per
language**. Structure and figures are defined once, in the chapter's YAML, and placed from both
languages by id:

```yaml
# book/basic-circuit.yaml
topics:
  ohm:
    needs: [quantities]
    blocks:
      law:     { formula: U = R \cdot I, card: true }
      symbols: { symbols: [U, R, I], card: true }           # names and units from the quantities
      ui-plot:
        card: true
        plot:
          x: { name: I, unit: A, range: 0..2 }
          params: { r: { range: 10..100, value: 47, unit: Ω, slider: true } }
          curves: [{ y: r * x, label: U(I) }]
          points: [{ at: [1, r], label: operating-point }]
      solve:
        derivation:
          - { step: U = R \cdot I }
          - { step: I = \frac{U}{R}, reason: "| : R" }
      check:   { quick: value, question: check.ohm, expect: 12 / 47, unit: A }
```
````markdown
<!-- book/de/basic-circuit.md -->
# Grundstromkreis

## Ohmsches Gesetz {#ohm}

Fließt durch einen **Widerstand**{term} ein Strom, fällt an ihm eine Spannung ab …

{{law}}
{{symbols}}

Je größer $R$, desto steiler die Gerade:

{{ui-plot}}
````
- **The Markdown is CommonMark without raw HTML:** paragraphs, lists, emphasis, links, `$…$`,
  headings `##` (a topic) and `###` (a section, `{#id}` for `topic#section`). No images (they are
  blocks), no footnotes.
- A heading `## … {#id}` starts a topic; its text is the topic's title in that language.
- A line `{{id}}` places a block of the chapter's YAML. A block that holds text of one language
  only (a table, an example) may instead be written inline as a fenced block (```` ```table ````).
- Short texts inside a YAML block (a plot label, a quick check's question) are keys under
  `book.<chapter>.` in the pack's locales, as in lessons.
- `[[topic]]` links another topic. `**Knoten**{term}` at a definition marks a term for the
  glossary; its entry is the sentence around it.
- Values and units are formatted per language as in lessons (`{230 V}` gives a decimal comma in
  German).
- The build checks the book with the lessons (see "Build checks").

### Blocks (v1)

| Block | What it shows |
|---|---|
| text, note, pitfall | paragraphs; a note or a typical mistake set apart |
| formula | one formula on its own line |
| derivation | aligned steps, each with a short reason (`\| : R`) |
| symbols | the legend: symbol, name, unit |
| table | a free table with LaTeX cells (E-series, typical values) |
| example, steps | a worked example, step by step |
| plot | several curves (expressions over x, with params) and a legend, data series, marked points, horizontal and vertical lines; computed by the engine as `src/Graph.tsx` does. No shaded areas yet |
| bode, phasor | from Quantus's `BodePlot`, `PhasorDiagram` |
| geometry | points, lines, circles, angles, polygons in the object format of Quantus's `GeometryPlot`, drawn in Quantus and stored as its objects |
| circuit | a named topology or raw Quantus elements, with the figure's marks (arrows, frames, labels) |
| logic | KV map, truth table, gate circuit (Quantus's `KvMap`, `LogicTable`, `LogicCircuit`) |
| diagram | a block diagram: boxes at grid positions, arrows routed between them (signal, energy flow) |
| image | SVG or PNG from the pack; SVG sanitised; `alt` and `source`/`licence` required and shown |
| side-by-side | a text next to a figure on wide screens, stacked on phones |
| quick | "Kurz geprüft": an unscored check, `value` or `choice` only |

Not in v1: video, shaded plot areas, timing diagrams (with sequential logic, M19), symbols in a
formula that show their name when tapped (the symbol table stands under the formula).

### Interactive, but fixed

- A **slider** moves a named parameter; it drives plot curves and a circuit's part values, and the
  engine shows the solved circuit.
- **Quick checks** are checked like a value or choice station and never scored or saved.
- Nothing is drawn by seed: a topic's values are fixed.

### Around a topic

- **Derived links:** the lessons that practise it (those linking it), its prerequisites (from the
  `buildsOn` of those lessons, overridden by `needs:`), and `[[topic]]` cross links.
- **Search** over every topic's text, symbols and formulas (`searchText` in `src/formulary.ts`
  extended).
- **Print** a chapter, or only its cards.
- **Read marks:** a local tick per topic, no statistics.
- **Glossary, generated:** topic titles, the names in symbol tables, and the terms marked `{term}`,
  each pointing to where it is defined. It replaces a hand-written glossary.

### Where the learner sees it

- **On a sheet:** a linked topic opens as its card in today's overlay; "Im Buch öffnen" shows the
  full topic in a side panel, without leaving the sheet.
- **Exam mode and level 4:** cards only, like a printed Formelsammlung; no full chapters, no quick
  checks.
- **The Formelsammlung page** of a subject: the chapters in the book's order, the search, the
  glossary.
- **Teachers:**
  - The answer key and its print include the answers of the quick checks of linked topics.
  - A shared link may set the book to "cards only" or "closed", as for a test lesson.
  - The link builder prints the cards a lesson links as a one-page handout.
- **Offline:** when the site becomes a PWA (13.5), the cached `pack.json` holds the book with its
  images, so it works offline too.

### The app's own book

The shared Einführung T1/T2 belongs to the app, so the app has a small book of its own
("Bedienung": the editor, arrows, units, the levels). Any pack links it as `app:<topic>`.

### Content

The official chapters are written **from scratch**, one at a time, by the author with Claude, using
new skills `create-topic` and `review-topic`; each chapter is approved before the next.
Today's cards serve as notes only. Electrical comes first. **A subject leaves `debugOnly` only with
its Formelsammlung written and reviewed** (maths and digital-intro included).

## Einführung and exams

- **Einführung:** the same lesson format, with fixed values instead of draws.
- **Exam:** one story told once, in parts a), b), c). Each part is a lesson drawn in a variant and
  in a scenario of the exam's own, with only some of its stations. Its values may be bound to
  earlier parts' values. There is no single exam circuit: each part draws its lesson's circuit,
  and the circuits stay consistent through the bound values and `continues:`. The Wohnmobil
  (`content/electrical/exams/motorhome.ts`) in this format:
  ```yaml
  # exams/motorhome.yaml: texts under motorhome.* (title, story, task.<part>, scenario.<part>, text.<part>)
  id: motorhome
  parts:
    a:
      lesson: real-source
      variant: terminal
      scenario: { ... }               # the shape real-source's scenarios have
      stations: [given, asked, drop, inner, load-resistance]
      asked: [Ri, RL]
    b:
      lesson: line
      variant: cable
      scenario: { ... }
      with:  { u: a.uq }              # a)'s true value
      carry: { ri: a.inner }          # the answer to a)'s station inner (Folgefehler)
      continues: a                    # the drawing (A27) starts from a)'s
      stations: [given, asked, model, core, current, drop, load-voltage]
      asked: [dU, UL]
      text: text.b                    # its own text; {ri} reads "$R_i$ aus a)"
    c: { lesson: parallel, variant: powers, scenario: { ... }, stations: [given, asked, branch-current, total-current, fuse], asked: [I] }
    d: { lesson: energy, variant: power, scenario: { hours: 10..14 }, stations: [given, asked, current, energy, lasts], asked: [t] }
    e:
      lesson: kirchhoff
      variant: sources
      scenario: { ... }
      with:  { u2: a.uq, r3: b.rl }
      carry: { r2: a.inner, r_core: b.core }
      continues: b
      stations: [given, asked, junctions, loops, arrows, load-current, source-current, charging]
  ```
  - **`scenario:`** has the shape of the lesson's scenarios, and its texts are the exam's. The
    lessons' `motorhome` scenarios (and energy's `motorhome` night) become the exam's own.
  - **`stations:`** keeps stations by id from anywhere in the lesson, across its parts. The models
    (A1) that complete the figure stay automatically, and `after` passes through the stations
    left out. **`asked:`** narrows Gesucht (A28) to these quantities.
  - **`with: { v: x.w }`:** the lesson value `v` is not drawn but takes part x's value `w`. The
    `is:` values are recomputed from it, and `nice` redraws only the values still free.
  - **`carry: { v: x.station }`:** like `with`, the true value being the expected answer of the
    value station `station` of part x. If the learner's last answer there is a wrong value (not
    solved, solution not seen), their own number is used and everything derived from `v` is
    recomputed, so an earlier mistake doesn't count twice (Folgefehler). Elements bound to `v`
    are open in A27, since no text gives them. One carry covers every element bound to the same
    value (both cable cores).
  - **`continues: x`:** the drawing (A27) starts from part x's as the learner left it.
  - **`text:`** (optional) replaces the lesson's text. A placeholder of a carried value reads as
    its symbol and the part it comes from ("$R_i$ aus a)"), not its number.
  - The exam is offered once the lessons of its parts are done; the file doesn't list them.
  - Build checks: the lesson, variant and stations exist; `with` and `carry` name values of the
    lesson and only earlier parts; a carry's station is a value station with the value's unit;
    the scenario fits the lesson's shape. The generic test and the fingerprints cover exams as
    they cover lessons.

## The lesson editor

A desktop app for teachers who want to write and test lessons without code or a terminal. It has
to work; it doesn't have to be pretty.

### Platform

- **Tauri,** in `editor/` in this repo, as Quantus's desktop is. The UI is the same Vite and React
  as the learner's app and reuses its components; the engine is the same **WebAssembly** build, so
  the editor behaves exactly as the site.
- Released with the app (same version, same pack format), for **Linux and Windows**, unsigned
  and without auto-update, from the GitHub release; it says when a newer release exists. UI in
  German and English, from the app's locales. No macOS build.

### Files

- It opens a **pack folder on disk** and edits its YAML and Markdown in place. YAML keeps its
  comments and order (the `yaml` library's Document API), so hand edits and git diffs stay clean.
- It watches the folder and reloads files changed outside; if a file has unsaved edits too, it
  asks.
- Undo and redo per file.
- No git. **Export** builds the pack and writes a zip for a packs server, **for a chosen app
  version** (the school's): it fails, naming them, if the pack uses kinds or blocks that version
  lacks.
- The **official packs** of its version are built in, read-only: to browse, preview, copy a lesson
  from and link topics of.

### Lessons

- **Forms generated from the JSON Schema;** each station kind declares its fields, so a new kind
  in the registry gets a form for free. A few widgets are made by hand:
  - **values**: a table (name, draw/pick/is, unit, digits) with sample draws beside it
  - **scenarios**: a table of scenarios and their ranges, their texts next to it
  - **parts and stations**: a list per part; adding a station picks a kind from the registry
  - **texts**: both languages side by side, missing ones marked, placeholders (`{u}`,
    `{device.acc}`) completed as you type
- **Circuits and geometry are drawn** in the embedded Quantus editors; a part's value is bound to a
  value name. Geometry needs Quantus's `GeometryView` to export and import its objects (a Quantus
  task first); until then the editor has no geometry block.
- **A new lesson starts as a copy** of an existing one, own or official, under a new id.
- **Live preview:** the real worksheet beside the forms.

### Formelsammlung

Markdown on the left, with buttons that insert blocks; the rendered chapter on the right. A figure
block (plot, circuit, geometry, diagram) opens its own visual editor.

### Testing

- Pick a seed and a variant, see the sheet, solve it in teacher mode.
- The seed gallery, as `#/dev/<subject>/lesson/<id>`.
- **Test:** runs the same generic test as `npm test` (a sample of seeds solve, answers in range,
  every key and link exists) and lists what fails, linked to the field.
- Validation errors from the schema and the build checks show live, at their field.
- Fingerprints are accepted on the command line only (`npm run fingerprints`); the editor just
  warns "task changed: saved sheets will be reset".

## Teacher packs: where they run

Teacher packs never reach the public site; the public site loads official packs only. There are
two ways:
1. **The school** runs the app and the packs server; teachers' exported zips are put onto the
   packs server. How they get there is the school's business.
2. **A teacher self-hosts** the whole Docker stack.

The packs server (`packs-server/`) accepts **folders and zips** in its mounted directory: a zip is
unpacked, checked and built like a folder, keeping the last good build if it fails. There is no
upload endpoint.

- **A teacher pack is a subject of its own.** It may link official topics (`electrical:ohm`) but
  can't add lessons to an official subject; not in v2.
- **Updates** follow the official rule: a changed task resets saved sheets with the notice.
- **An app older than the pack** refuses it with a clear message; the editor's export for a chosen
  app version avoids that.

## Build checks

| Error: the pack isn't built | Warning: listed, the pack is built |
|---|---|
| schema violation, unknown kind or block, unknown format | a text missing in a language other than the fallback |
| a broken link, topic id, alias or block reference | a lesson that links no topic |
| LaTeX that doesn't render (KaTeX at build time) | |
| a text missing in the fallback language | |
| a block not placed in every language's Markdown | |
| the generic test failing (seeds that don't solve, answers out of range) | |

## Loading and security

1. **Build** (`npm run packs` or the pack server): YAML is checked against the JSON Schema; every key
   used must exist; every station kind and block must be known to this app version. The output is
   a single `pack.json`, naming its format and the kind and block ids it uses. It holds no
   JavaScript the page runs (in v2.1 a lesson's script is only a string for QuickJS).
2. **The app** gets it with `fetch` + `JSON.parse` (no `import()` any more) and checks it against the
   same schema again, because a server is never trusted. It refuses packs that are too large,
   unknown kinds or blocks, or an unknown format, saying which and that the app needs updating.
3. **The lesson interpreter** (app code) turns lesson + seed + variant into today's `Sheet`. Redrawing
   until values are "nice" is capped (e.g. 1000 tries, then an error card).
4. **Rendering:** texts are plain text with `$…$` only, no HTML; the Formelsammlung's Markdown is
   rendered without raw HTML, and SVG images are sanitised. KaTeX keeps `trust: false` (the
   default in `quantus/desktop/src/components/Katex.tsx`), plus limits on size and macro expansion.

Then a pack can do this:
- show wrong or offensive text
- give a broken task (shown as an error)
- (v2.1) run a script that burns up to its time limit.

A pack can't:
- run code in the page
- read storage or results
- reach the network
- change the layout.

## What moves where

| Today (in each pack) | Then |
|---|---|
| `sdk/values`, `sdk/scenarios`, `sdk/random`, `sdk/circuit`, `sdk/logic`, `sdk/builders` | the app's interpreter and blocks |
| the helpers of each lesson (wrong options, neighbours, topologies) | station kinds and blocks in `src/kinds/` and in the app |
| `common.ts` texts | the app's locales |
| `InfoCard`s in `subject.ts` | topics of the Formelsammlung (`book/`), written anew |
| a `*.test.ts` per lesson | one generic test over every lesson (8 seeds against the engine, fingerprints) |
| `content/**/*.ts` | `content/**/*.yaml` |

All packs get rewritten and switch **in one release**; the TypeScript format is then removed.
Fingerprints are accepted again, and saved sheets are reset with the existing notice.

## Open questions

- What Quantus's `GeometryView` needs to export and import its objects.
- Scripts (v2.1): how QuickJS fits, once the data format has shipped.

## Inventory (M21.1)

What every lesson, Einführung and exam of today uses, read from its generator, and what the
format above doesn't cover yet. The B1 Ohm and D26 KV map examples above are the baseline:
`pick`, `draw`, `is`, `nice` per variant, scenario fields, a `loop` with frames, labels and
cards, the stations `given`, `asked`, `value`, `tendency`, `milliamperes`, `own`, hints with
cards, `when:`, `further`, the Lösungsweg from `formula`.

**Every station check kind the lessons use is in the registry** (`src/kinds/`); A20 `sketch` is
used by none. What is missing is never a check kind: it is
- value blocks: draws, derived values, logic functions, numbers in bits
- circuit blocks: topologies, frames, circuits for pictures
- **station blocks**: a block that builds a registry kind from a few fields, working out its
  answer, decoys and working (as `kv-neighbours` in the design builds the D26 choice)
- features of the format itself.

The missing pieces carry short names in **bold**; the consolidated list is at the end of this
section.

### Electrical

| Lesson | Stations | Values and circuit | Beyond the design |
|---|---|---|---|
| B0 circuit | given, asked, 4 × choice, 2 × value, A22 choice | `loop`; the load open, its value `u / i` | **choice pictures** from the lesson's circuit: the loop opened at a wire, a part shorted by a wire |
| B1 Ohm | as in the design | as in the design | – |
| B2 energy | given, asked, value (power or current, resistance), value `expected` in kWh, MJ, €, battery time, A21, tendency with two changes, A22 × 2 | per scenario: hours of use from its own integer draws (`times · minutes · 365 / 60`) and a period text | **scenario values** (a scenario's own draws and `is:`), **scenario flags** in `when:` (`heating`, `battery`, `component`, `sells`), **require** (`0.5 ≤ kwh · price < 1000`), `nice` with 2 digits, **units** kWh, MJ, €, h, **rated parts** (`ratedU`, `ratedP`), a **working chain** across stations (power → energy → cost), **A21 catalogues** (breakers, storage) |
| B3 line | given, asked, choice model with pictures, value core (`times: 2`), current, drop, load voltage, length, A22, A19 explore, A21 | **`line`**: a core resistor inset in the top and bottom wire, open frames out/back; an inner resistance in the source frame (exam) | a **table** of materials (ρ, α, name), `rho = rho20 · (1 + alpha · (T − 20))`, **require** (drop 1–15 %), **change several parts** (both cores), the **A19 explore** block (slider on a part field through an expression in `x`, linked parts, plot, axes rounded from the values), `drawNote`, A21 cross sections |
| B4 series | given, asked, values (backwards for the variant "current"), tendency, A15 build with its choice, A21 | per scenario a different chain: n = 3–5 equal lamps, LED (a flipped source as the drop) + R, R1 + R2, load + cable | **scenario circuit** (shape and tendency per scenario), **repeated parts** (n equal lamps), **equal values grouped** in the text and Given (`R_1 = R_2 = R_3 = 47 Ω`), frames from the scenario filtered to the parts drawn, a **working over parts** (`R_1 + R_2 + …`), the **A15 build** block (start = the circuit less a part and its wires, a requirement ±2 %, its choice with pictures `parallel`, `without`), A21 catalogues by scenario |
| B5 parallel | given, asked, value per branch, total, resistance, tendency (a part removed), A22 choice right by expression, A21 | 2–4 devices **sampled** from the scenario's list (name, power), each a rated branch | **item lists**: values, Given, Asked, text and working per item (`I = (P_1 + P_2 + …) / U`), the last item unknown in one variant; **choice right by expression** (`i < fuse`), the catalogue chosen by expression (`voltage < 50`) |
| B22 fuses | given, asked, value, choice, A21 with `most` from a table and fixed options in mA, value with `factor` (estimate) and change `bridge` | per scenario a different circuit: a parallel list, series(loop resistance, one device), parallel(device, body 1 kΩ); constants 230 V, 1 kΩ | **scenario circuit**, **stations per scenario** (`when: scenario == short`), the variant "currents" rounds `p / 230` to 0.1 A first, **require** per scenario |
| B8 divider | given, asked, A1 model, value onFigure, current, resistance (backwards), tendency, A22, A15 build, A19 explore | `divider`: loop(U, series(parallel(R2, RL?), R1)); per scenario draws (a pot's total × share), an optional load, its tendency | a **box frame** (contents hidden) with **A1 model swaps** (a part swapped for a wire), the output rounded to 0.1 V then R2 solved back exactly, **require** (share 10–90 %, the scenario's output range), **first of** a list meeting a condition (the target share), A15 with two requirements |
| B11 Wheatstone | given, asked, values, tendency, choice by a **coin**, A19 explore | `bridge` without a middle part; U_D between the mid points | **scenario values** (strain gauge `r · (1 + 2ε)`, Pt100 `100 + 0.385 t`), a scenario text with a value placeholder, `round(x, 3)`, the variant "balance" sets `r2 = r1 · r4 / r3`, a **coin** (`random.chance(0.5)`) choosing one of two further questions |
| B6 real source | given, asked, A1 model, choice, A2 arrows, A8 loop signs, values onFigure, A22, tendency (shuffled quantities), percent | loop(series(Uq, Ri) framed with terminals A, B, RL) | **box frame** + **A1 model swaps** (Uq for a current source, Ri for a wire), **require** (`ukl > 0.6 uq`), further by `scenario.pair`, unit % |
| B7 mixed | given, asked, A16 reduce, value `between`, supply, A12 table, A22 change remove | a **random network** of n resistors from a list, or an R–2R **ladder** of k rungs; a voltage or current source by variant | the **network working** (merge steps up the tree, then U, I, P down it) derived, the first part in a parallel group as the one removed |
| B10 Kirchhoff | given, asked, A3, A4, A2 (given arrows by chance), A8 × 2, A9 rules, values, A12, A13, choice right by sign | **`two-loop`** = three branches: source 1, load (terminals A, B, cable cores in the exam), source 2 | the node voltage; the variant "terminal" rounds `U_AB` to 3 digits and solves `U_q2` back as an **exact fraction** (so the interpreter hands exact expressions to elements), **random given arrows**, **grammar gender** of a source's name (das/die, sein/ihr) |
| B23 star–delta | given, asked, choice (why with computed ratios), 3 × star value, A16, between, supply, values, A22 × 2 | `bridge` with middle R5, arms from lists; voltage or current source | a **coin** choosing the delta (top or bottom), from which its members, three corners and kept arms follow (**delta of a bridge**), **generated stations** (one value per corner), **require** (unbalanced, ratio outside 1/1.4…1.4) |
| B12 Thévenin | given, asked, choice multiple with pictures, value of the **equivalent source** (voltage, current, resistance between A and B), A9 with values, shares by superposition, A23 order, value, A22 | per scenario: a voltage or current source, or two sources; the middle branch, the load, the scenario's resistors above | the **`thevenin`** topology with derived points A, B and the network's members and terminals (an open frame), **scenario formulas** and symbols (LaTeX) for A9 and the working, **generated stations** (a share per source), the **A23 order** block (steps from the locales, free pairs, start shuffled and never already right), a pick from a list excluding a value (`U2 ≠ U1`) |
| T3 marking | A2 currents, A2 voltages, A3, A4, A8 × 2 | ladder(series(V, R1), R2, R3), E12 draws | see the Einführung below |
| T4 working | A16, A17 fault, A19 slider, tendency, A22 | loop(U, parallel(R1, R2, R3)); 3 values **sampled distinct** from a list, a lamp picked as broken, a pick excluding a value | the **A17 fault** reading computed (the other lamps' currents) |
| T5 drawing | 2 × value; A27 first at level 3 | loop(V, series(R1, lamp)); **require** (`r2` nice, `u − r1 i ≥ 0.3 u`, `r2 ≠ r1`) | `open`, `drawNote` |
| Wohnmobil | as in the design | the lessons' pins: `u`, `ri`, `r2`, `r3` (exact), the cable | the exam texts naming earlier parts ("$R_3$ aus b)") |

### Maths

| Lesson | Stations | Values | Beyond the design |
|---|---|---|---|
| M1 linear equations | given (decoy x), asked, choice of the equation at levels 1–2, A9 setup with values at levels 3–4, value x, choice probe | four structures by `scenario.kind` (tariff, offers, mixing, meeting): drawn values, derived ones (a total in cents), an equation template `{fee} + {price}·{x} = {total}`, two wrong templates with their why, the solved form | **scenario values**; **require** (`round(100 · p · x) == 100 · p · x`, speeds differ, an integer distance); **money** (two decimals, €/unit, currency in Given); an **equation template** shown in symbols and in numbers from one expression; **levels per station** (`levels: [1, 2]`); the **probe** block: candidates `x + k · step` (k = ±1…±3, x > 0, two sampled), each with its substitution worked out as the why (left ≠ right) |
| M2 rearranging | given (decoy the asked), asked, A9 `solvedFor`, value | a scenario is a formula `whole = a · b` in its usual form (`alone` says which stands alone), and a list of asks, one picked | the **rearranging** block: the formula solved for the asked quantity, with its steps, derived for a product (three cases); the value expected as the solved right side in numbers; units as LaTeX (`\tfrac{km}{h}`, `kg/m^3`) with a plain unit for the input |

### Digital-intro

Shared by the whole pack: inputs named `c, b, a` (most significant first), a choice built from
one right text and wrong ones with their why, shuffled; a list joined per language
(`|list`); and the **mutants** of an expression (an operator swapped, a literal negated) as the
two decoy circuits of every A34 gates station.

| Lesson | Stations | Values | Beyond the design |
|---|---|---|---|
| D1 statements | choice (right from the scenario, 2 wrong **sampled** from its list), choice 2ⁿ, A25 | variant 2 or 3 inputs; the scenario's rule for it, an expression | **logic from an expression**; plural by count ("one row", "3 rows") |
| D2 operators | choice of the operator, A25 with columns, A34 | a sentence picked from the scenario's list, its operator | an **operator table** (names, where each is 1) in the app or pack; **between columns** = the negated literals of the expression |
| D3 more operators | A25, choice (3 others sampled), A31 any, A31 dnf | the scenario's operator → its expression | the **minimal form** as the example |
| D4 circuits | A31 any, A25 with the scenario's columns, A34 | two expressions of the scenario | logic **figure** `circuit` (switches to try) |
| D5 precedence | choice, 2 × A26 (one bit), A31 any | an expression written without and with brackets; two rows **sampled distinct** | the value of f at a row; a row's setting as text (`c = 1, b = 0, a = 1`) |
| D6 expression table | A25 with columns, A26 count | the scenario's expression and columns | the **count of ones** |
| D7 place values | choice (top place value), A26 from digits, A26 next | base, places, a drawn value | **digit strings** (`inBase(value, base, places)`), the expansion `1·2^3 + 0·2^2 …` derived |
| D8 to base | A23 order, A26 | a drawn value | the **division steps** derived for the working |
| D9 bin/oct/hex | A26 per asked base (generated) | a value fixed by the scenario or `int(2^(bits−3), 2^bits − 1)` | digits grouped by 3 or 4, `rwx` from the bits, **generated stations** (one per asked base) |
| D10, D11 adding, subtracting | A35 bit row, A26 from the result, choice right by the carry | width, two drawn numbers as words | the **columns** block (carries, result, c, v) |
| D12 signed | A26 in the representation, A26 from a word, choice of the range | variant = representation; `n = −draw`, r drawn (0 → −1) | **words** in a representation (sign–magnitude, 1K, 2K), texts per representation |
| D13 two's complement arithmetic | A35, A26, choice by v and c | operation from the scenario | the truth `x ± y`, the range |
| D14 Gray | 2 × A26, A25, choice | n, m **distinct**; a **coin** picks one of two fixed expressions | Gray words |
| D15 BCD | 2 × A26, choice | n, m distinct; an invalid word (a digit, then 10–15) and two valid ones sampled from 10–99 as decoys | BCD words |
| D16 row index | A26, choice (decoys: bits reversed, last bit flipped), A25 | variant 3 or 4 inputs; rows shuffled; a **random function** | the **row setting** block with its decoys |
| D17 laws | choice (3 laws sampled, why = what each says), A25 with columns, A31 in a form | the scenario: law, statement, left side, columns, what applying it gives | a **law table** (names, what each says) |
| D18 simplifying | A23 order of the steps, choice the law of step k, A31 minimal DNF | the scenario's steps `{latex, law}`; k picked | step texts `= … (law)` |
| D19 De Morgan | choice, A31 knf | a **random expression of a shape**: an OR of products of the sizes given, literals sampled, each negated by chance 0.4, never constant; a pair of inputs with `and`/`or` picked | **negations pushed in** derived |
| D20 NAND and NOR | A31 nandOnly/norOnly, A34 with palette [nand] or [nor] | variant; the scenario's expression | the **NAND-only / NOR-only form** derived from the minimal form |
| D21, D23 DNF, KNF | choice of a pattern in three sampled inputs, A23 (free pair), A31 | the scenario's expression, a `bars` flag | **multiplied out** derived; a hint by flag |
| D22, D24 canonical DNF, KNF | A25, choice (the minterm or maxterm of a row, a short decoy), A31 | the scenario's expression; a row of its ones (zeros) | **minterm / maxterm** of a row |
| D25 canonical switch | A26 count, A31 | variant direction; a random function (ones 5–6 or 2–3) | canonical forms and the short lists `Σm(…)`, `ΠM(…)` |
| D26 KV map | choice of the neighbours, A29 | as in the design | the neighbours are an A6 **choice** today (right list, decoys: rows ±1, only those below), so `kv-neighbours` is a station block building it |
| D27 KV to DNF | A30 minimal, A31 minimal DNF | the scenario's function by its ones | **logic from rows**; the minimal cover's blocks for the solution |
| D28 KV to KNF | A30 knf, A31 minimal KNF | the scenario's ones, or a random function redrawn until its KNF cover has two blocks and one larger than a cell | **logic require** |
| D29 don't cares | A29, A30, A31 | the scenario's ones and don't cares | `Σm(…) + d(…)` in the text |
| D30 implicants | choice, A32 primes | a random function with `minPrimes: 3`, redrawn until a prime holds a `-` | the **implicant decoys**: a prime, a smaller implicant inside a larger one, a term that is not one and the 0 it covers |
| D31 Quine–McCluskey | A33, A32 primes | a random function (4 inputs, ones 5–7, 2 don't cares, `minPrimes: 3`) | primes listed as patterns and terms |
| D32 cover table | A23, A32 essentials or a choice (cyclic), A32 cover | variant; a random function `minPrimes: 4`, `cyclic`, redrawn until its essentials are not the whole cover | stations by variant |
| D33 Tison | choice, A23, A32 primes | a random function redrawn until there are more primes than the cover and two cover products with a consensus | the **consensus** of a pair and its decoy |
| D34 cost | 2 × A26, choice | a random function redrawn until the minimal form is cheaper than the canonical one | the **gate-input cost** and its sum written out |
| D35 Shannon | 2 × A25, A31 any | variant (the first input or another); a random function redrawn until both cofactors are non-constant and differ | the **cofactors** (functions of the other inputs), their minimal forms, the expansion |
| D36 design | A25, A30, A31, A34, A26 cost | the scenario's inputs, expression, output | minimal form, cover, cost |
| Einführung T3 table, T4 KV, T5 gates, T6 numbers | A25 × 2; A29, A30; A34 with its two decoy expressions given; A26 × 2, A35 | a coin (`and` or `or`), a pick of three expressions, two of three products shuffled, integer draws | logic figures `circuit` and `table`; see the Einführung below |
| Exam weather (D9, D12, D13) | stations kept per part | **exam values** (a temperature −40…−5, its byte, an offset) handed to each part's scenario as fixed values | **exam values**; a scenario field bound to one (`value`, `negative`, `read`) |
| Exam greenhouse (D36, D20, D36) | as kept | **exam scenarios**: one of three rules picked, handed to both lessons as their scenario | parts a) and c) are **one sheet**: c) keeps other stations of a)'s drawn sheet |
| Exam combination lock (D29, D31, D32) | as kept | the exam draws the **function**: 4–5 digits of 0–9 as its ones, 10–15 don't cares, redrawn until it has 3 primes and an essential | `with:` for a **logic value**: D31 and D32 take the exam's function instead of drawing one; D29 gets it as its scenario's ones |

### The Einführung: the app's T1/T2 and the packs'

| Lesson | Stations | Values | Beyond the design |
|---|---|---|---|
| T1 first steps (app) | choice, value in €, A14 in g, choice, A22 change in € | price and mass in steps, the cost rounded to cents, a 10 € note | level 1, `welcome`, `learn`, its own `intro` line; the cards `rate` and `units` |
| T2 typing (app) | given (decoy v), asked, A9 with values, value in h, value in km/h | picks from lists, an integer speed, **require** an integer distance | level 2; A9's values in SI units (`s · 1000`, `t · 3600`): the app derives them from the values' units; the cards `speed` and `units` |

What every Einführung (T1–T6 of the app and the packs) needs beyond a lesson:
- **Its values are drawn today,** from the seed, like a lesson's; the format above plans fixed
  values. The clips (`scripts/record-clips.mjs`) are recorded on the seed `clip` and type the
  values it draws (`5.20 €`, `s = 45 km`, `126 W` in B1 Ohm, which one clip is recorded on),
  and point at stations by their place on the sheet. **Fixed values** make the clips stable;
  the spec fixes them at the values the clips record today, so the clips needn't change.
- `level` (the lesson shows at its own), `ownTools` (no station takes its tool), `learn` (one
  point each), `welcome` (paragraphs), its own `intro` line.
- **Spotlights** per station id, the generated `draw` station (A27) included: a place on the
  page (`task`, `figure`, `tool-current` … `next`, 24 places), its text, `from` and `until` a
  moment (`grabbed`, `placed`, `chosen`, `checked`, `done`), `marks` (shown once the figure has
  that many of the learner's marks). T1 shares one spotlight across every station (`next`, from
  `done`): the spec needs a way to say it once.
- **Clips** on a station (`clips: [current-arrows, erase-zoom, frame-card]`), by the clip's id.
- **The app's cards** `rate`, `units`, `speed` become topics of the app's book, linked as
  `app:rate`; the packs' T3–T6 link their own topics.

### What is missing

**The format** (for the spec, 21.2):
- **Scenario values and circuit:** a scenario may bring its own `values:` (draws and `is:`) and
  its own `circuit:`, which take the place of the lesson's. In B4, B8, B11, B12, B22 and M1 the
  scenario decides the shape of the task, not only its numbers.
- **Scenario flags** in `when:` (`scenario.heating`, `scenario == short`). Stations exclusive by
  `when:` may share an id (one tendency per scenario in B4).
- **Require:** a condition on the draws besides `nice` (`require: [ukl > 0.6 * uq]`), redrawn
  within the same cap; `nice` takes digits per value (`i: 2`).
- **Levels per station** (`levels: [1, 2]`).
- **Generated stations:** one station per item of a list (a star resistor per corner, a share per
  source, a number per asked base), its id and texts from the item.
- **Item lists:** items sampled from a scenario's list (B5, B22) or n equal parts (B4), each
  with values, a part in the circuit, a line in Given and Asked, in the text and in sums
  (`sum(p)`) and the working.
- **Picks:** an integer range (`int: 2..4`), a coin (`pick: [top, bottom]`), distinct values
  (`distinct: [n, m]`), a pick excluding a value, k sampled distinct from a list, the first of a
  list meeting a condition.
- **Exact values:** an `is:` value reaches the circuit as an exact expression, not a rounded
  float (B10's `U_q2`, B4's unknown resistor). The dialect has `floor`, `ceil` and `sum` for
  this.
- **Tables:** constant tables in the pack (materials, the A21 catalogues, laws and operators with
  their texts) and a lookup by key in expressions (`material.rho`).
- **Units and money:** kWh, MJ, €, %, mm², m, g, h, km/h, kg/m³ besides V, A, Ω, W; money with
  two decimals; A9's values in SI units, derived from the values' units.
- **Texts:** grammar forms beyond the cases (gender: article, possessive), plural by count,
  equal values grouped (`R_1 = R_2 = 47 Ω`), numbered lists of parts, a row's setting
  (`c = 1, b = 0, a = 1`), digit strings and words formatted.
- **Exams:** exam values and exam scenarios (one picked) handed to the parts; one drawn sheet
  shared by two parts (`same: a`); `with:` for logic values; a part's scenario fields bound to
  exam values.
- **The Einführung:** fixed values (those the clips record), spotlights with a shared one,
  clips on stations, `learn`, `welcome`, `intro`, `level`, `ownTools`.

**Value blocks** (21.5):
- **Numbers in bits:** `digits` (a value in a base, places), `word` (unsigned, sign–magnitude,
  ones' and two's complement, Gray, BCD), `columns` (carries, result, c, v of adding or
  subtracting two words).
- **Logic functions:** from an expression, from rows (`ones`, `dont-cares`), random (ones,
  don't cares, `minPrimes`, `cyclic`), a random expression of a shape (products and their
  sizes); **logic requires** as named options (cover larger than one block, has essentials,
  non-constant cofactors …).
- **Logic derived:** minimal form and cover (DNF, KNF), canonical forms and their short lists,
  primes, essentials, the minterm or maxterm of a row, multiplied out, negations pushed in,
  NAND-only and NOR-only, cofactors, a consensus, the gate-input cost, the count of ones, the
  value at a row, the neighbours of a row, the mutants (decoy circuits).

**Circuit blocks** (21.5):
- **Topologies:** `line` (cable cores inset), `divider` (with an optional load), `bridge` with or
  without a middle part, `two-loop`, the R–2R `ladder`, a random `network` of n resistors,
  `thevenin` (with the points A, B and the network between them); parts repeated n times.
- **Parts:** current sources, flipped sources (an LED's drop), rated parts (`ratedU`, `ratedP`).
- **Frames:** open frames around single parts, **box frames** that hide their contents, frame
  terminals named A and B.
- **Circuits for pictures:** the lesson's circuit opened at a wire, a part shorted, parts swapped
  (for a wire, for a current source), its nets rearranged (parallel, without a part).
- **Delta of a bridge:** the members, corners and kept arms of the delta a coin chooses (B23).

**Station blocks** (21.5), each building a registry kind:
- **choice** with options from the locales, right by an expression, decoys sampled from a list,
  pictures from the circuit blocks
- **model** (A1) over a box frame, its options by swaps
- **explore** (A19): a value check with a slider on a part's field through an expression, linked
  parts, its plot and axes worked out from the values
- **build** (A15) with its requirements and the choice it falls back to on a phone
- **component** (A21) from a catalogue: the need as an expression, `most` and `best`, labels
- **order** (A23): steps from the locales, free pairs, a start never already right
- **fault** (A17) with its readings computed; **arrows** (A2) with given arrows drawn
- **equivalent source:** a value of the source the network between A and B is equivalent to
- maths: **probe** (substituted candidates), **rearrange** (a product formula solved for one
  quantity, with steps), the **equation template** in symbols and in numbers
- logic: **kv-neighbours**, **row setting**, **implicant** and **consensus** choices, the
  minterm or maxterm choice, the operator and law choices from their tables, **gates** with
  mutant decoys
- **Workings:** a working of several steps chained across stations (power → energy → cost);
  derived ones for a network's reduction (B7), the division steps (D8), the star resistors.

## Next

The steps are milestone M21 in [PLAN.md](../PLAN.md). The inventory above is done, and so is the
spec: [spec/](../spec/README.md) says exactly what each file holds, with JSON Schemas and examples
a test validates. Where the spec and the sketches above differ, the spec holds. The engine
parses the expression dialect (M21.3), and the pack build (`src/format/`, M21.4) checks a pack and
writes its `pack.json` ([spec/pack.md](../spec/pack.md)). Next the interpreter in the app (M21.5).
