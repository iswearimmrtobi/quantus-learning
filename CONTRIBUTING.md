# Contributing

Thank you for helping. Most contributions are lessons: a new scenario, a new lesson, a new subject.
`docs/authoring.md` explains how lessons are written. This file says how a change gets in.

## Setting up

```sh
git clone --recurse-submodules https://github.com/iswearimmrtobi/quantus-learning.git
cd quantus-learning
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.106 --locked
npm install
npm run dev
```

`npm run dev` builds the engine to WebAssembly and starts the dev server, with the test tools on.
The tests call the engine, so even a change to scenarios alone needs this setup once; after that,
`npm test -- content/<subject>/<lesson>` tests a lesson.

## Pull requests

- **Branch from `dev` and open the PR into `dev`.** `master` is what is published; `dev` goes into
  it in a PR of its own.
- **One commit per thing done**, touching only the files that thing needs. The message is one short
  line saying what is now true, e.g. "M3 Percentages: a price before and after a discount".
- **A lesson's PR** holds its generator, scenarios and tests, its registration in `subject.ts`,
  and the changed `fingerprints.json`.
- **Say in the PR** what the lesson teaches, which families it builds on, and whether tasks under
  existing links changed (see below).

## What CI checks

Every PR into `dev` or `master` is built and tested (`.github/workflows/pages.yml`). It must be
green before it is merged:

- `cargo test --manifest-path engine/Cargo.toml`: the engine.
- `npm run engine` and `npm run typecheck`.
- `npm test`: every lesson's `familyTests` (every seed and variant solved by the engine on every
  level, languages, phone), the station-kind catalogue in `docs/authoring.md`, and the
  **fingerprints**.
- `npx vite build` and `npm run packs`: the app and every pack build.

Run the same locally before pushing: `npm run typecheck && npm test`.

### Fingerprints

A teacher's link fixes a task by its seed, so a change that makes a seed draw another task fails
the tests. If the change is meant, as with a new scenario or a changed range, accept it with
`npm run fingerprints`. Commit the changed `content/<subject>/fingerprints.json` with it, and say
in the PR why the tasks changed. Wording (texts, hints, solutions, cards) is free to change.

## Review

A maintainer reviews every PR against the checklist at the end of `docs/authoring.md`:

- the tests
- one topic per lesson, and no missing fundamentals
- realistic scenarios
- hints in three stages
- every wrong option explained
- all four levels
- the texts in every declared language

Agents can run the same review with the `review-lesson` skill (`.claude/skills/`).

## Licenses

- **Everything in `content/`, the Einführung (`src/einfuehrung/`) and its clips (`public/clips/`)
  is CC BY 4.0** (`content/LICENSE.md`): lessons, scenarios, texts, hints, info cards, exams. By
  contributing there you license your contribution under CC BY 4.0. Contribute only what you wrote yourself or may license so. An exercise taken from a
  textbook or someone else's exam is not, unless its license allows it.
- **Everything else is MIT** (`LICENSE`): the app, the engine, the SDK (`sdk/`) and the tools. By
  contributing anywhere else you license your contribution under MIT.
- A new dependency needs a license compatible with MIT. Run `npm run licenses` after changing
  dependencies, and commit `THIRD-PARTY-LICENSES.md`.

## Packs are code

A content pack is a JavaScript module that runs in the learner's browser. A PR that adds or
changes a pack is reviewed as code: no network requests, no storage of its own, nothing beyond
drawing tasks with the SDK. `npm run packs` refuses a pack that imports anything but `sdk/`, the
Quantus helpers and its own files.
