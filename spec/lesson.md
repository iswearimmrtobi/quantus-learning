# The lesson format

A lesson is one file, `lessons/<id>.yaml`. It declares a task: what varies (variants, scenarios,
values), what it is drawn on (circuit or figure), and what is asked (parts and their stations).
It writes no texts: every text is a key into the pack's locales ([texts.md](texts.md)). The app's
interpreter turns lesson, seed and variant into a worksheet.

## Conventions

- **YAML, restricted:** YAML 1.2 core schema; no anchors, aliases, merge keys or tags. Strings
  need no quotes unless YAML wants them (a leading `{`, `[`, `*`, `&`, `!`, `|`, `>`, `%`, `@`, a
  `: ` or ` #` inside).
- **Keys and words are kebab-case** (`on-figure`, `kv-fill`, `dont-cares`). The registry's check
  types are camelCase in code (`kvFill`); the app maps the one to the other. Names Quantus owns
  stay as Quantus writes them: element kinds (`voltageSource`), element fields
  (`internalResistance`), units.
- **Ids:**
  - lessons, scenarios, variants, stations, parts of a book: `[a-z][a-z0-9-]*`
  - value names, which expressions use: `[a-z][a-z0-9_]*` (`u`, `r_i`, `u2`)
  - circuit parts: Quantus element ids, `[A-Za-z][A-Za-z0-9_]*` (`U`, `R1`, `Ri`)
- **Order** is kept: the order of scenarios, values, parts and stations in the file is the order
  of the sheet and of the editor's lists.
- **A switch** chooses a field by a word: `{ by: asks, r: u / i, i: u / r, u: r * i }` takes the
  entry of the word `asks` holds. `by` defaults to `variant`, so `{ ui: [i], ur: [r] }` chooses by
  variant. `else:` covers the words not listed; without it every word must be listed. A field
  whose own value is a map (`change`, a station's body) is a switch only with `by:`. A switch may
  stand wherever a field may differ by variant or by a word value; the schema marks the fields
  that may not (ids, `family`, `variants`, `scenarios`).

## Expressions

`is:`, `when:`, `require:`, `formula:`, `change:`, `right:`, decoys and plot curves are
expressions in one dialect, parsed and evaluated by the engine (M21.3):

| | |
|---|---|
| numbers | `12`, `0.5`, `4.7e3` |
| names | a value (`u`), a field of a value (`material.rho`, `scenario.voltages`), an item's field (`item.p`), an earlier part's value in an exam (`a.u_q`) |
| arithmetic | `+ - * / ^`, unary `-`, brackets |
| comparisons | `< <= > >= == !=` |
| logic | `and`, `or`, `not`; a flag is 1 when true, 0 when false |
| functions | `sqrt abs min max round floor ceil log exp sin cos sum count`; `round(x, d)` to `d` decimals; `sum(list)` and `count(list)` over an item list |
| words | `asks == r`, `scenario == short`, `scenario == 'rear-window'` |

- **Words:** a value may hold a word instead of a number (a variant field, a scenario's id, a
  picked word). A word value is compared only with `==` and `!=`, against a word written bare or,
  with a `-` in it, in quotes. Next to a word value a bare name is read as a word even where a
  value of that name exists (`asks == i`). The build checks the word is one the value can hold.
- Expressions compute **plain numbers in the units their values are written in**: `u / i` with
  `u` in V and `i` in A is in Ω; with `i` in mA the lesson writes `u / i * 1000`.
- `log` is the natural logarithm; `sin` and `cos` take radians.
- Nothing else: no assignment, no loops, no strings beyond words, no user functions.

## A lesson's keys

| Key | Required | What it is |
|---|---|---|
| `id` | yes | the lesson's id, also its file name and its namespace in the locales |
| `family` | yes | the task family, its subject's letter and a number (`B1`, `M2`, `D26`) |
| `cards` | – | the topics of the Formelsammlung it links ([book.md](book.md)): `ohm`, `ohm#solved-for`, `electrical:ohm`, `app:units` |
| `languages` | – | the languages its texts are written in, if not its pack's |
| `variants` | – | the choices of "Gegeben"; none: one variant, `default` |
| `scenarios` | – | the situations one is drawn from; none: the lesson has one |
| `values` | – | the values, drawn and derived, in order |
| `nice` | – | values redrawn until they have few digits |
| `require` | – | conditions the values must meet, redrawn until they do |
| `tables` | – | constant tables of the lesson's own ([pack.md](pack.md) § Tables) |
| `circuit` | – | the circuit the sheet is drawn on |
| `figure` | – | the figure: the circuit's options, or a logic figure |
| `text` | – | the task's text, a key; default `text.{variant}` if that key exists, else `text` |
| `parts` | yes | the parts a), b), c) with their stations |
| `further` | – | Weiterdenken: stations after the parts |

The title and the summary on the start page are the keys `title` and `summary`; the variants'
labels `variants.<id>` ([texts.md](texts.md)).

## Variants

```yaml
variants:
  ui: { asks: r, open: [R] }
  ur: { asks: i }
  ir: { asks: u, open: [U] }
```

- A variant is one choice of "Gegeben". The learner picks one, or one is drawn.
- Its fields are values of the lesson, read by their bare name (`asks`). A field holds a number,
  a word, a list, or the name of a value (`asks: r`); the last is a word too, so `of: asks` in a
  station names the value `r`.
- `open` is reserved: the circuit's parts no text gives a value for, which A27 accepts drawn
  without one.

## Scenarios

```yaml
scenarios:
  cutter:      { voltages: [6, 9, 12], current: 1..4 step 0.5 }
  toaster:     { voltages: [230],      current: 2.5..5.5 step 0.1 }
  rear-window: { voltages: [12],       current: 5..12 step 0.5 }
```

- One scenario is drawn per sheet, from all of them alike.
- Its fields are data: numbers, words, flags (`true`, `false`), lists, ranges
  ([§ Ranges](#ranges)), and item lists ([§ Item lists](#item-lists)). Expressions read them as
  `scenario.<field>`; `scenario` alone is its id.
- Its texts (setting, the names of its source and device) are in the locales under
  `scenario.<id>`, never in the YAML. A text placeholder reads them by name: `{setting}`,
  `{device.acc}` ([texts.md](texts.md)).
- Every scenario of a lesson has the same fields, except flags, which are false where left out.

## Ranges

A range is a compact string, shown as fields in the editor:

| Range | Means |
|---|---|
| `1..4` | the whole numbers 1, 2, 3, 4 |
| `1..4 step 0.5` | 1, 1.5, 2, …, 4 |
| `0.002..0.05 step 0.001` | the same with decimals |
| `E12(100..10k)` | the E12 values from 100 to 10 000; `E6`, `E12`, `E24`, `E48`, `E96` |
| `[6, 9, 12]` | a list (a YAML list, not a string) |

Bounds may carry an SI prefix (`10k`, `4.7M`, `2.2m`), never a unit. A range's values are
equally likely. The build checks the bounds are in order and the step divides the span.

## Values

```yaml
values:
  u:     { pick: scenario.voltages, unit: V, symbol: U }
  i:     { draw: scenario.current,  unit: A, symbol: I }
  r:     { is: u / i,               unit: Ω, symbol: R }
  lower: { is: u * 0.8,             unit: V, digits: 3 }
```

Values are drawn in their order; a value reads only those above it (and the variant's and the
scenario's fields). A value is one of:

| Form | Gives |
|---|---|
| `pick: <list>` | one item of a list (a list, `scenario.<field>`, a variant field), all alike |
| `draw: <range>` | one value of a range (`1..4 step 0.5`, `E12(100..10k)`, `scenario.current`) |
| `is: <expression>` | a value worked out from the values above |

and the further forms in [§ Picks](#picks) and the value blocks in [§ Blocks](#blocks).

The options of every value:

| Option | |
|---|---|
| `unit` | its unit as Quantus reads it (`V`, `mA`, `Ω`, `kWh`, `km/h`); see [§ Units and money](#units-and-money) |
| `symbol` | its symbol, LaTeX (`U`, `R_i`, `I_{ges}`); required where a station or the working shows it as a symbol |
| `digits` | rounded to this many significant digits when drawn: the value is then exactly that number |

**Quantity:** a value's unit says which quantity the engine compares it with: V voltage, A
current, Ω resistance, W power, with any SI prefix. Another unit has no engine quantity: a value
station checks it against the value itself.

## `nice` and `require`

```yaml
nice:                    # a switch by variant: what the text gives has at most 3 digits
  ui: [i]
  ur: [r]
  ir: [i, r]
require:
  - u - r1 * i >= 0.3 * u
```

- `nice` lists values that must come out with few significant digits: a name (3 digits) or
  `{ name: digits }` (`{ i: 2 }`). It may be a list for every variant or a switch.
- `require` lists expressions that must all be true. It may be a list or a switch.
- The interpreter draws every value anew until both hold, at most **1000 times** in all; then the
  sheet is an error card naming the lesson, variant, scenario and seed. The generic test fails on
  any seed that gets one.

## The circuit

A circuit is a named topology or a drawn one.

```yaml
circuit:
  loop:
    - { id: U, kind: voltageSource, u: u, frame: source, label: scenario.source, card: quantities }
    - { id: R, kind: resistor,      r: r, frame: device, label: scenario.device, card: ohm }
```

**Parts:**

| Field | |
|---|---|
| `id` | its id, which stations and changes name |
| `kind` | a Quantus element kind: `resistor`, `voltageSource`, `currentSource`, `lamp`, `battery`, `wire` … |
| `u`, `i`, `r`, `temp`, `length`, `area`, `internalResistance` … | its fields, each an expression (`u: u`, `r: 2 * r1`) |
| `frame` | an open frame of this id around the part alone |
| `label` | the frame's label, a text key; a name with grammar forms shows its plain form |
| `card` | the topic the frame's label opens |
| `open` | the part is open in every variant: A27 accepts it without a value |

**A value reaches a part exactly:** a part's field gets the expression of its value over the drawn
numbers, as a fraction Quantus reads (`\frac{12}{10.5}`), never a rounded float. A value with
`digits` is rounded on purpose and goes as that number.

**Topologies:**

| Topology | Shape |
|---|---|
| `loop: [a, b, …]` | the parts in one loop, the first on the left, upright |
| `series: [a, b, …]` | parts in a row, as an entry of a loop or a branch |
| `parallel: [a, b, …]` | branches side by side, each a part or a `series` |

`series` and `parallel` nest inside a loop: `loop: [U, { parallel: [R1, { series: [R2, R3] }] }]`.
The further topologies (`line`, `divider`, `bridge`, `two-loop`, `ladder`, `network`,
`thevenin`, `star-delta`) are in [§ Circuit blocks](#circuit-blocks).

**Frames around several parts:**

```yaml
circuit:
  loop: [ … ]
  frames:
    - { id: source, parts: [Uq, Ri], label: scenario.source, card: real-source, box: true, terminals: [A, B] }
```

`parts` the parts it holds; `box: true` a box frame, its contents hidden behind a "?" until a
model station (A1) fills it; `terminals` the names of its two terminals, top then bottom.

**A drawn circuit** (made in the editor's Quantus editor) is stored as Quantus elements, its parts'
fields bound to values:

```yaml
circuit:
  elements: [ … ]          # Quantus EditorElement objects, as Quantus saves them
  bind: { R1.r: r1, U.u: u }
  frames: [ … ]
```

## The figure

A lesson with a circuit has it as its figure. `figure:` adds to it:

| Field | |
|---|---|
| `caption` | under the figure while no station asks anything of it; default the app's caption |
| `draw-note` | A27: what the drawing asks beyond the usual, a key |

A lesson without a circuit may show a logic function ([§ Logic](#logic-values)):

```yaml
figure: { truth-table: f }          # or { kv-map: f }, or { gate-circuit: f, expression: e }
```

`gate-circuit` draws the gates of the expression `e` as it is written, with switches to try.
`caption` is a key here too.

## Parts

```yaml
parts:
  - title: part.a
    task: task.given
    stations: [ … ]
```

- `title` the heading, a key; the app writes the letter in front ("a) Gegeben und gesucht").
- `task` the sub-task as on paper, a key, optional.
- `stations` the stations, in order.
- `when` an expression: the part is left out where it is false.

## Stations

A station is written as its kind with its fields, or as its kind alone where it needs none:

```yaml
stations:
  - given: { ui: [u, i], ur: [u, r], ir: [i, r] }
  - asked: [asks]
  - value: { of: asks, part: R, formula: { by: asks, r: u / i, i: u / r, u: r * i } }
  - own
```

A kind whose fields are one list (`given`, `asked`) may take the list (or a switch of lists)
directly as its body.

**The fields of every station:**

| Field | |
|---|---|
| `id` | unique on the sheet; default the kind's own (`given`, `asked`, `own`), the value asked (`of`), or the kind and its place (`choice-2`) |
| `title` | a key; default `<id>.title` if it exists, else the kind's own or the quantity's ("Widerstand $R$") |
| `question` | a key; default `<id>.question` |
| `solution` | a key; default `<id>.solution`; a value station without one derives it from `formula` |
| `caption` | what the figure expects while it is open, a key; default `<id>.caption` if it exists |
| `hints` | exactly three: thought prompt, hint, approach ([§ Hints](#hints)) |
| `cards` | the topics its question links; default the topics its hints link |
| `after` | the stations it waits for, by id; default every station of the parts before it that is not optional |
| `when` | an expression: the station is left out where it is false |
| `levels` | the levels it is asked on (`[1, 2]`); default all |
| `instead` | a station offered where this one is not (on the other levels or devices) |
| `devices` | the devices it is offered on: `desktop`, `tablet`, `phone`; default all |
| `on-figure` | it works on the figure: on a narrow page it links back up to it |
| `placeholder` | an example answer for the empty input, a key |
| `clips` | the clips "Zeig mir, wie" by id, where those of its kind don't show what it asks |

### Hints

```yaml
hints:
  - hint.law                       # a key
  - { text: hint.solved-for, card: ohm }
  - formula                        # the station's formula, written out
```

Always three, in order: thought prompt, hint, approach. Each is a key, a key with the topic it
links, or `formula`: the station's formula as an equation in symbols
(`$I = \frac{U}{R}$`).

### The kinds

Every station kind of the registry (`src/kinds/`) is a kind here, under its check type in
kebab-case; its fields are its check's, with expressions for numbers and keys for texts. What
the app works out itself (answers, wrong options, the Lösungsweg) the lesson does not write.

| Kind | Code | Fields | The app derives |
|---|---|---|---|
| `given` | A5 | the values the text gives (a list or a switch); `decoys`: further symbols offered | each value with its symbol and unit; chips on level 1, typed lines from level 2; money typed with € |
| `asked` | A28 | the values asked | their symbols; from level 2 |
| `value` | A10, A14, A22 | see below | title, solution, Lösungsweg |
| `own` | A11 | – | optional, counts for nothing |
| `choice` | A6 | `options`, `multiple`, `shuffle` (default true) | the order |
| `tendency` | A7 | `change`, `ask: [R.current, R.resistance]` | the right tendencies, by solving both circuits; the shuffled rows |
| `model` | A1 | `frame` (a box frame), `options` | the pictures, placed in the frame |
| `arrows` | A2 | `currents`, `voltages` (flags), `system` (`consumer`, `generator`), `spans` (terminal pairs `A-B`), `given: random` | the given arrows' random directions |
| `junctions`, `loops`, `balance` | A3, A4, A13 | – | – |
| `signs` | A8 | `rule` (`junction`, `loop`), `index` | – |
| `equation` | A9 | `rules`, `expected` (LaTeX), `definitions`, `solved-for` | `values`: every value with a symbol, in SI units from its unit |
| `table` | A12 | `rows` (parts), `quantities` | the symbols |
| `reduce` | A16 | `source` | – |
| `fault` | A17 | `part` (an expression or a pick), `readings: [U.current, R2.voltage]` | the readings, by solving the circuit with the part broken |
| `build` | A15 | `remove`, `palette`, `requirements` | its start (the circuit less `remove`), its example |
| `sketch` | A20 | `plot`, `xs`, `tolerance` | – |
| `component` | A21 | `catalogue`, `need`, `most`, `best` | options, labels, the why of each |
| `order` | A23 | `steps`, `free` | a start never already right |
| `truth-table` | A25 | `function`, `columns`, `given` | – |
| `number` | A26 | `value`, `format`, `from` | the digits shown in `from` |
| `kv-fill` | A29 | `function`, `given` | – |
| `kv-blocks` | A30 | `function`, `form` (`dnf`, `knf`), `minimal` | – |
| `expression` | A31 | `function`, `form` | the example, a right expression in that form |
| `terms` | A32 | `function`, `form`, `asked` (`implicants`, `primes`, `essentials`, `cover`) | – |
| `qmc-table` | A33 | `function` | – |
| `gates` | A34 | `function`, `palette`, `max-gates`, `max-levels` | the example; with `instead: choice`, its decoys (mutants) |
| `bit-row` | A35 | `a`, `b`, `operation`, `width`, `representation`, `asked` | – |

A27 `draw` is never written: from level 3 the app puts it before the stations on the figure
(from the circuit, its frames and `open`); an Einführung's spotlights may name it `draw`.

Station blocks (`milliamperes`, `explore`, `kv-neighbours` …) build one of these kinds from fewer
fields: [§ Station blocks](#station-blocks).

### `value`

The station that asks a value with its unit.

```yaml
- value:
    of: asks                     # the value asked: r, i or u by variant
    part: R                      # where the engine measures it
    formula: { by: asks, r: u / i, i: u / r, u: r * i }
```

| Field | |
|---|---|
| `of` | the value asked, by name; its symbol, unit and quantity are the station's |
| `quantity` | without `of`: `current`, `voltage`, `power`, `resistance`, its symbol the quantity's (`I`) or `symbol` |
| `part` | checked against the engine's value of the quantity at this part |
| `between` | checked against the resistance the rest of the circuit has between the source `between`'s terminals |
| `expected` | without `part`: checked against this expression; default the value `of` |
| `formula` | the right side of the equation that works it out, over values; the Lösungsweg and the solution come from it |
| `unit` | the answer must be given in this unit (`mA`): A14 |
| `change` | the circuit changed so first: A22 ([§ Changes](#changes)) |
| `times` | with `part`: this many times the part's value (both cores of a cable) |
| `tolerance` | how far off it may be, relatively; default 0.01 |
| `factor` | an estimate: right within this factor either way |
| `signed` | the sign counts, following the learner's arrows |

With `part`, the generic test checks that the engine's value and `formula`'s agree, so a lesson
can't ask what its own numbers contradict.

### Changes

`change` (tendency, value, variations) is a map from a part's field to an expression, or from a
part to what is done to it:

```yaml
change: { U.u: lower }                     # a field set
change: { L1.r: 2 * r_l, L2.r: 2 * r_l }   # several at once
change: { R1: remove }                     # taken out
change: { R2: bridge }                     # replaced by a wire
```

### `choice`

```yaml
- choice:
    id: closed
    options:
      - { id: closed, right: true }
      - { id: open, why: closed.why.open }
      - { id: shorted, why: closed.why.shorted }
```

| Option field | |
|---|---|
| `id` | its id; its text is `<station>.option.<id>` |
| `text` | another key for its text |
| `right` | `true`, or an expression (`i < fuse`) |
| `why` | why it is wrong, shown when chosen; default `<station>.why.<id>` if it exists |
| `picture` | a picture of the circuit ([§ Circuits for pictures](#circuits-for-pictures)) |
| `when` | the option is left out where false |

One option is right, or with `multiple: true` any number. The build checks the expressions of
`right` leave one true per seed (or at least one with `multiple`).

## `further`

Weiterdenken: a list of stations after the parts, written as a part's. Each waits for the parts'
stations unless its `after` says otherwise.

## What the app derives

So that a lesson doesn't write it:
- the Lösungsweg of a value station and its solution text, from `formula` and the values
- station titles from the quantity ("Widerstand $R$") where the locales have none
- Given's decoy symbols (U, I, R, P where the values are of those) and its lines per level
- the shuffled options of choice and tendency stations, from the seed
- `after`: the stations of the earlier parts
- A27, from level 3
