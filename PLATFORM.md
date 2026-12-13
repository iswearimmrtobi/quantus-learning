# Platform: from one subject to a platform where lessons are easy to write

## Context

Quantus Learning should grow from one subject (Elektrotechnik) into a platform for several
maths-based subjects. Lessons should be easy to write for the owner with agents, for student
assistants, and for lecturers, either editing scenario data directly or describing a lesson to an
agent skill. Teachers paste seed links into course pages so a whole course works the same task.
The site must be self-hostable with Docker, and new lessons or subjects that need no new code must
not require rebuilding the image. Random practical scenarios and values stay the core idea.

Findings that shape this:
- **Generators:** 355–955 lines each, about 60% of it hand-written stations and en/de hint
  triples. Duplicated helpers: `both` ×10, `value` ×5, `Say` ×3, local A5 copies, `wireFor` and
  `models` ×2, the A7 wrapper and the generator record.
- **Generators are pure and synchronous.** They never call the engine (only the tests do). They
  import only pure `@quantus/circuit` and `@quantus/schematic` helpers. A worksheet is plain data,
  and all interaction and checking happens in the app. This is what lets content ship as separate
  packs.
- **Closed `Check` union** (`src/worksheet/model.ts:316`), with about 12 exhaustive switches:
  - `src/check.ts`: `checkStation`, `rightAnswer`, `solutionValue`
  - `StationInput.tsx`
  - `answers.ts`: `emptyAnswer`, `ready`
  - `state.ts`: `forLevel`
  - `clips.ts`
  - `draw.ts`: `renamedStation`
- **Circuit always assumed:** `Worksheet.circuit` is required. From level 3 on, `layOut`
  (`state.ts:118`) always injects the A27 drawing.
- **Links and seeds:** links carry no subject. Nothing detects a task that changed under a seed.
  `App.tsx:86-88` draws an extra `pick(given)` that the tests don't.
- **Engine:** quantus-core already has `check_equation`, simplification, `solve_for` and logic.
  Exposing one is a match arm in `engine/src/lib.rs`.
- **Hosting:** hash routing, bundled fonts, no external requests.

## Decisions

| Topic | Decision |
|---|---|
| App vs content | **App** (Docker image): core, every station kind (incl. circuit), figures, engine, shared Einführung T1/T2. **Content packs**: a subject's generators, scenarios, cards, exams, milestones, world style and its own Einführung lessons. A new station kind or engine feature means a new app version. New lessons and subjects mean a pack build only |
| Pack format | One self-contained ES module (`pack.js`, with the SDK bundled in) plus `manifest.json` (subject id, title, pack version, data-format version). The app refuses incompatible data-format versions with a clear message |
| Pack loading | `config.json` next to the app lists pack URLs. The container's `PACK_URLS` env replaces it at start. In a conflict over the same subject id, the later URL wins (debug mode notes the override) |
| Official packs | Live in `content/<subject>/` in this repo. Served by GitHub Pages at `/packs/<subject>/` and also built into the image as its default config, so the image works without internet |
| Pack server | A compose stack: an app container and a `packs` container. `packs` builds the mounted pack sources at start and on `docker compose exec packs rebuild`, then serves them. The app's nginx proxies `/packs/` to it (same origin). It typechecks and bundles; full tests run in CI |
| Trust | Packs are code. Only trusted packs are installed (documented). No sandbox |
| Lesson format | TypeScript generators. Scenario data lives in typed `scenarios.ts` files that lecturers can edit (approved example below) |
| Links | `#/<subject>/lesson/<id>?seed=…&given=…&level=…` and `#/<subject>/exam/<id>?…`. Old links are dropped and open the start page |
| Versions | One version per lesson: a change reaches everyone at once. Links carry no version |
| Changed tasks | Progress stores each sheet's fingerprint. A mismatch drops that sheet's answers, with a notice that the task was updated. Done status stays |
| Change guard | Fingerprints are committed per pack. A changed task fails the test until it is accepted with `npm run fingerprints` |
| Fingerprint content | Scenario id, values, circuit, frames, station ids, kinds and checks. Texts, hints, solutions and cards are free to change |
| Codes | Station kinds A… stay one global catalogue. Families get a subject letter: B… electrical, M… maths, D… the digital pack `digital-intro` (Einführung in die Digitaltechnik; later digital courses take letters of their own) |
| Languages | A lesson declares one or both languages. A missing text falls back to the other language, per text. App UI strings stay en+de |
| Levels | The same 4 levels everywhere, with names and meanings given by the subject. Station kinds declare their first level. Aids are electrical-only |
| Einführung | T1 Erste Schritte and T2 Formeln eintippen live in the app, rewritten with neutral everyday examples, and come first in every subject. T3–T5 go in the electrical pack |
| Maths pilot | A pack flagged `debugOnly` (shown only with the test tools on). M1 Lineare Gleichungen and M2 Formeln umstellen. No figure. World `plot`, one milestone. Levels: 1 guided, 2 compute, 3 set up the equation yourself, 4 exam mode |
| Contributing | PRs into `dev`, gated by CI, fingerprints and review. `CONTRIBUTING.md` |
| Licenses | App, engine, SDK and tools stay MIT. `content/**` is CC BY 4.0 |
| Hosting | GitHub Pages stays (app plus official packs). `base: './'` lets one build work at any path. Build-time and container-start texts: host name, privacy contact, imprint. Release assets are the app zip and the pack zips. GHCR images `quantus-learning` and `quantus-learning-packs`, built from `master` merges. `compose.yaml` and `docs/hosting.md` |
| Teachers | A link builder page with a QR code, listing every loaded subject |
| Branch & releases | All work on a new branch `platform` (from `dev`); fixes that land on `dev` meanwhile are merged into `platform` regularly. One commit per thing done. At the end: PR `platform` → `dev`, then the usual PR `dev` → `master` (built, tested, published) |

The approved scenario format, which lecturers can edit:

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

Target layout:

```
src/                  app: core UI, state, progress, route, settings, game, world, check dispatch
src/kinds/            station kinds (core/, circuit/), each a registry entry
src/figures/          figure kinds (circuit)
src/einfuehrung/      shared T1, T2
src/packs/            loader (config.json, manifest, compatibility, dev-mode source import)
sdk/                  the authoring SDK: model types, defineGenerator, builders, text helpers,
                      Random, values, circuit layout; bundled into each pack
content/electrical/   pack: subject.ts, one folder per family, einfuehrung/ (T3–T5), exams/, cards
content/maths/        pack: subject.ts, linear-equations/, rearranging/
content/digital-intro/ pack (planned, PLAN.md M11): Einführung in die Digitaltechnik, D1–D36
packs-server/         Dockerfile, build and serve scripts for the packs container
```

## Step 0: Branch and plan

- [x] `git switch -c platform dev`; commit `PLATFORM.md` (this plan) with one-line pointers in
  `PLAN.md` and `CLAUDE.md` (Planning docs, and that platform work happens on `platform`).
- [x] CI (`pages.yml`) also runs its checks on pushes/PRs of `platform` (no deploy).

## Step 1: Reproducible tasks and subject links

- [x] **One entry point.** `makeSheet(generator, seed, given?)` is used by `App.tsx`, `ExamView`,
  the exams and every test. The extra `pick(given)` goes; the variant is drawn inside one stream.
- [x] **Fingerprints.**
  - `fingerprint(worksheet)` in `src/worksheet/fingerprint.ts`: a stable hash of the task's
    identity.
  - `src/test/fingerprints.test.ts` with a committed `fingerprints.json`, covering every lesson ×
    given × 8 seeds and every exam × 8 seeds.
  - `npm run fingerprints` accepts changes.
- [x] **Progress keeps the fingerprint.** `src/progress.ts` stores each sheet's and exam part's
  fingerprint. On a mismatch the sheet is reset with a notice. Bump `PROGRESS_VERSION`.
- [x] **Subject links.** `src/route.ts` uses `#/<subject>/lesson|exam/<id>`. `App.tsx` and
  `LessonList.tsx` look lessons and exams up through the subjects. `ShareLink`, `teacherLink` and
  the internal links are updated. Ids must be unique within a subject (tested).

## Step 2: Station-kind registry, optional figure, levels per subject

- [x] **Registry.** `src/kinds/registry.ts`: `StationKindDef<C, A>` with `type`, `code` (A…),
  `fromLevel?`, `empty`, `ready`, `check`, `rightAnswer`, `solutionValue`, `clips`,
  `forLevel?`, `rename?`, `onFigure?`, `optional?` and `keepsDraft?`. Every switch listed under
  Context becomes a lookup. The inputs are a map of their own (`src/kinds/inputs.tsx`), so the
  logic loads in tests without MathLive. `Check` becomes a map (`interface CheckTypes`) in
  `sdk/checks.ts`.
- [x] **Core kinds** in `src/kinds/core/`:
  - `value` (`{expected}`), `choice`, `order`, `component`, `sketch`
  - `assign`, `given`, `asked`, `own`
  - `equation` (expected/definitions/values), with a new `solvedFor: symbol` (right only if one
    side is that symbol alone)
- [x] **Circuit kinds** in `src/kinds/circuit/`:
  - the circuit forms of `value` (part, between, source, changes), through a value-source
    extension point
  - `equation` rules
  - `model`, `draw`, `tendency`, `arrows`, `junctions`, `loops`, `signs`, `table`, `balance`,
    `reduce`, `fault`, `build`
- [x] **Optional figure.** `Worksheet.figure?: { kind: 'circuit', circuit, frames, frameCards,
  caption, open, drawNote, drawStart }`, implemented in `src/figures/circuit/` (with
  `useFigureMarks` and the circuit context). `WorksheetView` shows the figure column, `FigureTools`
  and "Ausprobieren" only when a figure is present. The A27 injection happens only for circuit
  figures.
- [x] **Levels and aids per subject.** `Subject.levels` holds names and meanings per level, and
  `Subject.aids?`. The settings panel shows the current subject's.
- [x] **Exams.** `askedOnly` no longer throws. `Carry.field` becomes a generic value key. The
  drawing hand-over runs only for circuit figures.
- [x] **Test:** a worksheet without a figure works on levels 1–4.

## Step 3: SDK and content packs

- [x] **`sdk/`.** Move the model types, Random, values, circuit layout, cards types and text
  helpers here. Define `defineSubject`, `defineGenerator` and `defineExam`, and the data-format
  version constant.
- [x] **Move electrical content.** It goes to `content/electrical/` (`subject.ts`, one folder per
  family, `einfuehrung/` T3–T5, `exams/`, `cards.ts`). The app imports nothing from `content/`
  except through the loader.
- [x] **Pack build.** `npm run packs` bundles each `content/<subject>/` with esbuild into
  `dist/packs/<subject>/pack.js` plus `manifest.json`. `npm run build` includes it.
- [x] **Loader** (`src/packs/`):
  - reads `config.json` and fetches the manifests
  - checks the data-format version
  - dynamically imports `pack.js`
  - applies "later wins"
  - shows a start-page error card for a pack that failed to load

  In `npm run dev` the loader imports `content/*` sources directly (no build, hot reload). Vitest
  imports the sources directly too.
- [x] **Progress by subject.** Progress keys (sheets, lessons, families done) are qualified by
  the subject, so two packs may use the same lesson id.
- [x] **`debugOnly`** subjects are shown only with the test tools on.
- [x] **Licenses.** Add `LICENSES/CC-BY-4.0.txt` and `content/LICENSE.md`. The README states MIT
  outside `content/` and CC BY 4.0 inside.
- [x] **Fingerprints** are unchanged.

## Step 4: Lessons in one language

- [x] `Localized` may lack a language. Lessons declare `languages`, and `text()` falls back per
  text.
- [x] Tests check every lesson text against the lesson's declared languages. App UI strings still
  need both.

## Step 5: A shorter authoring surface

- [x] **Text helpers** in `sdk/text.ts`: `both`, `value`, `Say`, `capital`. The local copies are
  deleted.
- [x] **Builders** in `sdk/`:
  - `hints(prompt, hint, approach)`
  - `valueStation` (A10, with the solution defaulting to the approach)
  - `tendencyStation`, `milliamperes`
  - one `givenStation`
  - `wireFor`, `modelChoice`
- [x] **`defineGenerator({ id, family, title, summary, languages, given, scenarios, make })`**
  fills the worksheet's id, family and title.
- [x] **Scenarios into data files.**
  - Every family's `scenarios.ts` uses `scenarios()` with readable names, unit comments and the
    `{ nominative, accusative, at }` name forms.
  - The logic inside scenarios (series, divider, wheatstone, thevenin, energy) moves into the
    generator, keyed by scenario id.
  - The exams keep their `'motorhome'` entries.
- [x] **`familyTests(generator, extra?)`**: one call runs the seed sweep, engine solve, given
  values stated, levels, phone, languages and fingerprints.
- [x] **Fingerprints** are unchanged.

## Step 6: Shared Einführung

- [x] T1 and T2 move to `src/einfuehrung/` with neutral everyday examples (a price per kilo, a
  speed). Every subject lists them first.
- [x] Re-record their clips with `npm run clips`. The T3–T5 clips are unchanged.

## Step 7: Maths pilot pack (debugOnly)

- [x] **`content/maths/subject.ts`:**
  - title Mathematik
  - world `plot`
  - milestone "Gleichungen" (M1 + M2)
  - the level texts from Decisions, no aids
- [x] **M1 Lineare Gleichungen.** Scenarios: phone tariffs, mixing, travel times, material cost.
  - Stations: assign/given → set up (`equation`) → solve (`value`) → check by substituting
    (`choice`).
  - From level 3 the setup is the learner's own. Below it the equation is chosen from three
    (`Station.levels`).
  - Each scenario is of a kind (`tariff`, `offers`, `mixing`, `meeting`), its text with `{key}`
    where the values stand; the unknown is always $x$.
- [x] **M2 Formeln umstellen.** Scenarios: speed, density, Ohm, power.
  - Stations: rearrange (`equation` + `solvedFor`) → insert values (`value`).
- [x] **Engine commands** are exposed only if needed (e.g. `solve_for`). Anything quantus-core
  lacks goes to the Quantus repo first. None were needed: `check_equation` takes an equation in
  $x$ with the task's numbers, and any rearranged form. Quantus has no currency, so euros are
  stripped in the app as the value check already did (Gegeben too, prices per unit included).
- [x] **Tests:** both lessons pass `familyTests`. Fix the app or SDK where the pilot didn't fit:
  - `Station.levels`: a station asked only on some levels.
  - Gegeben takes amounts of money and prices per unit (`currency`).
  - A value answer reads ² and ³ as powers (`240 cm³`, as the solve tools wrote it).
  - `familyTests` checks that a sheet without a figure can be done on every level with the solve
    tools' answers.

## Step 8: Teacher link builder

- [x] `#/teacher`, linked from the start page footer. The teacher picks a loaded subject → lesson or
  exam → Gegeben → level → seed (new or own). The page shows a live preview, "copy link" and a QR
  code, built on `teacherLink`.
- [x] Add the QR dependency and run `npm run licenses`.
  - `uqr` (MIT, no dependencies), drawn as SVG by the page.
  - A link names the Gegeben variant only when one is chosen: `sheetOf` draws the variant first
    only when none is named, so naming the drawn one gave another sheet. The worksheet's own
    teacher link had this bug too.

## Step 9: Authoring tools, docs, agent skills

- [x] **Scaffold.** `npm run new-lesson <subject> <id>` creates `generator.ts`, `scenarios.ts` and
  `generator.test.ts`, and registers the lesson. `npm run new-subject <id>` creates a pack
  skeleton.
- [x] **Seed gallery** (debug): `#/dev/<subject>/lesson/<id>` shows a grid of seeds × Gegeben ×
  levels, with the solve tools.
- [x] **`docs/authoring.md`** covers:
  - packs
  - how a lesson is made
  - the station-kind catalogue (generated from the registry)
  - scenarios for lecturers
  - fingerprints
  - one-language lessons
  - the review checklist
- [x] **`CONTRIBUTING.md`:** PRs into `dev`, the CI gates, and CC BY 4.0 for `content/`.
- [x] **Skills** in `.claude/skills/`:
  - `create-lesson`: from a description or an old exam PDF to generator, scenarios and tests
  - `create-subject`, `create-exam`
  - `add-scenarios`: for lecturers, from plain words to entries, with tests run
  - `review-lesson`: tests, languages, didactics (missing fundamentals, one topic per lesson)
- [x] **Update** `CLAUDE.md` (layout, commands, packs, fingerprints) and
  `design/exercise-types.md` (family letters, `solvedFor`).
- [x] Notes from building it:
  - The SDK has `askedStation` (A28) beside `givenStation`: every family must ask Gegeben and
    Gesucht, and the template does.
  - The registry's kinds name their `group` (core or circuit) for the catalogue. The catalogue
    comes from the registry and `CheckTypes`' comments; `npm run catalogue` regenerates it, and a
    test fails while it is out of date.
  - The template's lesson draws two values and asks for their product, without a figure. Scaffolded
    into maths and into a new subject, both typecheck, build as packs and pass every test.
  - The gallery shows ✋ for stations the tools cannot answer alone (drawn on the figure, A27, no
    single right answer), not ✗.

## Step 10: Self-hosting

- [x] **Relative base.** `vite.config.ts` uses `base: './'`. Icons, clips, wasm, fonts and packs
  load relative to the page.
- [x] **Configurable texts.** Host name, privacy contact and imprint URL come from `config.json`,
  next to `packs`. `Privacy.tsx` uses them. A copy that names no host says so, and the container
  warns; the official site's texts (owner, GitHub Pages) are added by the Pages deploy only
  (`scripts/site-config.mjs`), never built into the image, the zips or a local build. No imprint.
- [x] **App image** (`Dockerfile`): nginx with the wasm/webm/woff2 MIME types and the official packs
  built in. An entry script writes `config.json` from `PACK_URLS`, `HOST_NAME`,
  `PRIVACY_CONTACT` and `IMPRINT_URL`, and proxies `/packs/` to `PACKS_UPSTREAM` when set.
- [x] **Packs image** (`packs-server/Dockerfile`): Node, the SDK and esbuild. A mounted
  `/content/<subject>/` (sources) is built at start into `/srv/packs/<subject>/` and served.
  `rebuild` is a script inside the container.
- [x] **`compose.yaml`:** app + packs, with `./content` mounted and
  `PACK_URLS=/packs/electrical/,/packs/<local>/`.
- [x] **CI on `master`:**
  - deploy Pages (app plus `/packs/`)
  - a release with the app zip and the pack zips
  - push both images to GHCR (`latest` + date tag)
- [x] **`docs/hosting.md`:** Pages, the static zip, a single container, the compose stack with
  local packs, the rebuild command, config variables and the trust note.

## Step 11: Release

- [ ] PR `platform` → `dev`, then PR `dev` → `master`. CI must be green: engine tests, typecheck, `npm test`,
  fingerprints, build, the pack build, and both Docker builds.

## Verification

- **After every commit:** `npm run typecheck`, `npm test` and `cargo test --manifest-path
  engine/Cargo.toml`.
- **Step 1:**
  - Changing one scenario's range fails the fingerprint test; editing a hint passes.
  - A changed saved sheet opens reset, with the notice.
  - `#/electrical/lesson/ohm?seed=x` matches `makeSheet` in the tests.
- **Steps 2, 3, 5, 6:** `fingerprints.json` has no diff. In `npm run dev`, spot-check all four
  levels, a phone width, an exam with carried values and the Gemischte Übung.
- **Step 3:** `npm run build`, serve `dist/`, and electrical loads from `/packs/electrical/`. A
  pack with a wrong data-format version shows the error card. Two packs with the same id resolve
  to the later one.
- **Step 7:** maths appears only in debug mode, and M1 and M2 can be completed on every level with
  the solve tools.
- **Step 8:** a copied link opens the same task in a fresh browser, and the QR code scans.
- **Step 9:** on a throwaway branch, `create-lesson` makes a passing lesson without manual fixes.
  The scaffolds build and test green.
- **Step 10:**
  - `docker compose up`, add a lesson to a mounted pack, run
    `docker compose exec packs rebuild`, reload: the lesson is there and no image was rebuilt.
    A container restart does the same.
  - `dist/` works served under `/` and under `/a/b/`.
  - The app image works with no network access, using the built-in packs.
