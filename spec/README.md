# The pack format, version 2

The spec of the pack format in [design/platform-v2.md](../design/platform-v2.md): what the pack
build (M21.4), the interpreter in the app (M21.5) and the lesson editor read and write. The
design says why; this says exactly what.

| File | What it specifies |
|---|---|
| [lesson.md](lesson.md) | a lesson: conventions, expressions, variants, scenarios, values, circuit, figure, parts, stations, `further` |
| [texts.md](texts.md) | text keys, placeholders, values in texts, grammar forms, lists |
| [einfuehrung.md](einfuehrung.md) | an Einführung: fixed values, spotlights, clips |
| [exam.md](exam.md) | an exam: parts drawn from lessons, `with`, `carry`, `continues` |
| [pack.md](pack.md) | `pack.yaml`, the locale files and their fallback |
| [book.md](book.md) | the Formelsammlung: `book.yaml`, chapters, Markdown, blocks |
| [schema/](schema/) | the JSON Schemas of every file, with [examples/](examples/) they validate |

A pack in this format:

```
<pack>/
  pack.yaml               # pack.md
  locales/<language>.yaml # pack.md, texts.md
  tables/<id>.yaml        # lesson.md § Tables
  book/book.yaml          # book.md
  book/<chapter>.yaml
  book/<language>/<chapter>.md
  einfuehrung/<id>.yaml   # einfuehrung.md
  lessons/<id>.yaml       # lesson.md
  exams/<id>.yaml         # exam.md
```

`npx vitest run spec` checks that every schema compiles, that every example is valid YAML as
restricted and valid against its schema, that each chapter's Markdown places all its topics and
blocks, and that the schemas refuse what they must. The examples are excerpts of packs: each file
is valid alone, but the cross-file checks of the build (M21.4) would miss the lessons the
Wohnmobil names.
