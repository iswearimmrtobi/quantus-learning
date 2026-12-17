# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Quantus Learning: electronics lessons in the browser on the Quantus engine and its circuit editor.
Served from GitHub Pages at https://learn.tobifrosch.dev; everything runs client-side.

## Commands

```sh
git submodule update --init
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.106 --locked   # must match the pin in engine/Cargo.toml
npm install

npm run dev          # builds the engine to WASM (npm run engine), then the Vite dev server
npm run build        # engine + site + packs into dist/
npm run packs        # only the content packs -> dist/packs/<subject>/ (pack.js, manifest.json, world.json; pack.json for a pack.yaml) and dist/config.json
npm run engine       # only the WASM engine -> src/engine/pkg/ (gitignored, needed before typecheck)
npm run typecheck
npm run licenses     # THIRD-PARTY-LICENSES.md (cargo-about); after changing dependencies or the submodule
npm run clips        # re-records public/clips/ from the Einführung (Playwright Chromium, ffmpeg with VP9)
npm test             # Vitest (jsdom); needs the engine built, the tests call it
npm run fingerprints # accepts changed tasks: rewrites content/<subject>/fingerprints.json (and src/einfuehrung/'s)
npm run new-lesson <subject> <id>   # scaffolds a lesson in its pack's format: lessons/<id>.yaml and its texts, or generator, scenarios, test in subject.ts
npm run new-subject <id>            # scaffolds a pack of the format 2: content/<id>/pack.yaml and locales, debug-only (--format 1: subject.ts)
npm run catalogue    # regenerates the station-kind table in docs/authoring.md from the registry
cargo test --manifest-path engine/Cargo.toml
cargo test --manifest-path engine/Cargo.toml solves_a_one_loop_network   # a single test
```

CI (`.github/workflows/pages.yml`) runs the engine tests, `npm run engine`, typecheck, `npm test`,
`vite build`, `npm run packs` and builds both Docker images; on `master` it also deploys Pages,
makes a release (app zip, pack zips) and pushes the images to GHCR.

```sh
docker build -t quantus-learning .                                        # app image (needs the submodule)
docker build -f packs-server/Dockerfile -t quantus-learning-packs .       # packs image
docker compose up -d && docker compose exec packs rebuild                 # app + packs from ./content
```

## Architecture

- `quantus/` is the Quantus repo as a git submodule (branch `dev`), used unchanged. Its own
  `quantus/CLAUDE.md` describes it. Update with `git -C quantus pull origin dev` and commit the new
  submodule pointer.
- `engine/` (own Cargo workspace) wraps `quantus-core` for WebAssembly. `invoke(command, args)`
  dispatches the **desktop app's Tauri command names** to `quantus_core::api`, keeping one
  in-memory `SessionStore`; errors are returned as `ApiError` JSON. `run()` is the same without
  wasm-bindgen and is what `engine/tests/` calls. A new desktop command the frontend needs gets a
  match arm in `engine/src/lib.rs`.
- The trick that makes Quantus's frontend run unchanged: `vite.config.ts` aliases
  `@tauri-apps/api/core` to `src/engine/tauri-core.ts` (calls the WASM `invoke`), and the other
  Tauri imports to empty stubs in `src/engine/tauri-stubs.ts`. Quantus frontend modules are
  imported as `@quantus/…` (= `quantus/desktop/src`), repo files as `@quantus-root/…`. React,
  KaTeX and MathLive are deduped so the submodule never brings a second copy.
- `sdk/` is the authoring SDK, bundled into each content pack: the model of worksheets, stations,
  exams and subjects (`defineGenerator`, `defineSubject`, `defineExam`), the checks
  (`sdk/checks.ts`, one per station kind), station builders (`givenStation`, `askedStation`,
  `valueStation` …), text helpers, `scenarios()`, seeded `Random`, E-series and battery values
  written exactly for Quantus, series/parallel networks laid out as a framed loop on the grid, and
  the data-format version.
- `src/format/` is the pack build of the format 2 (`spec/`): restricted YAML, compact ranges, the
  schema, locale, Markdown, KaTeX and link checks, and `pack.json`. Platform-neutral (it takes a
  pack's files), so the app and the lesson editor reuse it; `scripts/build-packs.mjs` bundles it
  for `npm run packs` and the packs server, which build a folder with a `pack.yaml` this way.
- `content/<subject>/` is a content pack: `subject.ts` (its default export), one folder per task
  family with a `WorksheetGenerator` (`make(random, given)` drawing scenario, values and circuit
  from the URL's seed and the "Gegeben" variant) and its `*.test.ts` checking a sample of seeds
  against the engine, `einfuehrung/` and `exams/`. Content imports only `@sdk/…` and `@quantus/…`;
  its tests may reach into the app as `@app/…`. The app imports content only through the loader
  (`src/packs/`: `config.json` lists pack URLs, `npm run dev` imports `content/*` directly).
  Family codes carry the subject's letter (B electrical, M maths, D the digital pack
  `digital-intro`); `debugOnly` packs show only with the test tools on.
- **Fingerprints**: each pack's `fingerprints.json` records the task (scenario, values, circuit,
  station ids, kinds and checks; not the wording) every lesson and exam draws for 8 seeds. A changed
  task fails the tests until accepted with `npm run fingerprints`; a saved sheet that no longer
  matches is reset with a notice.
- `src/` is the learning app: worksheets (`src/worksheet/`: the pure logic of locks, devices,
  hints and the Protokoll), the station kinds (`src/kinds/`: a registry entry per `check.type`,
  core and circuit, each with how it is empty, ready, checked, solved and changed by the level;
  their inputs apart in `inputs.tsx`; `src/check.ts` re-exports the checking: a value by the
  engine's `answer / expected`, a dimensionless ≈1 is right, else a diagnosis; tendencies and
  variations by solving the changed circuit), the optional figure (`src/figures/circuit/`), the
  shared Einführung T1/T2 (`src/einfuehrung/`), routes (`#/` the start page with a card per subject, `#/<subject>` a subject's page, `#/<subject>/lesson|exam/<id>`,
  `#/teacher` the link builder, in the top bar in teacher mode (`src/teacher/`: answer key, print, class sets, saved links), `#/teacher/results` the result codes pasted in, `#/dev/<subject>/lesson/<id>` the seed gallery in debug mode), settings in local storage (`src/settings.ts`: language, theme, teacher mode (the teachers' page, the
  level in a shared link, solving; debug mode includes it), and
  the "aids" the editor draws — whatever is off the learner works out), and the app's own en/de
  texts (`locales/*.json`, read by `src/texts.ts`; Quantus components bring theirs from
  `quantus/locales`).
- **Hosting** (`docs/hosting.md`): the build is relative to its page (`base: './'`), so it works
  at any path. `config.json` lists the packs and names the site's `host`, `privacyContact` and
  `imprint`, and `hostedBy: github-pages`. A build names no one (the notice says so); only the
  Pages deploy adds the official texts (`scripts/site-config.mjs`). The app image
  (`Dockerfile`, `docker/`) writes `config.json` from its environment at start and may proxy
  `/packs/` to the packs container (`packs-server/`), which typechecks, builds and serves mounted
  `content/` packs, keeping a pack's last good build when a rebuild fails.
- `__QUANTUS_VERSION__` is read from `quantus/Cargo.toml` at build time for the footer.

Engine features (equation checking, learner-chosen loops, component frames, …) go into
`quantus-core` / the Quantus editor in the Quantus repo first; this repo adds only UI and storage.

## Authoring docs

- `docs/authoring.md`: how lessons and packs are written, the station-kind catalogue (generated),
  scenarios for lecturers, tests, fingerprints, the review checklist.
- `CONTRIBUTING.md`: PRs into `dev`, the CI gates, CC BY 4.0 for `content/`, the Einführung and its
  clips, MIT elsewhere.
- `.claude/skills/`: `create-lesson`, `create-subject`, `create-exam`, `add-scenarios`,
  `review-lesson`.

## Planning docs

- `PLAN.md`: the roadmap as checklists, only the open work; finished steps are removed.
- `spec/`: the pack format 2 of M21 exactly (lesson, texts, Einführung, exam, pack, book), its JSON
  Schemas and examples, checked by `spec/spec.test.ts`.
- `design/platform.md`: how the platform works: app and content packs, the station-kind registry,
  subjects, fingerprints, the authoring surface, hosting.
- `design/exercise-types.md`: station kinds (A…), task families (B…, M…), exam tasks, devices.
- `design/layout.md`: the worksheet page layout.
- `example.html` (local only, not in the repo) is the reference worksheet the plan refers to.

## Branches and commits

- Work on `dev`; nothing runs there. A PR from `dev` into `master` is built and tested; merging it
  publishes the site.
- Commit after every step. One commit = one thing done, touching only the files that thing needs.
  Messages are a single short line saying what is now true (e.g. "A footer: Powered by Quantus,
  with its version"), no long bodies.
