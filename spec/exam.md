# The exam format

An exam is `exams/<id>.yaml`: one story told once, in parts a), b), c). Each part is a lesson of
the pack drawn in a variant and a scenario of the exam's own, with only some of its stations.
There is no exam circuit: each part draws its lesson's circuit, kept consistent through bound
values and `continues`.

```yaml
# exams/motorhome.yaml: texts under motorhome.*
id: motorhome
parts:
  a:
    lesson: real-source
    variant: terminal
    scenario: { voltages: [12.6, 12.7, 12.8], inner: 0.01..0.05 step 0.005, current: 2..5 step 0.5 }
    stations: [given, asked, drop, inner, load-resistance]
    asked: [r_i, r_l]
  b:
    lesson: line
    variant: cable
    scenario: { power: 40..70 step 5, metal: copper, length: 3..6 step 0.5, cross-sections: [1.5, 2.5], temperature: 20 }
    with:  { u: a.u_q }
    carry: { r_i: a.inner }
    continues: a
    stations: [given, asked, model, core, current, drop, load-voltage]
    asked: [du, u_l]
```

## Keys

| Key | |
|---|---|
| `id` | the exam's id and its namespace in the locales |
| `languages` | the languages its texts are written in, if not its pack's |
| `values` | exam values, drawn first, as a lesson's (any form, `require` and `nice` too) |
| `require`, `nice` | on the exam values |
| `scenarios` | exam scenarios: one is drawn, after the values |
| `parts` | the parts, by letter, in order (`a`, `b`, …) |

Its texts: `title`, `story` (told once, above the parts), `task.<part>` (what a part asks, after
its letter), `scenario.<part>` (the texts of a part's own scenario), `scenario.<id>` (the texts of
an exam scenario), and the part texts `text:` names.

The exam is offered once the lessons of its parts are done; the file doesn't list them.

## A part

| Field | |
|---|---|
| `lesson` | the lesson, by id |
| `variant` | the lesson's variant; a list: one is drawn |
| `scenario` | a scenario with the fields of the lesson's scenarios, `exam`: the exam scenario drawn, or a scenario of the lesson by its id (`motorhome`), its texts the lesson's |
| `stations` | the stations kept, by id, from anywhere in the lesson (parts and `further`) |
| `asked` | narrows Asked (A28) to these values |
| `given` | the values Given (A5) lists, in place of the lesson's (those an earlier part works out left out) |
| `values` | values of its own, added to its scenario's as a lesson scenario's: one of a name the lesson has takes its place, a new one comes first |
| `circuit` | a circuit of its own, in place of the lesson's: the Wohnmobil's e) hangs the fridge of b) on its cable |
| `with` | lesson values (or scenario fields) bound to earlier values instead of drawn |
| `carry` | lesson values bound to the learner's answers of earlier value stations |
| `continues` | the earlier part whose drawing A27 starts from |
| `same` | an earlier part whose drawn sheet this part goes on with |
| `text` | a key in place of the lesson's text |
| `when` | an expression over the exam values: the part is left out where false |

- **`scenario:`** has the lesson's scenario shape; its texts are the exam's
  (`motorhome.scenario.b.setting`). A scenario that only an exam uses lives in the exam, not in the
  lesson. One the lesson draws too is named by its id (`scenario: motorhome`, the Wohnmobil's
  parts): the lesson's, with its texts.
- **`stations:`** keeps stations by id. The models (A1) that complete the figure stay without
  being named, and `after` passes through the stations left out.
- **`with: { v: x.w }`:** the lesson value `v` is not drawn but takes part `x`'s value `w`, or the
  exam value `exam.w`. The `is:` values of the lesson are worked out from it, and `nice` and
  `require` redraw only the values still free. A logic value is bound the same way
  (`with: { f: exam.f }`); a scenario field too (`with: { scenario.value: exam.t }`).
- **`carry: { v: x.station }`:** like `with`, the true value being the expected answer of the
  value station `station` of part `x`. While the learner's last answer there is wrong (not
  solved, solution not seen), their own number is used, and everything worked out from `v` with
  it: an earlier mistake counts once (Folgefehler). Parts bound to `v` are open in A27, since no
  text gives them. One carry covers every part bound to the same value (both cable cores).
- **`continues: x`:** A27 starts from part `x`'s drawing as the learner left it.
- **`same: x`:** the part is part `x`'s sheet, drawn once: it has only `stations`, `asked`,
  `task` and `text`, and keeps other stations of that sheet than `x` does (the greenhouse's a)
  and c)).
- **`text:`** replaces the lesson's text. A placeholder of a carried value writes its symbol and
  the part it comes from ("$R_i$ aus a)"), not its number; the app's text
  `app.exam.carried` says how.

## Drawing an exam

1. The exam values, with their `require` and `nice`.
2. The exam scenario, if the exam has any.
3. The parts in order. A part draws its lesson in its variant and scenario, with the values of
   `with` and `carry` bound; a part with `same` draws nothing.

The same seed gives the same exam. A carried value counts the learner's answer only when the
sheet is shown, never when it is drawn, so fingerprints don't depend on answers.

## Exam values and scenarios

The weather station: values drawn by the exam, handed to each part's scenario.

```yaml
id: weather
values:
  t:      { draw: -40..-5, unit: °C, symbol: T }
  offset: { draw: 40..60 }
parts:
  a: { lesson: bin-oct-hex, variant: hex, with: { scenario.value: t + offset }, stations: [hex] }
  b: { lesson: signed, variant: twos, with: { scenario.value: t }, stations: [word, range] }
  c: { lesson: twos-arithmetic, variant: add, with: { scenario.a: t, scenario.b: offset }, stations: [sum, flags] }
```

The greenhouse: an exam scenario handed to two lessons, and one sheet in two parts.

```yaml
id: greenhouse
scenarios:
  frost: { inputs: [c, b, a], expression: c \land \lnot b \lor a }
  dry:   { inputs: [c, b, a], expression: \lnot c \land b \lor b \land a }
  storm: { inputs: [c, b, a], expression: c \lor b \land \lnot a }
parts:
  a: { lesson: design, scenario: exam, stations: [table, blocks] }
  b: { lesson: nand-nor, variant: nand, scenario: exam, stations: [form, gates] }
  c: { same: a, stations: [expression, cost] }
```

The combination lock: a logic function drawn by the exam and bound in every part.

```yaml
id: combination-lock
values:
  f: { logic-function: { inputs: [d, c, b, a], ones: 4..5, dont-cares: 2, min-primes: 3, require: [has-essentials] } }
parts:
  a: { lesson: dont-cares, with: { f: exam.f }, stations: [fill, blocks] }
  b: { lesson: quine-mccluskey, with: { f: exam.f }, stations: [table, primes] }
  c: { lesson: cover-table, variant: essentials, with: { f: exam.f }, stations: [essentials, cover] }
```

## Build checks

- the lesson, the variant and every station kept exist;
- `with` and `carry` name values of the lesson (or fields of its scenarios), and only earlier
  parts or the exam;
- a carry's station is a value station whose value has the bound value's unit;
- a part's `scenario` has the lesson's scenario fields;
- `continues` and `same` name an earlier part; `same` names one with the same lesson;
- the generic test and the fingerprints cover exams as they cover lessons.
