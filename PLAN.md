# Plan

Where Quantus Learning goes. The worksheet "Reale Spannungsquelle" (example.html, not in the
repo) shows the kind of exercise; this app goes beyond it: every circuit is a real Quantus circuit,
every number and equation is checked by the Quantus engine, and tasks are generated, not written out.

The exercise catalogue is [design/exercise-types.md](design/exercise-types.md) (station kinds A1–A35,
task families B… and D…); the page is [design/layout.md](design/layout.md). How several
subjects, content packs and self-hosting work is [design/platform.md](design/platform.md); the next
pack format, the Formelsammlung as a book and the lesson editor are in
[design/platform-v2.md](design/platform-v2.md).

Engine features (checking equations, learner-chosen loops, comparing circuits, …) go into
`quantus-core` in the Quantus repo first; this repo adds only UI and storage.

**How to read it.** Only the work still open; finished milestones are in the git history (their
commits start with the step number, e.g. "9.11 B22 …"). Milestones keep their numbers and are
listed in the order they are built. Every step and substep is a checkbox; a substep is about one
commit, a step is ticked when all its substeps are. **(Q)** marks work in the Quantus repo,
followed by a submodule bump here.

**Family checklist.** Every task family (B…, D…) is done when these hold; they are written out under
each family so each can be ticked on its own:
scenarios (at least 4, with value ranges, en/de), "Gegeben" variants (2–3), the worksheet (parts,
stations, hints, Weiterdenken), its info cards, the phone check (which stations are replaced or
skipped), generator tests (a sample of seeds all solve, answers in range).

**Done so far.** M0 skeleton, M1 groundwork, M2 the embedded Quantus editor, M3 the worksheet frame,
M4 the first station kinds, M5 generated tasks (B1, B4, B5, B6, B8), M6 the learner's arrows,
junctions and loops (A2, A3, A4, A8; B10, B6's arrows), M7 equations and networks (A9, A12, A13,
A16, A17; B7, B11), M8 progress, M9 working with the circuit (A15, A19–A21, A23; B2, B3, B12, B22), M17 the start page: in game mode
a world map drawn from a seed of the lessons (islands, trail or circuit board per subject,
design/layout.md § The start page as a world map) with stars, level and badges; without, a list of
the topics. M16 the Einführung T1–T5 with spotlights, "Hilfe" and the clips "Zeig mir, wie".
The platform of subjects: content packs, the station-kind registry, fingerprints, the SDK and
authoring tools, self-hosting ([design/platform.md](design/platform.md)). M14 the four levels:
typed Gegeben and Gesucht, the learner draws the circuit (A27), devices by their rating, marks
drawn with tools on the figure (design/exercise-types.md § C). M15 the circuit as the workspace
(design/layout.md), with zoom, touch and "Ausprobieren". M18 the electrical lessons in a sound
order, B0 first, star–delta a sheet of its own (B23). M10 exams with carried results and exam mode, the Wohnmobil as one continuous
circuit (design/exercise-types.md § E). M11 Einführung in die Digitaltechnik: Basis-N and Tison in
Quantus, station kinds A25, A26, A29–A35, the logic figure, D1–D36, DT1–DT4 and three exams. M20
teachers: answer key and print, class sets, result codes, a fuller link builder, teacher mode.
13.8 long subjects in chapters, 13.9 the world map in pages.

---

## M10 Exam tasks

An exam is a scenario told once in parts a), b), c) …, each a family's worksheet in that scenario,
later parts carrying earlier results (design/exercise-types.md § E).

- [ ] 10.6 Werkstatt (B6, B3, B8): the tool battery, the extension reel, the loaded divider of a sensor
- [ ] 10.7 Fahrrad (needs B17 for the LED lights, M12.5)
- [ ] 10.8 Smart Home (after M11)

## M11 Digital: the subject "Einführung in die Digitaltechnik"

`content/digital-intro/`, `debugOnly` until it is released. D1–D36, DT1–DT4 and the exams are
written and reviewed.

- [ ] 11.9 The pack's Einführung: the clips of DT1–DT4 recorded (`npm run clips`)
- [ ] 11.48 Checked in the browser: every lesson at level 1 and 3, wide and phone-sized

## M12 Beyond DC resistors

One family at a time, the engine work in Quantus first. Each family then follows the family
checklist, typed Gegeben and Gesucht and A27 included.

- [ ] 12.1 Measuring
  - [ ] (Q) Meter parts, ideal and with internal resistance
  - [ ] A18 Place the meter
  - [ ] B9 Measuring: shunt, series resistor, current- vs voltage-correct wiring
- [ ] 12.2 Capacitor
  - [ ] (Q) Capacitor part, charging and discharging
  - [ ] A20 for transients
  - [ ] B13 Capacitor: camera flash, stairwell light delay, buffer capacitor
- [ ] 12.3 Coil
  - [ ] (Q) Inductor, transients
  - [ ] B14 Coil: relay coil, freewheeling diode
- [ ] 12.4 AC
  - [ ] (Q) AC circuit solver
  - [ ] B15 AC basics: mains RMS and peak, phase angle, reactive power
  - [ ] (Q) Frequency sweep
  - [ ] B16 Filters and resonance (mostly A15: marked for larger screens)
- [ ] 12.5 Diode and LED
  - [ ] (Q) Diode model: fixed drop, then characteristic
  - [ ] A24 Read a datasheet
  - [ ] B17 Diode and LED: series resistor from the datasheet, rectifier, polarity protection
- [ ] 12.6 Transistor
  - [ ] (Q) Transistor model
  - [ ] B18 Transistor as a switch

## M19 Digital, the rest of the course

After M11; each topic needs Quantus first. Lessons follow the family checklist.

- [ ] 19.1 **(Q)** Blocks in the logic editor: multiplexer, decoder, adders, own subcircuits
- [ ] 19.2 Combinational circuits: encoder and seven-segment, address decoder, multiplexer and
      demultiplexer (a multiplexer as Shannon's expansion), comparators, half and full adder,
      ripple adder, generate and propagate, chains of cells, the shift unit
- [ ] 19.3 **(Q)** Sequential logic: flip-flops, a clocked simulation, state machines
- [ ] 19.4 Memory: capacity and binary prefixes, access and cycle time, the hierarchy, kinds of
      RAM and ROM, DRAM and SRAM cells, rows and columns of an address
- [ ] 19.5 Flip-flops and registers: RS and D latch, master–slave, parallel and shift registers,
      counters
- [ ] 19.6 State machines: Mealy and Moore, from the text to the state table, state assignment,
      the circuit, built with a ROM
- [ ] 19.7 **(Q)** VHDL in Quantus (read or written from a circuit); then lessons: entity and
      architecture, port map, testbench, processes

## M21 Platform v2

Lessons as data, the Formelsammlung as a book a subject can be learnt from, and a desktop lesson
editor for teachers ([design/platform-v2.md](design/platform-v2.md)). Built in this order: the
format, the Formelsammlung, the port of all packs in one release, then the editor.

- [ ] 21.1 Inventory: for every lesson, Einführung and exam of today, the blocks and station kinds
      it needs, and the ones still missing
- [ ] 21.2 The spec
  - [ ] The lesson, exam and pack format written out in full (exams as worked out in the design:
        `lesson`, `variant`, `stations`, `with`, `carry`, `continues`)
  - [ ] The Formelsammlung format: `book.yaml`, chapter YAML, the Markdown rules (`{#id}`,
        `{{id}}`, `{term}`, `[[topic]]`, inline blocks)
  - [ ] JSON Schemas for both, with the examples (B1 Ohm, D26 KV map, one chapter) and a test that
        validates them
- [ ] 21.3 **(Q)** The expression dialect in the engine: arithmetic, `^`, comparisons, `and`/`or`,
      `sqrt abs min max round log exp sin cos`
- [ ] 21.4 Loading and interpreting
  - [ ] The pack build: restricted YAML and CommonMark to `pack.json`, the build checks (errors
        and warnings as in the design), format and kinds named in the manifest
  - [ ] The app loads `pack.json` with `fetch`, checks it against the schema, refuses what it doesn't
        know with a clear message
  - [ ] The lesson interpreter: lesson, seed and variant to a `Sheet` (values, scenarios, nice
        redraws capped, named topologies, drawn circuits with value bindings, decoys)
  - [ ] Exams: parts as lessons in a variant and the exam's own scenario, kept stations, `with:`
        bound values, `carry` checked against the learner's own earlier values
  - [ ] One generic test over every lesson (seeds solve, answers in range, fingerprints)
- [ ] 21.5 The Formelsammlung in the app
  - [ ] Topics in chapters; the card as the blocks marked `card: true`
  - [ ] Text blocks: text, note, pitfall, formula, derivation, symbols, table, example, steps
  - [ ] Plots by the engine: several curves and a legend, data series, marked points and lines;
        Bode and phasor
  - [ ] Geometry, circuit (with marks) and logic blocks from Quantus's components
  - [ ] Block diagrams on a grid
  - [ ] Images: SVG sanitised, alt text and licence shown
  - [ ] Side-by-side on wide screens
  - [ ] Sliders driving plots and circuits; quick checks (value, choice), unscored
  - [ ] On a sheet: the card overlay, "Im Buch öffnen" in a side panel; cards only in exam mode
        and at level 4
  - [ ] Teachers: quick-check answers in the answer key, a link setting the book to cards only or
        closed, the cards of a lesson printed as a handout
- [ ] 21.6 Around the topics
  - [ ] Derived links: lessons that practise a topic, prerequisites (`needs:`), `[[topic]]` links
  - [ ] Full-text search over topics
  - [ ] Print a chapter or its cards
  - [ ] Read marks, local
  - [ ] The generated glossary: topic titles, symbol names, marked terms, in both languages
- [ ] 21.7 The port, in one release
  - [ ] Electrical in YAML
  - [ ] Maths in YAML
  - [ ] Digital-intro in YAML
  - [ ] The Einführung in YAML, its clips recorded again (`npm run clips`)
  - [ ] The TypeScript format, the SDK's generator parts and the per-lesson tests removed;
        fingerprints accepted again
  - [ ] Skills, `docs/authoring.md` and CLAUDE.md rewritten for the new format
- [ ] 21.8 The Formelsammlung written
  - [ ] Skills `create-topic` and `review-topic`
  - [ ] The app's own book ("Bedienung") for the Einführung T1/T2
  - [ ] Electrical, chapter by chapter, each approved
  - [ ] Maths (before it leaves `debugOnly`)
  - [ ] Digital-intro (before it leaves `debugOnly`)
- [ ] 21.9 The packs server accepts pack zips in its mounted directory, built like folders
- [ ] 21.10 The editor's skeleton: Tauri in `editor/`, the WASM engine, open a pack folder, keep
      YAML comments, watch for hand edits, undo per file, the official packs read-only
- [ ] 21.11 Editing lessons
  - [ ] Forms from the schema, each kind declaring its fields
  - [ ] Values and scenarios as tables with sample draws
  - [ ] Texts in both languages side by side, missing ones marked, placeholders completed
  - [ ] A new lesson as a copy of an existing one
  - [ ] The live preview: seed and variant, solving as a teacher
- [ ] 21.12 Figures in the editor
  - [ ] Circuits drawn in Quantus's editor, values bound to names
  - [ ] **(Q)** `GeometryView` exports and imports its objects
  - [ ] Geometry drawn in Quantus's editor
- [ ] 21.13 Editing the Formelsammlung: Markdown and the rendered chapter, block buttons, a visual
      editor per figure block
- [ ] 21.14 Testing and export in the editor: the seed gallery, the generic test with errors at
      their field, "task changed" warnings, zip export for a chosen app version
- [ ] 21.15 Editor releases for Linux and Windows in CI, unsigned; a notice of newer releases
- [ ] 21.16 (v2.1) Scripts in QuickJS: a spike for size and time, then the sandbox, its limits and
      `allowScripts`

## M13 Knowledge, look and reach

Alongside the rest; finished last.

- [ ] 13.4 Load the engine lazily, split the bundle
- [ ] 13.5 Offline as a PWA, the Formelsammlung included
- [ ] 13.6 A browser test of one worksheet in CI
- [ ] 13.7 Repo visibility: GitHub Pages needs a paid plan for private repos; otherwise stay public
