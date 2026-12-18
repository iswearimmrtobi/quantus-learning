# The lesson format

A lesson is one file, `lessons/<id>.yaml`. It declares a task: what varies (variants, scenarios,
values), what it is drawn on (circuit or figure), and what is asked (parts and their stations).
It writes no texts: every text is a key into the pack's locales ([texts.md](texts.md)). The app's
interpreter turns lesson, seed and variant into a worksheet.

## Conventions

- **YAML, restricted:** YAML 1.2 core schema; no anchors, aliases, merge keys or tags. Strings
  need no quotes unless YAML wants them: a leading `{`, `[`, `*`, `&`, `!`, `|`, `>`, `%`, `@`, a
  `: ` or ` #` inside, and inside a flow map `{ … }` or list `[ … ]` any `,`, `{`, `}`, `[`, `]`
  (a text with commas, LaTeX with braces). In double quotes a backslash is doubled
  (`"I = \\frac{U}{R}"`); unquoted, it stays as it is.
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
| `tables` | – | constant tables of the lesson's own ([§ Tables](#tables)) |
| `pictures` | – | circuits derived for pictures ([§ Circuits for pictures](#circuits-for-pictures)) |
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
  ([§ Ranges](#ranges)), item lists ([§ Item lists](#item-lists)), and maps of these
  (`load: { resistance: E12(2.7..4.7) }`, read as `scenario.load.resistance`). Expressions read them as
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
| `is: <expression>` | a value worked out from the values above; a value named alone (`is: u2d`) is taken as written, a decimal staying one |

and the further forms in [§ Picks](#picks), [§ Item lists](#item-lists), [§ Tables](#tables),
[§ Logic values](#logic-values) and [§ Numbers in bits](#numbers-in-bits).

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
| `card` | the topic the frame's label opens; a switch by variant or a value too |
| `open` | the part is open (A27 accepts it without a value): `true` in every variant, or where an expression holds (`variant == current`) |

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
A `parallel` may stand at the top of a circuit too: its branches close on each other, the source
in one of them (`parallel: [{ series: [V, R1] }, R2, R3]`, the Einführung's T3).
The further topologies (`line`, `divider`, `bridge`, `two-loop`, `ladder`, `network`,
`thevenin`) are in [§ Circuit blocks](#circuit-blocks).

**Frames around several parts:**

```yaml
circuit:
  loop: [ … ]
  frames:
    - { id: source, parts: [Uq, Ri], label: scenario.source, card: real-source, box: true, terminals: [A, B] }
```

`parts` the parts it holds (a repeated part's template, `R#`, every part it is written out as); `box: true` a box frame, its contents hidden behind a "?" until a
model station (A1) fills it; `terminals` the names of its two terminals, top then bottom.

**A circuit by variant:** where the variants are drawn on different circuits (a device by its
rating plate in one, by its resistance in the others), `circuit` is a switch of circuits:
`{ by: variant, power: { loop: [ … ] }, else: { loop: [ … ] } }`.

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

`{ text: formula, card: ohm }` is the formula with the topic it links. A card may be a switch, by variant or
by a value: `card: { thevenin: thevenin, norton: norton }` (B12); so may a frame's.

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
| `asked` | A28 | the values asked; `{ of: u0, names: [U_q] }` takes other symbols for one too (B12) | their symbols; from level 2 |
| `value` | A10, A14, A22 | see below | title, solution, Lösungsweg |
| `own` | A11 | – | optional, counts for nothing |
| `choice` | A6 | `options`, `multiple`, `shuffle` (default true), `sample` | the order; with `sample: n`, `n` of the wrong options |
| `tendency` | A7 | `change`, `ask: [R.current, R.resistance]`; `symbols: { LED.voltage: U_F }` where a part's id gives none | the right tendencies, by solving both circuits; the shuffled rows |
| `model` | A1 | `frame` (a box frame), `options`; `turn`: the options' pictures turned by quarter turns (a battery standing in the figure shown lying across) | the pictures, placed in the frame |
| `arrows` | A2 | `currents`, `voltages` (flags), `system` (`consumer`, `generator`), `spans` (terminal pairs `A-B`), `given: random` (every part), `given: [R1, R3, R2]` (one part a branch) or `[{ id: R1, forward: true }]` as written | the given arrows' random directions |
| `junctions`, `loops`, `balance` | A3, A4, A13 | – | – |
| `signs` | A8 | `rule` (`junction`, `loop`), `index` | – |
| `equation` | A9 | `rules`, `expected` (LaTeX), `definitions`, `solved-for` | `values`: every value with a symbol, in SI units from its unit |
| `table` | A12 | `rows` (parts; default every resistor of the circuit), `quantities` (default voltage, current, power) | the symbols, $R_1$ … |
| `reduce` | A16 | `source` | – |
| `fault` | A17 | `part` (an expression or a pick), `readings: [U.current, R2.voltage]` | the readings, by solving the circuit with the part broken |
| `build` | A15 | `remove`, `palette`, `requirements`; `circuit`: a picture to build into in place of the lesson's circuit | its start (the circuit less `remove`), its example |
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
change: { broken: remove }                 # the part a value names (a picked word, a `parallel-part`)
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

One option is right, or with `multiple: true` any number. `sample: n` shows only `n` of the wrong
options, sampled anew for every seed (D1's statements). The build checks the expressions of
`right` leave one true per seed (or at least one with `multiple`).

## `further`

Weiterdenken: a list of stations after the parts, written as a part's. Each waits for the parts'
stations unless its `after` says otherwise, and is A22 whatever it asks (a choice, a tendency, a
value).

## Scenarios that shape the task

A scenario may decide more than numbers: in B4, B8, B11, B12, B22 and M1 it decides the shape of
the task.

```yaml
scenarios:
  strain-gauge:
    r0: 120
    strain: 0.0005..0.003 step 0.0005
    values:
      r_x: { is: scenario.r0 * (1 + 2 * scenario.strain), unit: Ω, symbol: R_x }
  pt100:
    temperature: 20..80 step 5
    values:
      r_x: { is: 100 + 0.385 * scenario.temperature, unit: Ω, symbol: R_x }
  short:
    short: true                       # a flag
    variants: [currents]
    circuit: { loop: [ … ] }
    require: [i_k > 100 * fuse]
```

| Field | |
|---|---|
| `values` | its own values: one of the lesson's name takes its place, in the lesson's order; one the lesson lacks comes before the lesson's values |
| `circuit` | its own circuit, in place of the lesson's |
| `require`, `nice` | added to the lesson's |
| `variants` | the variants it is drawn in; default all |
| a flag | `true` or `false`, false where a scenario leaves it out; `when: scenario.short`, `when: not scenario.heating` |

`scenario == short` compares the scenario's id. Stations that exclude each other by `when:` may
share an id (one tendency per scenario in B4); the generic test checks no sheet has two
stations of one id.

## Picks

| Form | Gives |
|---|---|
| `draw: 2..4` | a whole number from 2 to 4 (a range's step defaults to 1) |
| `pick: [top, bottom]` | a word: a coin |
| `pick: scenario.voltages, except: u1` | one item, not the value (or list of values) `except` names |
| `chance: 0.4` | a flag, true with this probability |
| `sample: scenario.devices, count: 2..4` | an item list of so many distinct items, in random order; `count` a number, range or expression |
| `shuffle: [r1, r2, r3]` | the whole list in random order |
| `first: scenario.shares, where: item > 0.3` | the first item, in the list's order, for which `where` holds; where none does, the values are drawn again |

Distinct values are a `require`: `require: [n != m]`.

## Item lists

A list of items, each with its values, its part in the circuit, its line in Given and Asked, its
words in the text, and a term in sums.

```yaml
scenarios:
  kitchen:
    devices:                                   # an item list: each item an id and its fields
      - { id: kettle,  p: 2000 }
      - { id: toaster, p: 800 }
      - { id: radio,   p: 20 }
values:
  u:       { is: 230, unit: V, symbol: U }
  devices: { sample: scenario.devices, count: 2..3 }
  p:       { each: devices, is: item.p, unit: W, symbol: P_# }
  i:       { each: devices, is: item.p / u, unit: A, symbol: I_# }
  total:   { is: sum(i), unit: A, symbol: I }
circuit:
  loop:
    - { id: U, kind: voltageSource, u: u }
    - parallel: { each: devices, part: { id: R#, kind: resistor, r: u^2 / item.p, frame: device#, label: item } }
```

- **An item list** is a scenario field holding a list of maps, each with an `id`; its names are in
  the locales under `scenario.<scenario>.<field>.<item>`. `sample` draws from it; `repeat: n`
  makes `n` plain items (B4's equal lamps), each with only its number.
- **`each: <list>`** makes a value one per item. In it, `item` is the item and `index` its number
  from 1, and a list value as long as the list is the item's own (`is: p / u` is $P_k / U$; `sum(p)`
  is still the whole list). Outside, the value is a list; `sum(i)` and `count(i)` read it whole,
  `devices.p` is the list of the items' `p`.
- **`#`** in an id, a symbol or a frame stands for the item's number: `R#` is `R1`, `R2`, …;
  `P_#` is $P_1$, $P_2$, ….
- **In the circuit**, `{ each: <list>, part: { … } }` stands for one part per item inside a
  `series` or `parallel`; `{ repeat: n, part: { … } }` for `n` equal parts.
- **In Given and Asked**, a list value is one line per item; equal values are grouped
  (`R_1 = R_2 = R_3 = 47 Ω`). `{ of: p, leave-out: last }` gives every item but the last, `{ of: p,
  only: last }` only the last (B5's unknown device).
- **In texts**, `{devices|list}` names the items, `{p|list}` gives their values ([texts.md](texts.md)).
- **In a formula**, `sum(p) / u` is written out in the Lösungsweg as
  $\frac{P_1 + P_2 + P_3}{U}$.

## Generated stations

One station per item of a list: a star resistor per corner, a share per source, a number per
asked base.

```yaml
- value:
    each: corners
    id: star-{item}
    of: r_star
    formula: item.left * item.right / (item.left + item.right + item.opposite)
```

- `each` names a list (an item list, a list value or a list of words); `as: <name>` calls the
  item so instead of `item`.
- `{item}` in the id and in keys is the item's id (or the word); `{index}` its number.
- An `of` that names a list value asks the item's own value.
- The stations follow one another in the list's order, each after the one before.

## Tables

Constant tables: materials, the catalogues of A21, the laws and operators with their texts. A
pack's tables are files `tables/<id>.yaml`; a lesson may add its own under `tables:`.

```yaml
# tables/materials.yaml
units: { rho: Ω*mm^2/m, alpha: 1/K }
rows:
  copper:    { rho: 0.0178, alpha: 0.0039 }
  aluminium: { rho: 0.0282, alpha: 0.0040 }
```

- `rows` by id, each a map of numbers or words; `units` the unit of a field, for every row.
- The names of rows are texts under `table.<id>.<row>` in the locales, other texts of a row
  under `table.<id>.<row>.<field>`.
- `pick: table.materials` gives a row; `{ row: table.materials, id: scenario.metal }` looks one
  up by id. Its fields are read in expressions as `material.rho`.
- A catalogue (A21) is a table whose rows have a `value`, the rating compared, in its `units`.
  Its rows are labelled by their rating (`16 A`); names under `table.<id>.<row>` are optional.

## Units and money

- **Units** are written as Quantus reads them, with SI prefixes: `V`, `A`, `Ω`, `W`, `Wh`,
  `kWh`, `J`, `MJ`, `s`, `min`, `h`, `m`, `km`, `mm^2`, `g`, `kg`, `km/h`, `kg/m^3`, `°C`, `K`,
  `Ω*mm^2/m`, `1/K`, `%`.
- The app writes a unit in LaTeX itself; `unit-tex` overrides how it is shown
  (`unit-tex: \tfrac{km}{h}`) while answers are still typed as `unit`.
- **Money:** `€`, `ct`, and prices per unit as `€/kWh`, `€/kg`. Money is shown with two decimals;
  a price per unit with as many as it has, at least two. An answer in money may carry €, EUR,
  Euro, or be given in ct.
- **`%`**: a plain ratio written in percent (0.05 is 5 %).
- **A9's values** (`equation`) are handed to the engine in SI units, converted from each value's
  unit: the lesson writes `s` in km and `t` in h; the app gives the engine `s · 1000` and
  `t · 3600`.
- **In texts** a value is written with at most four significant digits, trailing zeros dropped,
  unless `digits` says otherwise; money as above.

## Logic values

Logic functions and what is derived from them are values too.

| Form | Gives |
|---|---|
| `logic-function: { inputs, ones, dont-cares, min-primes, cyclic, require }` | a random function: `ones` and `dont-cares` how many rows (a number or range) |
| `logic-rows: { inputs, ones: [1, 3, 5], dont-cares: [7] }` | a function from its rows |
| `logic-expression: { inputs, expression }` | a function from an expression, LaTeX as Quantus's logic mode reads it (`c \land b \lor \lnot a`) |
| `random-expression: { inputs, products: [2, 3], negate: 0.4 }` | an OR of products of the sizes given, inputs sampled, each negated with that chance; never constant |

`inputs` lists the inputs, most significant first (`[c, b, a]`); row `k` is the number `k`.
`require` lists what the function must have, by name, redrawn within the cap of `nice`:
`cover-larger-than-cell`, `knf-blocks: 2`, `has-essentials`, `essentials-not-cover`,
`prime-with-dash`, `more-primes-than-cover`, `has-consensus`, `minimal-cheaper`,
`cofactors-differ: a` (both cofactors of input `a` non-constant and different).

**Derived:** each a value, read by stations and texts.

| Block | Gives |
|---|---|
| `minimal: f, form: dnf` | the minimal DNF (or KNF) as an expression; `.cover` its blocks |
| `canonical: f, form: dnf` | the canonical DNF (KNF); `.short` as `Σm(…)` (`ΠM(…)`) |
| `primes: f` / `essentials: f` | the prime implicants / the essential ones, as a list of patterns (`1-0`) and terms |
| `minterm: f, row: r` / `maxterm: f, row: r` | the minterm or maxterm of a row |
| `multiplied-out: e` | the expression multiplied out to a DNF |
| `negations-in: e` | De Morgan applied until only inputs are negated |
| `nand-only: f` / `nor-only: f` | the NAND-only / NOR-only form of the minimal form |
| `cofactor: f, input: a, value: 1` | the function of the other inputs with `a` set |
| `consensus: [p, q]` | the consensus of two products; `.decoy` a near miss |
| `cost: e` | the gate-input cost; `.sum` written out |
| `ones-count: f` | the number of rows that are 1 |
| `value-at: f, row: r` | 0 or 1 |
| `row-of: f, value: 1` | a random row, among those with the value if given |
| `neighbours: f, row: r` | the rows one input apart in the KV map |
| `mutants: e, count: 2` | expressions one change away (an operator swapped, a literal negated) that differ from `e` |
| `table: operators, of: e` | the operator of an expression, as a row of the pack's operator table |

## Numbers in bits

| Block | Gives |
|---|---|
| `in-base: n, base: 2, places: 8` | the digits of `n` in a base, padded to `places`; `.expansion` as `1·2^3 + 0·2^2 + …` |
| `word: n, representation: twos-complement, width: 8` | the word of `n`: `unsigned`, `sign-magnitude`, `ones-complement`, `twos-complement`, `gray`, `bcd` |
| `columns: [x, y], operation: add, width: 8` | adding or subtracting two words column by column: `.carries`, `.result`, `.c`, `.v` |
| `division-steps: n, base: 2` | the repeated division for the working (D8) |

Grouping digits by 3 or 4 and `rwx` from bits are text formats ([texts.md](texts.md)).

## Circuit blocks

**Topologies,** besides `loop`, `series` and `parallel`:

| Topology | Fields | Shape |
|---|---|---|
| `line` | `source`, `load`, `core` (the fields of one core), `inner`, `out`, `back` | a load on a cable: a core inset in the top and in the bottom wire (`L1`, `L2`), in open frames `out` and `back`, labelled by the keys `out` and `back`; `inner` an inner resistance in the source's frame |
| `divider` | `source`, `top`, `bottom`, `load` | `loop(source, series(parallel(bottom, load), top))`; `load` optional |
| `bridge` | `source`, `arms` (four parts), `middle` | two dividers side by side; `middle` between their mid points `C`, `D`, else open there |
| `two-loop` | `left`, `middle`, `right` | three branches side by side, each a list of parts; the middle one's ends `A` and `B` |
| `ladder` | `source`, `rungs`, `r` | the R–2R ladder of `rungs` rungs (an expression); its parts `Rs1` … along, `Rp1` … down, `Rt` the termination |
| `network` | `source`, `count`, `values` | a random series–parallel network of `count` resistors (an expression) with values drawn from `values`, or a list value's items in order; its parts `R1` …, its shape the same for the same values |
| `thevenin` | `sources`, `above`, `middle`, `load` | one or two sources, the resistors above them (one each, or a list in series from the top), the middle branch, and the load between `A` and `B`; the network between A and B is every part but the load |

Each topology's fields are parts (or lists of parts); the generic test solves every seed's
circuit. Star–delta lessons use `bridge` with a `middle` and the value block `delta-of`.

**Parts:**
- a current source: `kind: currentSource` with `i`
- `flipped: true`: drawn the other way round (an LED's drop as a source against the current)
- rated parts: Quantus's fields `ratedU`, `ratedP`
- `{ repeat: n, part: … }` and `{ each: list, part: … }`: [§ Item lists](#item-lists)

**Frames:** `frame:` on a part is an open frame around it alone; `frames:` with `parts` around
several, or around one alone (with its `terminals`, as B10's load), or across branches no one holds (B12's network, its terminals named from the top); `box: true` hides the contents until A1 fills it; `terminals: [A, B]` names its
terminals.

**What a network shows its source** (B7): `{ resistance-of: circuit }` is the resistance the
source of the loop sees, worked out from its parts (`without: broken`: with that part taken out); `{ parallel-part: circuit }` a part in a group
in parallel whose break leaves the network joined, as a part (`.id`, `.r` with its symbol $R_k$),
or an empty word where nothing is in parallel.

**The delta of a bridge** (B23): `delta: { delta-of: circuit, side: side }` with `side` a picked
word (`top`, `bottom`) gives the delta's `members` (three parts), its `corners` (three item
names) and the arms `kept`.

## Circuits for pictures

Pictures of options are derived from the lesson's circuit:

```yaml
pictures:
  opened:  { open: [U, R] }            # the wire between U and R cut
  bridged: { bridge: R }               # R replaced by a wire
  shorted: { short: R }                # a wire across R, R still drawn
  ideal:   { swap: { Ri: wire } }
  current: { swap: { Uq: currentSource } }
  side:    { arrange: parallel }       # the parts rearranged side by side
  without: { remove: R2 }
```

An option or a model's option names one as `picture: opened`; `picture: circuit` is the lesson's
own. A picture with a `circuit` of its own (written as the lesson's) starts from that one instead,
changed as the rest says: B8's divider into the input it feeds, a load the sheet's circuit has not.

## Station blocks

A station block builds a registry kind from a few fields, working out its answer, its wrong
options and its working.

| Block | Builds | Fields | Works out |
|---|---|---|---|
| `milliamperes` | A14 | `of`, `part` | the same current asked in mA |
| `explore` | A19 (value) | `of` or `quantity`, `part`, `minus` (another part whose quantity is taken off: a bridge voltage $U_3 - U_4$), `slider: { part, field, also, range, start, template }`, `at`, `asks` | the slider, the plot of the quantity over the slider's value, its axes rounded from the values; the answer at the slider's value `at`, or the value `asks` (a slider value read off the plot, its working the station's) |
| `equivalent-source` | value | `quantity` (`voltage`, `resistance`, `current`), `between: [A, B]`; `of` and `formula` as a value station's, for its working and solution; `change` the circuit changed first (B12's share of one supply) | the network between A and B, from the topology |
| `set-up` | A6 on levels 1–2, A9 on 3–4 | `equation`, `wrong` | the choice of the equation with the wrong ones and their why; then the equation typed |
| `probe` | A6 | `equation`, `of`, `step`, `count` | candidates `x + k · step` (k = ±1…±3, positive), `count` sampled, each with its substitution as the why |
| `rearrange` | A9 | `formula` (`whole = a * b`), `for` | solved for `for`, with its steps; the value in numbers |
| `kv-neighbours` | A6 | `row`, `inputs` | the neighbours, the decoys: the rows ±1, only those below |
| `row-setting` | A6 | `row`, `inputs` | `c = 1, b = 0, a = 1`; decoys: the bits reversed, the last bit flipped |
| `implicant` | A6 | `function` | a prime, a smaller implicant within a larger one, a term that is none and the 0 it covers |
| `consensus` | A6 | `pair` | the consensus and its decoy |
| `minterm`, `maxterm` | A6 | `function`, `row` | the term and a short decoy |
| `operator` | A6 | `expression`, `table`, `count` | the right operator and `count` others sampled, each with where it is 1 |
| `law` | A6 | `law`, `table`, `count` | the law and `count` others sampled, each with what it says |

The slider's values are a `range`, or `min`, `max` and `step`, expressions over the sheet's
values; in `template`, `{x}` is the slider's value and `{name}` a value with its unit
(`\frac{{rho} \cdot {x}\,\mathrm{m}}{{a}}`).

**Registry kinds with derived fields:**
- `model` options by swaps: `{ id: ideal, swap: { Ri: wire }, why: … }`; `right: true` on the
  frame's own contents.
- `arrows` with `given: random`, or a list of parts (one a branch): their current arrows drawn,
  in random directions.
- `fault` with `part: broken` and its `readings` computed.
- `build` with `requirements: [{ part, quantity, min, max, text }]` (expressions, either bound
  open), and `instead: { choice: … }` with pictures for a phone.
- `component` with `catalogue` (a table, or a list of `{ when, table }`, the first that holds),
  `need` (the least rating, an expression), `most` (the greatest), `best` (`smallest`, `largest`).
- `order` with `steps` (ids; texts `<station>.step.<id>`), `free` pairs; its start shuffled and
  never already right.
- `gates` with `instead: choice`: the choice between the circuit and two of its `mutants`.

**The equation template** (M1) is a value: `{ equation: { left: fee + price * x, right: total,
unknown: x } }`. `set-up` and `probe` read it; texts show it in symbols (`\sym`) or in numbers.

## Workings

A value station's Lösungsweg is its `formula` worked out. `working:` adds to it (a table, A12, a balance, A13, and an
equation, A9, have only what `working:` gives):
- a list of station ids: their lines come first (power → energy → cost), a later line taking what
  an earlier one works out from it, not the value put in again; an entry
  `{ of: u_ab, formula: … }` in it is a line of its own, a value worked out by its formula;
- `{ reduce: circuit }`: the network's reduction, merge by merge up the tree, then U, I, P down
  it from the source's voltage, or a current source's current, to what the station asks; for a
  station `between` the source's terminals, the merges alone; a part the station's `change`
  removes left out first (B7);
- `{ division: n, base: 2 }`: the division steps (D8);
- `{ star: delta }`: the star resistors from the delta (B23).

## What the app derives

So that a lesson doesn't write it:
- the Lösungsweg of a value station and its solution text, from `formula` and the values
- the Lösungsweg of an equation checked against `expected`: that equation, after what `working:` brings
- station titles from the quantity ("Widerstand $R$") where the locales have none
- Given's decoy symbols (U, I, R, P where the values are of those) and its lines per level
- the shuffled options of choice and tendency stations, from the seed
- `after`: the stations of the earlier parts
- A27, from level 3
