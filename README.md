# Quantus Learning

Learning electronics in the browser, on the [Quantus](https://github.com/iswearimmrtobi/quantus)
engine and its circuit editor. Hosted on GitHub Pages at <https://learn.tobifrosch.dev>; everything runs in the browser.

## How it is built

- `quantus/` is Quantus as a git submodule (branch `dev`), used as it is.
- `engine/` wraps `quantus-core` for WebAssembly: `invoke(command, args)` takes the desktop app's
  command names, so Quantus's own `desktop/src/api.ts` and the circuit editor run unchanged.
- `src/engine/tauri-core.ts` stands in for `@tauri-apps/api/core` (Vite alias); the other Tauri
  imports go to empty stand-ins. Quantus components are imported as `@quantus/…`.
- `src/` is the learning app: lessons, tasks, settings. Settings live in local storage.

The settings decide what the editor draws by itself: junctions, current arrows, voltage arrows,
loops, and the working. Whatever is off, the learner works out.

## Commands

```sh
git submodule update --init
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.106 --locked
npm install
npm run dev        # builds the engine, then the dev server
npm run build      # the site in dist/
npm run typecheck
cargo test --manifest-path engine/Cargo.toml
```

## Branches

Work on `dev`, the default branch; nothing runs there. A pull request from `dev` into `master` is
built and tested; merging it publishes the site.

Updating Quantus: `git -C quantus pull origin dev`, then commit the new submodule commit.
