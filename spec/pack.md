# The pack and its locales

## `pack.yaml`

```yaml
id: electrical
format: 2
version: 1.0.0
licence: CC-BY-4.0
languages: [de, en]
fallback: de
world: schematic
aids: [junctions, current-arrows, voltage-arrows, loops, working]
einfuehrung: [intro-marking, intro-working, intro-drawing]
lessons: [circuit, ohm, energy, series, line, parallel, fuses, divider, wheatstone, real-source, mixed, kirchhoff, star-delta, thevenin]
exams: [motorhome]
builds-on:
  B1: [B0]
  B2: [B1]
milestones:
  - { id: basics, sign: Ω, families: [B0, B1, B2, B4, B3, B5] }
```

| Key | Required | |
|---|---|---|
| `id` | yes | the subject's id: its route `#/<id>`, the prefix of its topics in other packs (`electrical:ohm`) |
| `format` | yes | the pack format, `2`; an app that doesn't know it refuses the pack, saying so |
| `version` | yes | the pack's version, `MAJOR.MINOR.PATCH`, raised with every release of its lessons |
| `licence` | yes | an SPDX id (`CC-BY-4.0`, `CC-BY-SA-4.0`, `MIT` …) |
| `languages` | yes | the languages of its texts |
| `fallback` | yes | one of them: shown where another lacks a text; every key must exist in it |
| `world` | yes | the style of its world map: `islands`, `trail`, `circuit`, `plot`, `schematic` |
| `aids` | – | the aids its figure draws by itself, which the learner may switch off: `junctions`, `current-arrows`, `voltage-arrows`, `loops`, `working` |
| `einfuehrung` | – | its Einführung, in order, by id (`einfuehrung/<id>.yaml`) |
| `lessons` | yes | its lessons in the order they are learnt: the menu's order and "Weiter"'s |
| `exams` | – | its exams, in order |
| `builds-on` | – | the families each family builds on, only the nearest; one not named builds on none |
| `milestones` | – | its badges: `id`, `sign` (one character), `families` |
| `debug-only` | – | `true`: shown only with the test tools on |

- Every file in `einfuehrung/`, `lessons/` and `exams/` is listed, and every id listed has its
  file; the build fails otherwise.
- The subject's title, its intro, the names and meanings of its four levels and its milestones'
  texts are in the locales under `pack` (below).
- Tables are in `tables/<id>.yaml` ([lesson.md](lesson.md) § Tables).

## The locale files

`locales/<language>.yaml`, one per language of `languages`: every text of the pack, nested by
namespace.

```yaml
# locales/de.yaml
pack:
  title: Elektrotechnik 1
  intro: Vom Ohmschen Gesetz bis zur Ersatzquelle, an echten Schaltungen.
  levels:
    1: { name: 1 Geführt, meaning: Der Editor zeichnet Pfeile, Knoten und Maschen; du ordnest zu, was der Text angibt. }
    2: { name: 2 Selbst rechnen, meaning: … }
    3: { name: 3 Selbst zeichnen, meaning: … }
    4: { name: 4 Prüfung, meaning: Wie 3, ohne Hinweise, ohne Sperren und ohne Lösung. }
  milestones:
    basics: { title: Grundlagen, how: Schließe Stromkreis, Ohmsches Gesetz … ab. }
common:
  part:
    given: Gegeben und gesucht
ohm:
  title: Ohmsches Gesetz
  summary: Spannung, Strom und Widerstand einer Last, mit U = R·I.
  variants: { ui: Spannung und Strom, ur: Spannung und Widerstand, ir: Strom und Widerstand }
  …
table:
  materials:
    copper: { nom: Kupfer, gender: n }
book:
  basic-circuit:
    operating-point: Arbeitspunkt
```

| Namespace | |
|---|---|
| `pack` | the subject's title, intro, levels, milestones |
| `common` | texts the pack's lessons share (`common.part.given`) |
| `<lesson>`, `<exam>` | a lesson's or exam's texts, the Einführung's too |
| `table.<id>` | the texts of a table's rows |
| `book.<chapter>` | the short texts of a chapter's YAML blocks ([book.md](book.md)) |

`pack`, `common`, `table`, `book` and `app` are not lesson ids. A text is a string, a map of
grammar forms ([texts.md](texts.md)), or a list of strings where a key asks for one (`learn`).
Long texts are YAML block strings (`|`), paragraphs split by blank lines.

The app has its own locale files the same way, under `app`: the shared intro line, the figure's
caption, the default titles, questions and hints of Given, Asked and Own, and its own Einführung.

## The fallback

- A text missing in a language is shown in the `fallback` language. The build lists every
  missing key per language as a warning.
- A key missing in the fallback language is an error: the pack isn't built.
- A lesson with its own `languages` is checked only in those; the first of them is its fallback
  where the pack's is not among them. The app shows it in its fallback where the learner's
  language is not one of them.
- Extra keys, used by nothing, are warnings.

## The built pack: `pack.json`

The pack build (`src/format/`, run by `npm run packs` and the packs server) reads a pack folder,
checks it, and writes one `pack.json` next to its `manifest.json`. It holds no code: the files of
the pack as data, as the YAML reads.

```json
{
  "format": 2,
  "pack": { "id": "electrical", "format": 2, "version": "2.0.0", … },
  "uses": { "kinds": ["given", "asked", "value", …], "blocks": ["formula", "plot", "pitfall", …] },
  "locales": { "de": { … }, "en": { … } },
  "tables": { "materials": { … } },
  "einfuehrung": { "intro-marking": { … } },
  "lessons": { "ohm": { … } },
  "exams": { "motorhome": { … } },
  "book": {
    "chapters": ["basic-circuit"],
    "symbols": { "U": { "unit": "V" }, … },
    "chapter": { "basic-circuit": { "topics": { … }, "markdown": { "de": "# Grundstromkreis …", "en": "…" } } },
    "images": { "images/lamp.svg": "data:image/svg+xml;base64,…" }
  }
}
```

- `uses` names the station kinds (and station blocks) of its lessons and the block kinds of its
  book, the inline ones included: an app that lacks one refuses the pack, naming it.
- Each part is valid against its schema of [schema/](schema/), which the app checks again.
- Ranges, keys and Markdown stay as written; the app reads them with the same code.

The build fails, and writes nothing, on an error; it lists warnings and builds:

| Error | Warning |
|---|---|
| YAML beyond the restricted form; a file against its schema; an unknown kind or block; `format` other than 2 | a text missing in a language but the fallback (listed per language) |
| a file not listed in `pack.yaml`, or listed without its file; an id other than its file's name | a text used by nothing |
| a range that is none (bounds out of order, a step that does not divide the span) | a lesson that links no topic |
| a family twice, or `builds-on` and `milestones` naming none of the pack | a link into a pack not built with this one (not checked) |
| `after`, a spotlight or an exam part naming a station, variant, value or part that isn't there | a locale file of no language of the pack; a file of no kind of the format |
| a key missing in the fallback language; `{name}` in a key that is no word value; a placeholder naming nothing; a grammar form missing in the fallback | an image no block shows |
| the book's Markdown (raw HTML, images, footnotes, headings, topics out of order, a block not placed once) | |
| LaTeX that KaTeX does not render | |
| a link, topic id, alias or section that leads nowhere, or an id given twice | |
| an image missing, or not the SVG or PNG it says | |

The generic test over every lesson (M21.6) adds its seeds that don't solve.
