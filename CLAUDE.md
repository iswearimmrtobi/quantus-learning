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
npm run packs        # only the content packs -> dist/packs/<subject>/ (pack.js, manifest.json) and dist/config.json
npm run engine       # only the WASM engine -> src/engine/pkg/ (gitignored, needed before typecheck)
npm run typecheck
npm run licenses     # THIRD-PARTY-LICENSES.md (cargo-about); after changing dependencies or the submodule
npm run clips        # re-records public/clips/ from the Einführung (Playwright Chromium, ffmpeg with VP9)
npm test             # Vitest (jsdom); needs the engine built, the tests call it
cargo test --manifest-path engine/Cargo.toml
cargo test --manifest-path engine/Cargo.toml solves_a_one_loop_network   # a single test
```

CI (`.github/workflows/pages.yml`) runs the engine tests, `npm run engine`, typecheck, `npm test`
and `vite build`.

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
  exams and subjects, seeded `Random`, E-series and battery values written exactly for Quantus,
  series/parallel networks laid out as a framed loop on the grid, and the data-format version.
- `content/<subject>/` is a content pack: `subject.ts` (its default export), one folder per task
  family with a `WorksheetGenerator` (`make(random, given)` drawing scenario, values and circuit
  from the URL's seed and the "Gegeben" variant) and its `*.test.ts` checking a sample of seeds
  against the engine, `einfuehrung/` and `exams/`. Content imports only `@sdk/…` and `@quantus/…`;
  its tests may reach into the app as `@app/…`. The app imports content only through the loader.
- `src/` is the learning app: worksheets (`src/worksheet/`: the pure logic of locks, devices,
  hints and the Protokoll), answer checking
  (`src/check.ts`: every station kind; a value by the engine's `answer / expected`, a dimensionless
  ≈1 is right, else a diagnosis; tendencies and variations by solving the changed circuit; choices
  in `src/worksheet/answers.ts`), settings in local storage (`src/settings.ts`: language, theme, and
  the "aids" the editor draws — whatever is off the learner works out), and the app's own en/de
  texts (`locales/*.json`, read by `src/texts.ts`; Quantus components bring theirs from
  `quantus/locales`).
- `__QUANTUS_VERSION__` is read from `quantus/Cargo.toml` at build time for the footer.

Engine features (equation checking, learner-chosen loops, component frames, …) go into
`quantus-core` / the Quantus editor in the Quantus repo first; this repo adds only UI and storage.

## Planning docs

- `PLAN.md`: the roadmap as checklists; tick items off as they are done.
- `PLATFORM.md`: the move to a multi-subject platform (content packs, station-kind registry,
  authoring tools, self-hosting), as checklists. That work happens on the branch `platform`.
- `design/exercise-types.md`: station kinds (A…), task families (B…), exam tasks, devices.
- `design/layout.md`: the worksheet page layout.
- `example.html` (local only, not in the repo) is the reference worksheet the plan refers to.

## Branches and commits

- Work on `dev`; nothing runs there. A PR from `dev` into `master` is built and tested; merging it
  publishes the site.
- Commit after every step. One commit = one thing done, touching only the files that thing needs.
  Messages are a single short line saying what is now true (e.g. "A footer: Powered by Quantus,
  with its version"), no long bodies.
