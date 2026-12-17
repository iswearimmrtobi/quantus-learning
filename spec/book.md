# The Formelsammlung format

A pack's book: chapters of topics, structure and figures in YAML, prose in Markdown per language.
Lessons, hints and exams link topics; a card is a compact view of a topic.

```
book/
  book.yaml                 # the chapters in order
  symbols.yaml              # the symbols' units, for symbol tables
  basic-circuit.yaml        # a chapter: its topics and their blocks
  de/basic-circuit.md       # its prose, one file per language
  en/basic-circuit.md
  images/<file>.svg|png     # images the image blocks show
```

## `book.yaml`

```yaml
chapters: [quantities, basic-circuit, series-parallel]
```

Every chapter file is listed, each once. The book's title is the subject's.

## `symbols.yaml`

```yaml
U: { unit: V }
I: { unit: A }
R: { unit: Ω }
R_i: { unit: Ω }
```

The symbols a symbol table may name by themselves, with their units; their names are texts under
`book.symbols.<symbol>`. A symbol table may also write a row in full.

## A chapter's YAML

```yaml
# book/basic-circuit.yaml
topics:
  ohm:
    needs: [quantities]
    aliases: [ohms-law]
    blocks:
      law:     { formula: U = R \cdot I, card: true }
      symbols: { symbols: [U, R, I], card: true }
      ui-plot:
        card: true
        plot:
          x: { name: I, unit: A, range: 0..2 }
          y: { name: U, unit: V }
          params: { r: { range: 10..100, value: 47, unit: Ω, slider: true } }
          curves: [{ y: r * x, label: ui-curve }]
          points: [{ at: [1, r], label: operating-point }]
      solve:
        derivation:
          - { step: U = R \cdot I }
          - { step: "I = \\frac{U}{R}", reason: "| : R" }
      check: { quick: value, question: check.ohm, expect: 12 / 47, unit: A }
```

- **`topics`** in the order the chapter tells them; the Markdown follows the same order.
- **A topic id** is unique in the pack, kebab-case. It is linked as `ohm`, `ohm#solved-for` (a
  section), `electrical:ohm` from another pack, `app:units` in the app's book.
- **`needs`**: the topics it builds on, overriding those derived from the lessons that link it.
- **`aliases`**: ids it had before; lessons and saved links naming them still find it. The build
  fails on any link that leads nowhere.
- **`blocks`**: by id, unique in the topic; each is one block kind with its fields, and
  `card: true` puts it on the topic's card.
- Short texts in blocks (a curve's label, a quick check's question) are keys under
  `book.<chapter>.` in the locales.

## The Markdown

````markdown
<!-- book/de/basic-circuit.md -->
# Grundstromkreis

## Ohmsches Gesetz {#ohm}

Fließt durch einen **Widerstand**{term} ein Strom, fällt an ihm eine Spannung ab. Bei
{230 V} und {2 A} … siehe [[quantities]].

{{law}}
{{symbols}}

### Nach dem Strom umgestellt {#solved-for}

{{solve}}

```pitfall card
$R$ ist keine Eigenschaft der Spannung: er gehört zum Bauteil.
```
````

CommonMark without raw HTML, with these rules:

| Written | Means |
|---|---|
| `# Title` | the chapter's title, once, first |
| text before the first `##` | the chapter's introduction |
| `## Title {#id}` | a topic of the YAML; its text is the topic's title in this language |
| `### Title {#id}` | a section of the topic, linked as `topic#id` |
| `{{id}}` alone on a line | a block of the current topic's YAML, placed here |
| ```` ```kind ```` | a block written inline, in this language only: `note`, `pitfall`, `example`, `steps`, `table`, `formula`, `side-by-side`; `card` after the kind puts it on the card |
| `[[topic]]`, `[[topic\|text]]` | a link to a topic, its title or the text shown |
| `**word**{term}` | a term for the glossary, defined here; its entry is the sentence around it |
| `{230 V}`, `{0.5 mA}` | a value with its unit, formatted per language |
| `$…$` | LaTeX, inline |
| `[text](https://…)` | a link outside the app, `https` only |

- Paragraphs, lists, emphasis and block quotes as CommonMark. No raw HTML, no images (they are
  blocks), no footnotes, no headings below `###`.
- Every topic of the YAML has its `##` heading in every language, in the YAML's order; every
  block is placed once in every language. Either missing fails the build.
- An inline `table` is a pipe table (as GFM writes it), its cells Markdown with `$…$`.
- An inline `steps` is an ordered list; an inline `example` is Markdown, its steps a list.
- An inline `side-by-side` holds one `{{figure}}` line and the text that stands beside it.

## Blocks

| Block | Fields | Shows |
|---|---|---|
| `formula` | LaTeX | one formula on its own line |
| `derivation` | a list of `{ step, reason }`, LaTeX | aligned steps, each with a short reason |
| `symbols` | a list of symbols, or rows `{ symbol, name, unit }` (`name` a key) | the legend: symbol, name, unit |
| `table` | `head` (keys), `rows` (lists of LaTeX) | a table of values the languages share (E-series, typical values) |
| `plot` | `x`, `y`, `params`, `curves`, `series`, `points`, `lines` | curves computed by the engine, below |
| `bode` | `transfer` (LaTeX in `s`), `params`, `f` (a range) | a Bode plot, Quantus's `BodePlot` |
| `phasor` | `phasors: [{ label, magnitude, angle }]` (expressions, degrees), `params` | a phasor diagram, Quantus's `PhasorDiagram` |
| `geometry` | `objects` in Quantus's `GeometryPlot` format | points, lines, circles, angles, polygons (once Quantus exports them) |
| `circuit` | a topology or `elements`, `params`, `marks`, `frames`, `solved` | a circuit with its marks, below |
| `logic` | `kv-map`, `truth-table` or `gate-circuit`, each `{ inputs, ones, dont-cares }` or `{ inputs, expression }` | Quantus's `KvMap`, `LogicTable`, `LogicCircuit` |
| `diagram` | `boxes: [{ id, at: [column, row], text }]`, `arrows: [{ from, to, kind, label }]` | a block diagram on a grid; `kind` `signal` or `energy` |
| `image` | `file`, `alt` (a key), `source`, `licence` | an SVG (sanitised) or PNG of the pack; `alt`, `source` and `licence` required and shown |
| `quick` | `value` or `choice`; `question`, `expect`, `unit`, `tolerance`, `options: [{ id, right }]` (texts `<block>.option.<id>`) | "Kurz geprüft": checked like a station, never scored or saved |
| `note`, `pitfall`, `example`, `steps`, `side-by-side` | inline only | a note, a typical mistake, a worked example, steps, a text beside a figure |

Every block takes `card: true`.

**`plot`:**

| Field | |
|---|---|
| `x` | `{ name, unit, range }`: the axis's symbol, unit and range |
| `y` | `{ name, unit, range }`; `range` worked out from the curves if left out |
| `params` | named parameters: `{ range, value, unit, slider }`; `slider: true` lets the reader move it |
| `curves` | `{ y, label }`: `y` an expression in `x` and the params |
| `series` | `{ points: [[x, y], …], label }`: measured data |
| `points` | `{ at: [x, y], label }`, expressions |
| `lines` | `{ x }` or `{ y }` (an expression) and `label`: a vertical or horizontal line |

**`circuit`:** a topology (`loop`, `series`, `parallel`, … as in [lesson.md](lesson.md)) or
`elements` drawn in Quantus, with numbers or params for the parts' fields. `marks` draws
`arrows: [{ part, kind: current|voltage, forward }]` and `labels: [{ part, text }]`; `frames` as
a lesson's; `solved: true` shows the engine's values at the parts, following the sliders.

## Interactive, but fixed

- A **slider** moves a param; it drives curves, points and lines, and a circuit's part values,
  solved anew by the engine.
- A **quick check** is checked like a value or choice station, and never scored or saved.
- Nothing is drawn by seed: a topic's values are fixed.

## The app's book

The app's own book ("Bedienung", for T1 and T2) is written the same way in the app's folder; its
topics are linked as `app:<topic>`.

## Build checks

- every chapter listed and every topic placed, in every language, in order;
- every block placed once per language, every `{{id}}` a block of its topic;
- every link (`[[…]]`, `cards`, `card:`, `needs`, `aliases`) found, aliases resolved;
- LaTeX rendered by KaTeX at build time;
- images exist, are SVG or PNG, and carry `alt`, `source` and `licence`.
