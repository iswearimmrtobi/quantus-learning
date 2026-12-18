# Writing lessons

How lessons for Quantus Learning are written: by the owner with agents, by student assistants and
by lecturers. A lesson is a TypeScript **generator** that draws a new task for every seed, with its
scenarios kept as data a lecturer can edit. The app does all interaction and checking; a lesson
only says what to ask and what is right.

- [Packs](#packs)
- [How a lesson is made](#how-a-lesson-is-made)
- [Station kinds](#station-kinds)
- [Scenarios for lecturers](#scenarios-for-lecturers)
- [Tests](#tests)
- [Fingerprints](#fingerprints)
- [Lessons in one language](#lessons-in-one-language)
- [Exams](#exams)
- [Review checklist](#review-checklist)

## Packs

A **content pack** is one subject: `content/<subject>/`. The app loads packs at run time, so a
new lesson or subject needs a pack build, not a new app.

```
content/<subject>/
  subject.ts           the subject (its default export): title, levels, lessons, exams, map
  fingerprints.json    the tasks its seeds draw (see Fingerprints)
  cards.ts, common.ts  info cards and what its lessons share (any names)
  <lesson>/            one folder per task family
    generator.ts       the lesson: draws a sheet from a seed
    scenarios.ts       its scenarios, as data
    generator.test.ts  familyTests(...) and its own tests
  einfuehrung/         its own introduction lessons (T3 on), if any
  exams/               its exam tasks, if any
```

- **Make one** with `npm run new-subject <id> -- --format 1` (options `--letter X --title
  "Title"`). It is marked `debugOnly`: its tab shows only with the test tools on (Settings), until
  that line is removed. Without `--format 1` it writes a pack of the format 2 (`pack.yaml` and its
  locales, spec/), marked `debug-only`, whose lessons the app draws once the interpreter is done
  (M21.5). A pack of the format 2 has no tests of its own: `src/test/packs.test.ts` builds it,
  draws every lesson and exam for 8 seeds and checks the sheets as `familyTests` does.
- **A pack imports only** `@sdk/…` (the authoring SDK in `sdk/`) and `@quantus/…` (the pure
  circuit and schematic helpers), and its own files. Tests may also import the app as `@app/…`.
  `npm run packs` refuses anything else.
- **`subject.ts`** (`Subject` in `sdk/subject.ts`):
  - `id` (also the links' first path segment; not `introduction`, `map-lab`, `teacher`, `dev`)
  - `version`, raised with every release of its lessons
  - `title` and `intro`
  - `languages`, if not both
  - `introduction`, `worksheets` and `exams`
  - `buildsOn` (family → the families it builds on, the nearest only)
  - `milestones` (badges for groups of families) and `world` (the map style). Milestones whose
    families follow each other in `worksheets` are also the chapters of the subject's page, and
    only the one worked in is open: a long course should cover all its families this way. In game
    mode they also cut the world map into pages of at most four milestones, as even as can be
    (6 → 3 + 3, 7 → 4 + 3); a family in no milestone stands on the page of the chapter before it,
    an exam on the page of its last family
  - `levels`: what the four levels are called and ask in this subject
  - `aids`: only for a subject with circuit figures
- **Family codes**: one letter per subject, then a number: `B…` electrical, `M…` maths, `D…` the
  digital pack `digital-intro`. `A…` are the station kinds and `T…` the Einführung; no pack takes
  those. The app puts its shared T1 and T2 (`src/einfuehrung/`) before every subject's own
  Einführung.
- **Build**: `npm run packs` bundles each pack into `dist/packs/<subject>/pack.js` with its
  `manifest.json` and its world map laid out ahead (`world.json`, drawn by the app's
  `src/world/bake.ts`; the app draws the map itself if that is missing or was drawn by other map
  code). In `npm run dev` the app imports `content/*` directly and reloads on every edit. The app refuses a pack built for another data format (`DATA_FORMAT` in `sdk/index.ts`).
- **Trust**: a pack is code and runs in the learner's browser like the app. Install only packs you
  trust.
- **License**: everything in `content/` is CC BY 4.0 (`content/LICENSE.md`). The app, engine and
  SDK are MIT.

## How a lesson is made

`npm run new-lesson <subject> <id>` writes a working lesson to start from (options
`-- --family M3 --title "Title"`). It gives two values from a task in words and asks for their
product. It also registers the lesson in `subject.ts`. (In a pack of the format 2 it writes
`lessons/<id>.yaml`, its texts at the end of each locale, and lists it in `pack.yaml`.) Then:

1. `npm run fingerprints` records the tasks it draws.
2. `npm test -- content/<subject>/<id>` must pass.
3. Add the family to `buildsOn` and to a milestone where it belongs.
4. Rewrite the scenarios and the stations for your topic, testing as you go.

### The generator

```ts
export const PERCENT = defineGenerator({
  id: 'percent',                  // the link: #/<subject>/lesson/percent
  family: 'M3',
  title: { en: 'Percentages', de: 'Prozentrechnung' },
  summary: { en: '…', de: '…' },  // one line, at most 100 characters, on the start page
  given: GIVEN,                   // the variants of what the task gives ("Gegeben"), at least one
  scenarios: SCENARIOS,           // from scenarios.ts; one is drawn first
  make: makePercent,              // (random, given, scenario) => Sheet
});
```

`make` gets a seeded `Random`, the variant of Gegeben and the scenario drawn. It returns the
sheet (`Sheet` in `sdk/model.ts`):

- `intro`: one line under the title.
- `scenario`: the task card, the text a learner would get on paper. Values are LaTeX in `$…$`.
- `parts`: a), b), c), each with a `title`, its sub-task `task` and its `stations`.
- `further`: Weiterdenken, variations after the parts (A22).
- `cards`: the info cards that hints and questions link by id. A card is an exported constant
  (in the pack's `cards.ts` when several lessons share it) and is listed once in the subject's
  `cards`, the index the Formelsammlung (`#/<subject>/formulas`) shows; `src/formulary.test.ts`
  fails for a card a lesson links that the index lacks, or one no lesson links. Besides `body`,
  `formula` and `figure` a card may give `symbols` (each symbol of the formula with its name and
  unit), `more` (paragraphs the Formelsammlung shows and a sheet folds under "Mehr dazu") and an
  `example` worked through with numbers. Ids are unique within a subject.
- `figure`: a circuit figure (`{ kind: 'circuit', … }`), or none. A sheet without a figure shows
  only the task card, and works on every level.

Rules for drawing a task:

- **Draw everything from `random`**: `random.pick`, `drawn(random, range)` from
  `@sdk/scenarios`, `stepped`, `resistor` and `drawUntil` from `@sdk/values`. Never use
  `Math.random` or the date. The same seed must give the same task, or a teacher's link changes
  under the class.
- **Values come out exactly.** Draw so the results are sensible: few digits, E-series resistors,
  real battery voltages. The engine computes the right answer from what the station's check says;
  a lesson never writes a result it computed itself where the engine can.
- **Every value asked must follow from the values the text gives.** The tests hold every sheet to
  it.

### Stations

A station is one interaction: a card with its number, title, question, check, three stages of
help and a solution (`Station` in `sdk/model.ts`). Its `check.type` picks the station kind (see
[Station kinds](#station-kinds)). The builders in `@sdk/builders` write the common ones:

| Builder | Station |
|---|---|
| `givenStation(given, { hints, decoys })` | A5 Gegeben: each value of the text to its symbol (chips on level 1, typed lines above) |
| `askedStation(quantities, { hints, after })` | A28 Gesucht: the symbols of what is asked (from level 2) |
| `valueStation({ id, title, question, check, hints })` | A10 a value with its unit; `check.expected` (LaTeX with units) or a part's quantity on the figure |
| `tendencyStation(random, { … })` | A7 rises, falls or stays, after a change to the circuit |
| `modelChoice(…)`, `wireFor(…)`, `milliamperes(…)` | circuit lessons: A1 options, a wire for a part, A14 in mA |
| `hints(prompt, hint, approach)` | the three stages of help, each a text, a formula, or a text with its card |

Other kinds are written as plain objects: `{ id, kind: 'A6', title, question, check: { type:
'choice', options }, hints, solution }`.

- **`after`**: the stations it builds on, by id. It stays locked until they are done; on level 4
  nothing is locked.
- **`levels`**: the levels a station is asked on, if not all. Use it for a station set up by the
  learner from level 3 and chosen from options below.
- **`instead`**: what is offered on a device where the station is not (`devices`).
- **`placeholder`**: an example answer. It must not give the answer away.
- **Hints**: a thought prompt, then a hint, then the approach. Each may link an info card
  (`{ text, card: 'id' }`). The solution says how it is reached; the engine shows the value.
- **`working`**: the Lösungsweg, shown in a dialog ("Show working") once the station is solved or
  its solution shown, never on level 4. Every station worked out by a formula (a value, a table, a
  balance, an equation the engine checks against an expected one) must have one. Each step is a
  line the engine works out: `worked(quantity, formula, values, { names, unit, note })` from
  `@sdk/builders`, with `formula` the right side in `\sym{key}`, `values` the amounts put in by
  key (a result carries to the lines after it, by its quantity's key), `names` the symbols the
  dialog writes (the learner's names win), and `unit` where the result is asked in one (`kWh`,
  `km/h`; `%` or `€` for a plain number). A step `{ line, note }` is written as it is: an equation
  to set up or rearrange. The tests work every working out and check that it ends at the
  station's value, a table's working has a line for every cell, and an equation's last line
  checks as right.

  ```ts
  working: [
    worked('Rges', '\\sym{R1} + \\sym{R2}', { R1: ohms(r1), R2: ohms(r2) }, { names }),
    worked('I', '\\frac{\\sym{U}}{\\sym{Rges}}', { U: volts(u) }, { names }),
  ],
  ```
- **Texts** are `{ en, de }`. `both('…')` writes one text for both languages (a formula),
  `both((l) => …)` one per language. `num(x, l)` writes a number with the language's decimal
  separator. `capital` and `value` are in `@sdk/text`.

### Levels

Every subject has the same four levels; `subject.levels` names them and says what they mean. A
kind may start on a later level (Gesucht from 2, drawing the circuit from 3), and a station may
name its own `levels`. Level 4 is the exam: no hints, no locks, no solution. Write each lesson so
that every level makes sense, and look at all four in the seed gallery.

### Seeing it

- Open the lesson from the start page (debug mode is on in `npm run dev`). The test tools above
  the stations solve a station, the sheet, or draw a new seed.
- The **seed gallery** `#/dev/<subject>/lesson/<id>` shows the task card of many seeds in every
  variant, with a link per level. "Solve all" answers every station on every level as the test
  tools do: ✓ right, ✋ by hand (no single right answer, or drawn on the figure), ✗ failed.

## Station kinds

The station kinds are one catalogue for every subject; a new kind needs a new app version (its
entry in `src/kinds/`). Core kinds serve every subject; circuit kinds work with a circuit. "Solve
tools" says whether the test tools can enter a right answer. The table is generated from the
registry (`src/kinds/index.ts`) and the checks as `sdk/checks.ts` documents them. Regenerate it
with `npm run catalogue`; a test fails while it is out of date.

<!-- catalogue:start (npm run catalogue) -->
| Code | `check.type` | Group | From level | Solve tools | What it asks | Check fields |
|---|---|---|---|---|---|---|
| A1 | `model` | circuit | 1 | yes | The frame `frame`, a "?" placeholder in the figure, gets the model chosen. | `{ frame: string; options: ModelOption[] }` |
| A2 | `arrows` | circuit | 1 | – | Arrows drawn on the figure. `given`: current arrows already there, in random directions (the learner fits the voltage arrows to them). (on the figure) | `{ given?: { id: string; forward: boolean }[] } & ArrowsAsked` |
| A3 | `junctions` | circuit | 1 | – | The junctions marked on the figure. (on the figure) | `{}` |
| A4 | `loops` | circuit | 1 | – | Loops drawn in the meshes of the figure. (on the figure) | `{}` |
| A5 | `assign` | core | 1 | yes | Each value from the text goes to one of `symbols`. | `{ symbols: Named[]; items: GivenValue[] }` |
| A5 | `given` | core | 1 | yes | A5 typed (level 2 on): a line `name = value` for each value of the text. | `{ items: TypedValue[] }` |
| A6 | `choice` | core | 1 | yes | One option is right, or with `multiple` several. | `{ multiple?: boolean; options: ChoiceOption[] }` |
| A7 | `tendency` | circuit | 1 | yes | Whether each quantity rises, falls or stays when the circuit changes so. | `{ changes: Change[]; quantities: (Named & { part: string; quantity: Quantity })[] }` |
| A8 | `signs` | circuit | 1 | – | The sign of each term of a rule in the learner's own arrows: the junction rule of the `index`-th junction that is not left out, or the rule of the `index`-th loop. | `{ rule: 'junction' \| 'loop'; index: number }` |
| A9 | `equation` | core | 1 | yes | An equation typed in. Right if it is one of the junction or loop rules in the learner's own arrows and loops (`rules`), or one of `expected` (LaTeX), whatever its order, sides, factor or the quantity it is solved for. `definitions` (symbol → expression) and `values` (symbol → number in SI units) let other forms count, as the engine's `check_equation` takes them. `solvedFor` (a symbol, LaTeX): right only solved for it, that symbol alone on one side; the first of `expected` solved for it is the right answer shown. | `{ rules?: ('junction' \| 'loop')[]; expected?: string[]; definitions?: Record<string, string>; values?: Record<string, string>; solvedFor?: string }` |
| A10 | `value` | core | 1 | yes | A10, A14, A22: a value with its unit. | `ValueCheck` |
| A11 | `own` | core | 1 | – | Any quantity of any part, as the learner chooses. (optional, counts for nothing) | `{}` |
| A12 | `table` | circuit | 1 | yes | U, I and P (the `quantities`) of each part in `rows`, a value with its unit per cell, each checked as A10 is. A cell's key is `part:quantity`. | `{ rows: { part: string; symbol: string }[]; quantities: Quantity[] }` |
| A13 | `balance` | circuit | 1 | yes | The power the sources give and the power taken, which must be equal. A source being charged may count either way: as a source giving negative power, or as taking power. | `{}` |
| A15 | `build` | circuit | 1 | yes | A circuit built in the full editor, from `start` (the parts the task gives, which must stay as they are) with the parts of `palette`; right if, solved by Quantus, it meets every requirement. `example` is a circuit that does, for the solution. (in an editor, kept as a draft) | `{ start: EditorElement[]; palette: EditorKind[]; requirements: Requirement[]; example: EditorElement[] }` |
| A16 | `reduce` | circuit | 1 | – | The resistor network seen from the source `source`, reduced step by step (series, parallel, star–delta) until one resistance is left; every step must hold where it is taken. | `{ source: string }` |
| A17 | `fault` | circuit | 1 | – | The faulty part, tapped on the figure. Right if a fault there (broken, bridged, or a source the wrong way round) makes the circuit give every reading; a reading of zero fits a part taken out. `part` is the one the task was made with, which the solution shows. (on the figure) | `{ readings: Reading[]; part: string }` |
| A20 | `sketch` | core | 1 | – | A graph sketched by dragging a point at each of `xs` up or down; right if each lies within `tolerance` (a share of the y-axis's range) of the curve. | `{ plot: Plot; xs: number[]; tolerance: number }` |
| A21 | `component` | core | 1 | yes | One of `options`, which must meet the requirement: its value at least `min` and at most `max`; with `best`, the smallest (or largest) of those that do. | `{ options: ComponentOption[]; min?: number; max?: number; best?: 'smallest' \| 'largest'; why: { low: Localized; high: Localized; best?: Localized } }` |
| A23 | `order` | core | 1 | yes | The steps of a method put in order, `steps` as they belong; the pairs in `free` may stand either way round. `start` is the order shown at first. | `{ steps: MethodStep[]; free?: [string, string][]; start: string[] }` |
| A25 | `truthTable` | logic | 1 | yes | The output column of a truth table filled with 0, 1 or – (and the `columns` in between when asked); the cells of `given` (`column:row`) are filled already. Right cell by cell. | `{ function: LogicFunction; columns?: TableColumn[]; given?: string[] }` |
| A26 | `number` | logic | 1 | yes | A number written in `format`: the decimal `value` (with a sign), checked by Basis-N, which reads the learner's digits in the format; `from` shows it in another format first. | `{ value: string; format: NumberFormat; from?: { digits: string; format: NumberFormat } }` |
| A27 | `draw` | circuit | 3 | – | The circuit drawn in an empty editor with the parts of `palette`; right if Quantus finds it is `circuit` and each of `frames` is drawn around the same parts, with its label. (in an editor, kept as a draft) | `{ circuit: EditorElement[]; frames: WorksheetFrame[]; palette: EditorKind[]; points?: Point[]; open?: string[]; note?: Localized; start?: DrawnCircuit }` |
| A28 | `asked` | core | 2 | yes | The quantities asked, a line with a name each. | `{ quantities: Named[] }` |
| A29 | `kvFill` | logic | 1 | yes | The function entered into an empty KV map, cell by cell; the rows of `given` are filled already. | `{ function: LogicFunction; given?: number[] }` |
| A30 | `kvBlocks` | logic | 1 | yes | Blocks drawn on the KV map over the 1s (`dnf`) or the 0s (`knf`); right if every block is one and they cover them all, with `minimal` only as a minimal set. Checked by Quantus. | `{ function: LogicFunction; form: 'dnf' \| 'knf'; minimal?: boolean }` |
| A31 | `expression` | logic | 1 | yes | An expression, or a list of minterms or maxterms, for the function, in the `form` asked; checked by Quantus: equal (the rows where not), then the form. `example` is a right one. | `{ function: LogicFunction; form: ExpressionForm; example: string }` |
| A32 | `terms` | logic | 1 | yes | Terms listed, products of the DNF (sums of the KNF): implicants, all prime implicants, all essential ones, or a cover of prime implicants; checked by Quantus term by term. | `{ function: LogicFunction; form: 'dnf' \| 'knf'; asked: 'implicants' \| 'primes' \| 'essentials' \| 'cover' }` |
| A33 | `qmcTable` | logic | 1 | yes | The Quine–McCluskey table over the 1s and don't cares, round by round: each term's pattern (`1-0`) in its group and whether it combined; checked by Quantus round by round. | `{ function: LogicFunction }` |
| A34 | `gates` | logic | 1 | yes | A gate circuit built in the Quantus logic editor with the gates of `palette`, its switches and its lamp named as the function's inputs and output; right if it is the function, within `maxGates` gates and `maxLevels` levels. `example` is an expression in the palette's gates (NAND as `\\uparrow`, NOR as `\\downarrow`), drawn as the solution. (in an editor, kept as a draft) | `{ function: LogicFunction; palette: GateKind[]; maxGates?: number; maxLevels?: number; example: string }` |
| A35 | `bitRow` | logic | 1 | yes | A row of bits of `a` plus or minus `b` (binary, `width` bits) filled: the carries (borrows) into the columns, the result, and the flags c and v, as `asked`. Checked by Basis-N. | `{ a: string; b: string; operation: 'add' \| 'subtract'; width: number; representation: 'unsigned' \| 'twosComplement'; asked: ('carries' \| 'result' \| 'flags')[] }` |
<!-- catalogue:end -->

In a lesson of the format 2 (`lessons/<id>.yaml`, spec/lesson.md) a station is written as its
kind with its fields: a registry kind under its check type in kebab-case, or a station block
that builds one from fewer fields. Every kind also takes the fields every station has (`id`,
`title`, `question`, `hints`, `after`, `when`, `levels` …, spec/lesson.md § Stations). The table
is generated from the lesson schema (`spec/schema/lesson.schema.json`) by `npm run catalogue`.

<!-- yaml-kinds:start (npm run catalogue) -->
| YAML kind | Code | Fields (`*` required) |
|---|---|---|
| `model` | A1 | `frame`*, `options`*, `turn` |
| `arrows` | A2 | `currents`, `voltages`, `system` (`consumer`, `generator`), `spans`, `given` |
| `junctions` | A3 | – (alone, as a word) |
| `loops` | A4 | – (alone, as a word) |
| `given` | A5 | `values`*, `decoys` (or the list itself) |
| `choice` | A6 | `options`*, `multiple`, `shuffle`, `sample` |
| `tendency` | A7 | `change`*, `ask`*, `symbols` |
| `signs` | A8 | `rule`* (`junction`, `loop`), `index`* |
| `equation` | A9 | `rules`, `expected`, `definitions`, `solved-for`, `working` |
| `value` | A10 | `of`, `quantity` (`current`, `voltage`, `power`, `resistance`), `symbol`, `part`, `between`, `expected`, `formula`, `unit`, `change`, `times`, `tolerance`, `factor`, `signed`, `working` |
| `own` | A11 | – (alone, as a word) |
| `table` | A12 | `rows`, `quantities`, `working` |
| `balance` | A13 | `working` (alone, as a word) |
| `build` | A15 | `remove`, `palette`*, `requirements`*, `circuit` |
| `reduce` | A16 | `source`* |
| `fault` | A17 | `part`*, `readings`* |
| `sketch` | A20 | `plot`*, `xs`*, `tolerance` |
| `component` | A21 | `catalogue`*, `need`, `most`, `best` (`smallest`, `largest`) |
| `order` | A23 | `steps`*, `free` |
| `truth-table` | A25 | `function`*, `columns`, `given` |
| `number` | A26 | `value`*, `format`*, `from` |
| `asked` | A28 | `values`* (or the list itself) |
| `kv-fill` | A29 | `function`*, `given` |
| `kv-blocks` | A30 | `function`*, `form`* (`dnf`, `knf`), `minimal` |
| `expression` | A31 | `function`*, `form`* (`any`, `dnf`, `knf`, `canonical-dnf`, `canonical-knf`, `minimal-dnf`, `minimal-knf`, `nand-only`, `nor-only`) |
| `terms` | A32 | `function`*, `form`* (`dnf`, `knf`), `asked`* (`implicants`, `primes`, `essentials`, `cover`) |
| `qmc-table` | A33 | `function`* |
| `gates` | A34 | `function`*, `palette`*, `max-gates`, `max-levels` |
| `bit-row` | A35 | `a`*, `b`*, `operation`* (`add`, `subtract`), `width`*, `representation` (`unsigned`, `twos-complement`), `asked`* |
| `consensus` | block | `pair`* |
| `equivalent-source` | block | `quantity`* (`voltage`, `resistance`, `current`), `between`, `symbol`, `of`, `formula`, `change` |
| `explore` | block | `of`, `quantity` (`current`, `voltage`, `power`, `resistance`), `symbol`, `part`, `between`, `expected`, `formula`, `unit`, `change`, `times`, `tolerance`, `factor`, `signed`, `working`, `slider`*, `at`, `asks`, `minus` |
| `implicant` | block | `function`* |
| `kv-neighbours` | block | `row`*, `inputs` |
| `law` | block | `law`*, `table`*, `count` |
| `maxterm` | block | `function`*, `row`* |
| `milliamperes` | block | `of`*, `part` |
| `minterm` | block | `function`*, `row`* |
| `operator` | block | `expression`*, `table`*, `count` |
| `probe` | block | `equation`*, `of`*, `step`, `count` |
| `rearrange` | block | `formula`*, `for`* |
| `row-setting` | block | `row`*, `inputs` |
| `set-up` | block | `equation`*, `wrong`* |
<!-- yaml-kinds:end -->

The station `kind` (`A10`, `A14`, `A22` …) names the code the learner and the Protokoll see. The
`check.type` decides how the station is asked and checked: `value` serves A10, A14 and A22, and
`given` is A5 typed, on level 2 and up. A `value` check (`ValueCheck`) takes either a fixed
`expected` value (LaTeX with units, as the maths lessons use) or a quantity of the circuit figure
(`part` and `quantity`, `between`, `source`), with options for the tolerance, an estimate
(`factor`), a unit the answer must be in, changes to the circuit (A22) and money (`currency`).
A19, exploring with a slider, is a station's `slider` beside any check (the figure follows it), not
a kind of its own. A18 and A24–A26 of the design (`design/exercise-types.md`) are not built yet.

## Scenarios for lecturers

A lesson's situations live in its `scenarios.ts`, as plain data. Adding or changing one needs no
programming: copy an entry, give it a new `id`, change the texts and ranges, run the tests.

```ts
// content/electrical/ohm/scenarios.ts
export default scenarios([
  {
    id: 'toaster',
    setting: { en: 'A toaster browns two slices of bread.', de: 'Ein Toaster bräunt zwei Scheiben Brot.' },
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'the heating element', de: { nominative: 'das Heizelement', accusative: 'das Heizelement', at: 'am Heizelement' } },
    voltages: [230],                              // V, one is picked
    current: { from: 2.5, to: 5.5, step: 0.1 },   // A
  },
]);
```

- **`id`**: unique in the file, lower case. It is part of the task's identity: renaming it
  changes the tasks (see [Fingerprints](#fingerprints)).
- **Ranges** `{ from, to, step }` are drawn in steps; the unit is in the comment beside it. Keep
  them real: values a device really has.
- **Names**: in English with the article, `'the heating element'`. In German in its three forms:
  `nominative`, `accusative`, and `at` ("am Heizelement").
- **Texts with `{key}`** (as in the maths lessons) get the drawn values in place of `{key}`.
- Each lesson's `scenarios.ts` says what its entries hold. The generator decides what a scenario
  draws and asks.
- After editing: `npm test -- content/<subject>/<lesson>`. A new scenario changes which tasks the
  seeds draw, so accept that with `npm run fingerprints` when it is meant.

The agent skill `add-scenarios` (`.claude/skills/`) turns a description in plain words into
entries and runs the tests.

## Tests

Every lesson's `generator.test.ts` calls `familyTests(LESSON)` (`src/test/family-tests.ts`). For
every variant of Gegeben and a sweep of seeds it checks:

- **The same task from the same seed.** Every scenario is drawn by some seed.
- **What every sheet must hold**, the list in `sheetChecks`:
  - unique station ids, and `after` naming only stations that exist
  - Gegeben (A5) and Gesucht (A28) asked, outside the Einführung
  - Gegeben offering only values the text writes, as it writes them
  - every info card linked is there
  - every question has a right option and explains every wrong one
  - every station worked out by a formula has a `working`, which the engine works out in both
    languages to the station's value, naming every quantity in it
- **The engine works out every value asked.** With a figure, from the solved circuit. Without
  one, every station on every level is answered right by the solve tools, in each language.
- **The higher levels**: Gegeben and Gesucht typed, the circuit drawn, all check as right.
- **Nothing is lost on a phone.**
- **Its texts are written in its languages** (see below).
- **Its tasks are the ones recorded** in its pack's fingerprints.

A lesson adds its own tests above `familyTests` for what is its own: a wrong answer that must
fail, a slip that must be diagnosed. With a circuit figure, `familyTests(LESSON, { givenValue })`
also checks that every value the text gives is the circuit's.

Run a lesson's tests with `npm test -- content/<subject>/<lesson>`. The engine must be built
first (`npm run engine`).

## Fingerprints

A teacher's link fixes a task by its seed (`?seed=…`), and the same seed must give the same task
for as long as the link is in use. So every pack keeps the **fingerprints** of the tasks its seeds
draw, in `content/<subject>/fingerprints.json`: each lesson in each variant, and each exam part,
for eight seeds.

- **In a fingerprint**: the scenario id, the values, the circuit and frames, and the station ids,
  kinds and checks.
- **Not in it**: titles, questions, hints, solutions, workings and cards. Wording may change freely.
- A changed task fails the tests (`src/test/fingerprints.test.ts` and each lesson's `familyTests`)
  until it is accepted with `npm run fingerprints`. Commit the changed `fingerprints.json` with
  the change, and say in the PR why tasks changed.
- A learner whose saved sheet no longer matches gets the sheet reset, with a notice that the task
  was updated.

## Lessons in one language

A text is `{ en, de }`, but either may be missing: a lesson written only in German is fine. A
lesson declares its languages, `languages: ['de']`, or takes its subject's (`Subject.languages`),
or else both. The app shows a missing text in the other language, text by text. The tests check
every text of the lesson in each language it declares, and none is left blank. The app's own UI
stays in both languages.

## Exams

An exam (`content/<subject>/exams/`, `defineExam`) tells one story in parts a), b), c) …. Each
part is a family's sheet, drawn in the same scenario, with only the stations the part keeps
(`examPart(letter, task, worksheet, keep, { carries, asked })`). A later part may take a result of
an earlier one (`carries`). While that result is wrong, an answer worked out from it still counts
(Folgefehler). `families` names the families the exam needs; it is offered once they are done.
See `content/electrical/exams/motorhome.ts`.

## Review checklist

Before a lesson is merged:

- [ ] `npm run typecheck` and `npm test` pass, and `fingerprints.json` changed only where tasks
      were meant to change.
- [ ] **One topic per lesson.** A lesson teaches one thing; what it needs from elsewhere is a
      family it builds on (`buildsOn`), not a detour inside it.
- [ ] **No missing fundamentals.** Every idea a station asks for has been taught by this lesson
      or one it builds on, with an info card where it is new.
- [ ] **Cards for the Formelsammlung.** A new card is in the subject's `cards`; a card with a
      formula names its symbols and units, and a central one has an example that works out.
- [ ] **Realistic scenarios.** The values are what real devices have, and the results are sensible.
- [ ] **Hints in three stages**: a prompt that makes the learner think, a hint, then the
      approach. No hint gives the answer before the approach does. No placeholder gives it away.
- [ ] **Every wrong option says why** it is wrong, about the idea and not "this is wrong".
- [ ] **The working reads like the board.** One line per intermediate result, the symbols of the
      hints and the figure, the values as the text gives them; open "Show working" on a few seeds.
- [ ] **All four levels make sense** (seed gallery): level 1 guides, level 3 leaves the setting up
      to the learner, and level 4 works without hints.
- [ ] **Texts in every declared language.** German uses "du" in questions and hints and "Sie" in
      the parts' tasks, as on paper. Units and decimal separators fit the language.
- [ ] The seed gallery shows no ✗ on any level, and the task cards read well for a handful of seeds.
- [ ] The family is in `buildsOn` and a milestone where it belongs.
