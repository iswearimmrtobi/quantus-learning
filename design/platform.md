# Platform

How Quantus Learning holds several subjects: the app, the content packs that bring the lessons,
and what keeps a task the same for everyone who opens its link. How to write a pack is in
[docs/authoring.md](../docs/authoring.md), how to host the site in [docs/hosting.md](../docs/hosting.md).
The next pack format (lessons as data, the Formelsammlung as a book, the desktop lesson editor) is
designed in [platform-v2.md](platform-v2.md).

## Why

Quantus Learning began with one subject, Elektrotechnik, and grows into a platform for several
maths-based subjects. Lessons must be easy to write: by the owner with agents, by student
assistants, and by lecturers, either editing scenario data or describing a lesson to an agent
skill. Teachers paste seed links into course pages, so a whole course works the same task. The
site can be hosted by anyone with Docker, and a new lesson or subject that needs no new code needs
no new image. Random practical scenarios and values stay the core idea.

## App and content

| | Holds | A change means |
|---|---|---|
| **App** (`src/`, the image) | core UI, progress, routes, settings, world map; every station kind; the figures (circuit, logic); the engine; the shared Einführung T1 and T2; the teachers' pages | a new app version |
| **Content pack** (`content/<subject>/`) | a subject's generators, scenarios, info cards, exams, milestones, world style, levels and its own Einführung lessons | a pack build only |

What makes the split possible: **generators are pure and synchronous.** They draw scenario, values
and circuit from a seeded `Random`, never call the engine (only their tests do), and import only
the SDK and pure `@quantus/…` helpers. A worksheet is plain data; all interaction and checking
happens in the app.

## Packs

- **Format.** One self-contained ES module, `pack.js`, with the SDK bundled in, beside a
  `manifest.json` (subject id, title, pack version, data-format version, `debugOnly`) and the world
  map drawn ahead, `world.json`. `npm run packs` builds every `content/<subject>/` into
  `dist/packs/<subject>/`.
- **Data format.** `DATA_FORMAT` in `sdk/index.ts`. The app refuses a pack of another format with
  an error card on the start page; it does not guess.
- **Loading** (`src/packs/`). `config.json` next to the page lists the pack URLs in order. Of two
  packs with the same subject id the later wins (debug mode notes it). In `npm run dev` and in the
  tests the loader imports `content/*` sources directly.
- **Official packs** live in this repo: `electrical`, and behind the test tools (`debugOnly`)
  `maths` and `digital-intro`. GitHub Pages serves them at `/packs/<subject>/`; the image has them
  built in, so it works without internet.
- **Progress** is kept per subject, so two packs may use the same lesson id.
- **Trust.** Packs are code and run unsandboxed: install only packs you trust.

## Station kinds and figures

Station kinds A… are one global catalogue, kept by the app. Each is an entry of the registry
(`src/kinds/registry.ts`, `StationKindDef`): its code, group (core, circuit, logic), first level,
and how it is empty, ready, checked, solved, renamed and changed by the level. Their inputs are a
map of their own (`src/kinds/inputs.tsx`), so the logic loads in tests without MathLive. The checks
a station can carry are `CheckTypes` in `sdk/checks.ts`, one per kind; adding a kind adds an entry
on both sides, and `npm run catalogue` writes the table in docs/authoring.md from them.

The figure is optional: `Worksheet.figure` is a circuit (`src/figures/circuit/`) or a gate circuit,
truth table or KV map (`src/figures/logic/`), or nothing, as in maths. The figure column, its tools,
"Ausprobieren" and the A27 drawing from level 3 on exist only with a circuit figure.

## Subjects

A subject (`defineSubject`, `sdk/subject.ts`) names its lessons, exams, Einführung, milestones,
what builds on what, its world style and its four levels.

- **Levels.** Four everywhere (guided, compute, draw or set up yourself, exam), with names and
  meanings the subject gives. A station kind says from which level it is asked. Aids (junctions,
  arrows, loops, working) exist only where the subject has them: electrical.
- **Languages.** A lesson declares one or both of de and en; a missing text falls back to the other
  language, text by text. The app's own texts are always in both.
- **Family codes** carry the subject's letter: B electrical, M maths, D digital-intro. Later
  digital courses take letters of their own.
- **Einführung.** T1 "Erste Schritte" and T2 "Formeln eintippen" live in the app with neutral
  everyday examples and come first in every subject; a subject adds its own (electrical T3–T5,
  digital DT1–DT4).
- **Chapters.** Milestones are the subject page's chapters and the world map's pages.

## The same task for everyone

- **One entry point.** `makeSheet(generator, seed, given?)` makes a sheet for the app, the exams
  and every test alike; the Gegeben variant is drawn inside the same stream.
- **Links** carry the subject: `#/<subject>/lesson/<id>?seed=…&given=…&level=…`, and the same for
  `exam`. They carry no version: a lesson has one version, and a change reaches everyone at once.
- **Fingerprints.** A stable hash of a task's identity: scenario, values, circuit, frames, station
  ids, kinds and checks. Texts, hints, solutions and cards are free to change. Each pack commits a
  `fingerprints.json` for every lesson, variant and exam over 8 seeds; a changed task fails the
  tests until accepted with `npm run fingerprints`.
- **Saved progress** keeps each sheet's fingerprint. When the task under a seed has changed, the
  sheet opens reset with a notice; the lesson stays done.

## Writing lessons

The authoring surface is small on purpose, so that lecturers and agents can write lessons that pass
without manual fixes.

- **SDK** (`sdk/`, bundled into each pack): the model, `defineGenerator`, `defineSubject`,
  `defineExam`; station builders (`givenStation`, `askedStation`, `valueStation`,
  `tendencyStation`, `logicStation` …); text helpers (`both`, `value`, `Say`); seeded `Random`;
  E-series and battery values; series/parallel networks laid out on the grid; logic functions.
- **Scenarios** are typed data a lecturer can edit, the logic staying in the generator:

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

- **Tests.** `familyTests(generator)` (`src/test/family-tests.ts`) runs a lesson's seeds through
  the engine: every sheet solves, the given values are stated, every level and the phone work,
  the languages are complete, the fingerprints hold.
- **Tools.** `npm run new-lesson` and `npm run new-subject` scaffold; the seed gallery
  `#/dev/<subject>/lesson/<id>` shows seeds × variants × levels; the skills in `.claude/skills/`
  write lessons, subjects, exams and scenarios and review them.

## Hosting

- One build works at any path (`base: './'`); everything loads relative to the page.
- Who runs the site (host, privacy contact, imprint) comes from `config.json`. A build names no
  one; only the Pages deploy adds the official texts (`scripts/site-config.mjs`).
- The **app image** (nginx, packs built in) writes `config.json` from its environment at start
  and may proxy `/packs/` to the **packs image**, which builds mounted `content/` sources at start
  and on `docker compose exec packs rebuild`, keeping a pack's last good build when one fails. A
  new lesson needs no new image.
- A merge into `master` deploys Pages, makes a release with the app zip and the pack zips, and
  pushes both images to GHCR.

## Licenses and contributing

App, engine, SDK and tools are MIT; `content/**` (the Einführung and its clips too) is CC BY 4.0.
Contributions are PRs into `dev`, gated by CI, the fingerprints and review (`CONTRIBUTING.md`).

## Where things are

```
src/                    app: core UI, state, progress, routes, settings, world map, check dispatch
src/kinds/              station kinds (core/, circuit/, logic/), each a registry entry; inputs.tsx
src/figures/            figure kinds (circuit/, logic/)
src/einfuehrung/        the shared T1, T2
src/packs/              loader: config.json, manifests, data format, dev-mode source import
src/teacher/            link builder, answer key, class sets, result codes
sdk/                    the authoring SDK, bundled into each pack
content/electrical/     pack: subject.ts, a folder per family, einfuehrung/ (T3–T5), exams/, cards
content/maths/          pack (debugOnly): M1, M2
content/digital-intro/  pack (debugOnly): Einführung in die Digitaltechnik, D1–D36, exams
packs-server/           the packs image: build, rebuild and serve
docker/, Dockerfile     the app image
```
