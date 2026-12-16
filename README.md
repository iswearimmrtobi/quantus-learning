<div align="center">

<img src="public/icon.svg" alt="Quantus Learning icon" width="128" height="128">

# Quantus Learning

### Electronics worksheets in the browser, checked by Quantus

*Draw the circuit, write the equations, give the result: every step is checked, none is guessed.*

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![Rust](https://img.shields.io/badge/Rust-WebAssembly-orange?logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
[![Pages](https://github.com/iswearimmrtobi/quantus-learning/actions/workflows/pages.yml/badge.svg)](https://github.com/iswearimmrtobi/quantus-learning/actions/workflows/pages.yml)

**[Open Quantus Learning](https://learn.tobifrosch.dev)** •
[Features](#-features) •
[Building](#-building) •
[License](#-license)

</div>

> [!WARNING]
> **Beta.** Quantus Learning is not finished: topics, tasks and checks are still being added and
> changed, and they can contain mistakes. It does not replace a teacher or a textbook; check
> important results yourself. Progress kept in the browser may not carry over to later versions.

---

Quantus Learning is a set of worksheets for electrical engineering, starting with DC circuits. Every
time a topic is opened it draws a new task with its own values, and the learner works through it station by station: what is
given and asked, the circuit, the equations, the result. The answers are checked by the
[Quantus](https://github.com/iswearimmrtobi/quantus) engine, compiled to WebAssembly and running in
the browser together with Quantus's own circuit editor: no server, no account, no cookies and no
tracking.

The site is in English and German, at **<https://learn.tobifrosch.dev>**. Each subject is a content
pack of its own, so more subjects can be added, also by others on their own copy.

## ✨ Features

### 📚 Topics

An **Einführung** comes first: the first steps on a sheet, then drawing a circuit, marking the
figure and working with it, with short clips that show each move.

| Topic | |
|---|---|
| **The circuit** | Closed and open loops, the ideal wire, short circuit, where a meter goes |
| **Ohm's law and power** | Voltage, current, resistance and power of one part |
| **Energy and cost** | The kilowatt-hour and what electricity costs |
| **Line resistance and voltage drop** | A cable's resistance from material, length and cross-section; the temperature coefficient |
| **Series connection** | One current, the voltages add up |
| **Parallel connection** | One voltage, the currents add up |
| **Real voltage source** | Internal resistance, terminal voltage, short circuit and matching |
| **Equivalent resistance** | Mixed networks merged step by step, star–delta included |
| **Voltage and current divider** | Loaded and unloaded |
| **Kirchhoff's laws** | Junction and loop rules for networks with several sources |
| **Wheatstone bridge** | Balance and the bridge voltage |
| **Equivalent source and superposition** | Thévenin and Norton, one source at a time |
| **Fuses and protection** | Which breaker for which cable, overload and short circuit, the RCD |

**Exam tasks** bring several topics together in a task from real life (a motorhome's electrics), in
parts where later results build on earlier ones. A wrong result that is carried on correctly still
counts.

### 🧪 In preparation

Two more subjects are written and visible with the test tools on, but not open yet:

- **Einführung in die Digitaltechnik**: 36 topics from statements and gates through numbers in bits
  (bases, two's complement, Gray, BCD), switching algebra and normal forms to KV maps,
  Quine–McCluskey, Tison and designing a circuit from a rule in words; truth tables, KV maps and
  gate circuits drawn and checked by Quantus's Logic mode; three exams
- **Mathematics**: rearranging formulas and linear equations

### 🎚️ Levels

| Level | What the learner does |
|---|---|
| **1 Guided** | The editor draws arrows, junctions and loops; the learner picks what the text gives |
| **2 Calculate yourself** | Writes down what is given and asked and draws the aids |
| **3 Draw yourself** | On top of that draws the circuit from the text, names its parts and frames them |
| **4 Exam** | As 3, with no hints, no locks and no solution |

Which aids the editor draws (junctions, current and voltage arrows, loops, the working) can also be
set one by one: whatever is off, the learner works out.

### ✅ Checking

- **Values** are compared by the engine, units included, with a diagnosis when they are wrong: the
  unit is missing, it is another quantity, the sign or the prefix is off, it is rounded too coarsely,
  or it is the value of another station
- **Equations** are checked term by term: a term with the wrong sign, one too many, one missing
- **Drawn circuits** are compared with the task by Quantus
- **Tendencies and variations** ("what if the voltage falls?") are checked by solving the changed circuit

### 🧭 Working through a sheet

- Stations open one after the other; three tips, then the solution
- Info cards with the theory, and "Think further" variations at the end
- A record of the session: working time, tries, tips, warnings, and points in exams
- Progress stays in the browser and can be saved to and loaded from a file
- **Game mode**, asked on the first visit with the language and level: the start page becomes a world
  map with stars, points, levels and badges; off, it is a plain list of the topics
- **Phones and tablets**: on a phone the sheet is one scroll under a pinned figure; on a tablet the
  circuit is built and drawn in the editor, and the figure pans and zooms by touch

### 🧑‍🏫 For teachers

Turn on **teacher mode** in the settings (Advanced): "For teachers" appears in the top bar, a
lesson's "Copy link" can fix the level, and every sheet gets buttons that solve a station, the
stations up to it, or the whole sheet. Learners keep "Copy link" too, without the level, to work on
a task together. At `#/teacher`, all in the browser, with no account:

- **Links** that give everyone the same task, values and level, for homework or a test, with the
  aids fixed or left to the level, a "Gemischte Übung" from the topics ticked, and a QR code to
  show full screen in class
- **An answer key** for the task as the link gives it: each station's solution and value, the right
  choices, the circuit; printed with the task sheet, its link and QR code
- **A class set**: a seed per group from one seed (`7b-A`, `7b-B` …), so neighbours have different
  values; one page per group in print
- **Results**: the record a learner copies ends in a result code; pasted into `#/teacher/results`,
  the codes of a class give a table per task, the stations the class found hardest, and a CSV
- **Saved links**, named, in the browser

## 🔨 Building

**You need:**

| | |
|---|---|
| 🦀 **Rust** | stable, with the `wasm32-unknown-unknown` target |
| 🧩 **wasm-bindgen-cli** | 0.2.106, the version pinned in `engine/Cargo.toml` |
| 🟢 **Node** | 22 |

```sh
git submodule update --init                                  # Quantus, in quantus/
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.106 --locked
npm install

npm run dev          # builds the engine to WebAssembly, then starts the Vite dev server
npm run build        # engine, site and content packs into dist/
npm run packs        # only the content packs
npm run typecheck    # needs the engine built (npm run engine)
npm test             # Vitest; the tests call the engine
cargo test --manifest-path engine/Cargo.toml
npm run licenses     # THIRD-PARTY-LICENSES.md, after changing dependencies or the submodule
```

> ✍️ **Writing lessons:** `npm run new-lesson <subject> <id>` and `npm run new-subject <id>` scaffold
> them, `npm run fingerprints` accepts a changed task. See [`docs/authoring.md`](docs/authoring.md)
> and [`CONTRIBUTING.md`](CONTRIBUTING.md).

> 🐳 **Hosting your own copy:** a static zip, a single container, or a compose stack that builds
> your own lesson packs without a new image. See [`docs/hosting.md`](docs/hosting.md).

> 💡 **Tip:** if `npm run engine` complains about the wasm-bindgen version, the CLI does not match
> the pin in `engine/Cargo.toml`; install the version it names.

<details>
<summary><b>🧱 How it is built</b></summary>

<br>

Quantus's desktop frontend talks to its Rust engine through Tauri commands. Here the engine is
compiled to WebAssembly instead, and `vite.config.ts` points `@tauri-apps/api/core` at
`src/engine/tauri-core.ts`, which calls the WASM `invoke` with the same command names. So
Quantus's circuit editor and components run unchanged.

| Path | What it does |
|---|---|
| `quantus/` | Quantus as a git submodule (branch `dev`), used as it is |
| `engine/` | Wraps `quantus-core` for WebAssembly: `invoke(command, args)` with the desktop app's command names |
| `src/engine/` | The stand-ins for the Tauri imports |
| `sdk/` | What lessons are written with: the worksheet, exam and subject model, seeded random numbers, E-series values, networks laid out on the grid, logic and numbers in any base |
| `content/<subject>/` | A content pack (`electrical`, `digital-intro`, `maths`): one generator per topic, drawing scenario, values and circuit from the seed; its Einführung, exams and fingerprints |
| `src/packs/` | Loads the packs that `config.json` lists |
| `src/einfuehrung/` | The Einführung's first steps, shared by every subject |
| `src/world/` | The game mode's world map |
| `src/worksheet/` | Locks, hints, devices and the record of worksheets |
| `src/check.ts`, `src/kinds/` | Checking every kind of station, with the diagnoses |
| `src/exam/` | Exam tasks: carried results, points |
| `locales/` | The app's English and German texts |
| `packs-server/` | The container that builds and serves packs from a mounted `content/` |

</details>

<details>
<summary><b>🌿 Branches and publishing</b></summary>

<br>

Work happens on `dev`, where nothing runs. A pull request from `dev` into `master` is built and
tested (engine tests, typecheck, Vitest, build, both Docker images); merging it publishes the site
on GitHub Pages, makes a release with the app zip and the pack zips, and pushes the images to GHCR.

Updating Quantus: `git -C quantus pull origin dev`, then commit the new submodule commit.

</details>

## 🗺️ Plans

| | |
|---|---|
| [`PLAN.md`](PLAN.md) | The roadmap, as checklists |
| [`design/platform.md`](design/platform.md) | How the platform of subjects works: content packs, the station-kind registry, fingerprints, authoring, hosting |
| [`design/exercise-types.md`](design/exercise-types.md) | The kinds of stations, the topics, exam tasks and levels |
| [`design/layout.md`](design/layout.md) | The layout of a worksheet page |

## 📜 License

The app, the engine, the SDK and the tools are released under the [MIT license](LICENSE). The
lessons in `content/` (scenarios, texts, hints, info cards, exams), the Einführung in
`src/einfuehrung/` and its clips in `public/clips/` are under [CC BY 4.0](LICENSES/CC-BY-4.0.txt): see [`content/LICENSE.md`](content/LICENSE.md). The
licenses of the crates and packages it bundles are in
[`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md), linked from the site's footer.

Parts of the code, texts and tasks were written with the help of AI and then reviewed. If something
looks wrong, it may be: please open an issue.

<div align="center">

---

<sub>Made with 🔌 for people who want to see the working.</sub>

</div>
