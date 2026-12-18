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
editor for teachers ([design/platform-v2.md](design/platform-v2.md)). It ships as **0.4.0**, with
the editor. Built in this order: the format, the engine's expressions, the build, the interpreter
and the book in the app, the port of every pack, the switch, the editor, the release. During the
port, `dev` loads both formats, so lessons move one commit at a time with the tests green; the
TypeScript format is removed before the release. Today's info cards come over as stopgap topics,
so the release doesn't wait for the book. The book written anew, geometry and scripts follow the
release.

- [x] 21.2 The spec
  - [x] The lesson format in full: values, `nice`, variants, scenarios, circuit, figure, parts,
        stations, `further`, hints, `when:`
  - [x] What the inventory found missing (design, "What is missing"): scenario values and
        circuit, scenario flags, `require`, levels per station, generated stations, item lists,
        picks, exact values, tables, units and money, the texts' grammar forms and lists
  - [x] The Einführung: fixed values, spotlights, the steps the clips record
  - [x] The exam format (as in the design: `lesson`, `variant`, `stations`, `with`, `carry`,
        `continues`), with exam values and scenarios, one sheet in two parts, `with` for logic
        values
  - [x] `pack.yaml` and the locales: placeholders, grammar forms, `|list`, `|capital`, fallback
  - [x] The Formelsammlung format: `book.yaml`, chapter YAML, the Markdown rules (`{#id}`,
        `{{id}}`, `{term}`, `[[topic]]`, inline blocks)
  - [x] JSON Schemas for all of it, with the examples (B1 Ohm, D26 KV map, the Wohnmobil, one
        chapter) and a test that validates them
- [x] 21.3 **(Q)** The expression dialect in the engine
  - [x] Parser and evaluator in `quantus-core`: numbers, names, `+ - * / ^`, comparisons,
        `and`/`or`, `sqrt abs min max round floor ceil log exp sin cos`, `sum` over an item
        list, nothing else
  - [x] An API command for it; the match arm in `engine/src/lib.rs`; submodule bump
- [x] 21.4 The pack build
  - [x] Restricted YAML: the 1.2 core schema; anchors, aliases, merge keys and tags refused; errors
        with file and line
  - [x] Compact ranges parsed: `1..4 step 0.5`, lists, `E12(100..10k)`
  - [x] Locales: every key used exists, missing texts listed per language, the fallback enforced
  - [x] The book's Markdown: CommonMark without raw HTML, `{#id}`, `{{id}}`, `{term}`,
        `[[topic]]`, fenced inline blocks; every block placed in every language
  - [x] KaTeX at build time; links, topic ids and aliases resolved
  - [x] `pack.json`, naming its format and the kinds and blocks it uses; errors and warnings as in
        the design's table
  - [x] `npm run packs` and the packs server build YAML packs
- [x] 21.5 The interpreter in the app
  - [x] Loading: `fetch` and the schema check again, size limits, a clear refusal for unknown
        kinds, blocks or formats; on `dev` both formats side by side
  - [x] The world map of a YAML pack drawn ahead by the build (`world.json`), as for TypeScript
        packs
  - [x] Texts: placeholders, values formatted per language, grammar forms, `|list`, `|capital`;
        the shared texts of `common.ts` in the app's locales
  - [x] Values: `pick`, `draw`, E-series, `is:`, `digits`; variants and scenarios; `nice` redraws
        capped at 1000 tries, then an error card, which the generic test (`src/test/packs.test.ts`)
        fails on
  - [x] Circuits: the named topologies `loop`, `series`, `parallel`; frames, labels and cards on
        parts
  - [x] Circuits: `bridge`, `two-loop`, `star-delta`; drawn circuits stored as Quantus elements,
        their values bound to names
  - [x] Logic values: `logic-function`, `row-of`, and the rest the inventory lists
  - [x] Stations: each registry kind built from its YAML; what the app derives (Lösungsweg from
        `formula`, titles, decoys, shuffled options, `after` locks); `when:`, hints with cards,
        `further`
  - [x] Figures: circuit, truth table, gate circuit
  - [x] The Einführung: fixed values (those the clips record), spotlights, clips, `learn`,
        `welcome`, `level`, `ownTools`
  - [x] Exams: parts as lessons in a variant and the exam's own scenario, kept stations, `with:`
        bound values, `carry` with the learner's own earlier values, `continues`
  - [x] Scenario values and circuit, scenario flags, `require`, levels per station
  - [x] Generated stations; item lists in values, circuit, Given, Asked, texts and sums
  - [x] Picks: integers, coins, distinct values, samples, the first meeting a condition
  - [x] Exact values into the circuit; tables and lookups; units and money
  - [x] Numbers in bits: `digits`, `word` in each representation, `columns`
  - [x] Logic functions from expressions, rows and random draws, with their requires
  - [x] Logic derived: minimal and canonical forms, primes, essentials, cofactors, consensus,
        cost, neighbours, mutants and the rest of the design's list
  - [x] Topologies: `line`, `divider`, `bridge` with and without middle, `two-loop`, `ladder`,
        random `network`, `thevenin`; repeated parts; the book's circuit blocks drawing them too
        (`src/book/circuit.ts` has `loop`, `parallel` and drawn elements)
  - [x] Parts and frames: current, flipped and rated parts; open frames, box frames, named
        terminals
  - [x] Circuits for pictures (opened, shorted, swapped, rearranged); the delta of a bridge
  - [x] Station blocks: choice (right by expression, sampled decoys, pictures), model with swaps,
        explore, build with its fallback choice, component from a catalogue, order, fault,
        arrows with given arrows, the equivalent source
  - [x] Station blocks for maths: probe, rearrange, the equation template
  - [x] Station blocks for logic: kv-neighbours, row setting, implicant, consensus, minterm,
        operator and law choices, gates with mutant decoys
  - [x] Workings chained across stations; the derived ones (network reduction, division steps,
        star resistors)
- [x] 21.6 Tests and tooling
  - [x] One generic test over every lesson and exam: 8 seeds solve, answers in range, keys and
        links exist
  - [x] Fingerprints for YAML lessons and exams; `npm run fingerprints` takes both formats
  - [x] The seed gallery (`#/dev/…`) for YAML lessons
  - [x] `npm run new-lesson` and `new-subject` scaffold YAML; `npm run catalogue` lists the kinds'
        YAML fields
- [ ] 21.7 The Formelsammlung in the app
  - [x] Topics in chapters; the card as the blocks marked `card: true`
  - [x] Text blocks: text, note, pitfall, formula, derivation, symbols, table, example, steps
  - [x] Plots by the engine: several curves and a legend, data series, marked points and lines;
        phasor
  - [ ] **(Q)** Bode: the engine's frequency response of a transfer function in `s` (its analysis
        mode reads `j` as a name, so the app cannot sweep one); then the block, Quantus's `BodePlot`
  - [x] Circuit (with marks) and logic blocks from Quantus's components
  - [x] Block diagrams on a grid
  - [x] Images: SVG sanitised, alt text and licence shown
  - [x] Side-by-side on wide screens
  - [x] Sliders driving plots and circuits; quick checks (value, choice), unscored
  - [x] On a sheet: the card overlay, "Im Buch öffnen" in a side panel; cards only in exam mode
        and at level 4
  - [x] Teachers: quick-check answers in the answer key, a link setting the book to cards only or
        closed, the cards of a lesson printed as a handout
- [x] 21.8 Around the topics
  - [x] Derived links: lessons that practise a topic, prerequisites (`needs:`), `[[topic]]` links
  - [x] Full-text search over topics
  - [x] Print a chapter or its cards
  - [x] Read marks, local
  - [x] The generated glossary: topic titles, symbol names, marked terms, in both languages
- [ ] 21.9 Port: electrical in YAML
  - [x] Today's cards as stopgap topics in `book/`, under the ids the lessons link
  - [x] B0 circuit
  - [x] B1 Ohm
  - [x] B2 energy
  - [x] B4 series
  - [ ] B3 line
  - [ ] B5 parallel
  - [ ] B22 fuses
  - [ ] B8 divider
  - [ ] B11 Wheatstone
  - [ ] B6 real source
  - [ ] B7 mixed
  - [ ] B10 Kirchhoff
  - [ ] B23 star–delta
  - [ ] B12 Thévenin
  - [ ] The Einführung T3–T5: marking, working, drawing
  - [ ] The Wohnmobil
- [ ] 21.10 Port: maths in YAML
  - [ ] Today's cards as stopgap topics
  - [ ] M1 linear equations
  - [ ] M2 rearranging
- [ ] 21.11 Port: digital-intro in YAML
  - [ ] Today's cards as stopgap topics
  - [ ] Statements and gates: D1 statements, D2 operators, D3 more operators, D4 circuits,
        D5 precedence, D6 expression table
    - [ ] D1
    - [ ] D2
    - [ ] D3
    - [ ] D4
    - [ ] D5
    - [ ] D6
  - [ ] Numbers in bits: D7 place values, D8 to a base, D9 bin/oct/hex, D10 adding, D11
        subtracting, D12 signed, D13 two's complement arithmetic, D14 Gray, D15 BCD
    - [ ] D7
    - [ ] D8
    - [ ] D9
    - [ ] D10
    - [ ] D11
    - [ ] D12
    - [ ] D13
    - [ ] D14
    - [ ] D15
  - [ ] Switching algebra: D16 row index, D17 laws, D18 simplifying, D19 De Morgan, D20 NAND
        and NOR
    - [ ] D16
    - [ ] D17
    - [ ] D18
    - [ ] D19
    - [ ] D20
  - [ ] Normal forms: D21 DNF, D22 canonical DNF, D23 KNF, D24 canonical KNF, D25 switching
        between them
    - [ ] D21
    - [ ] D22
    - [ ] D23
    - [ ] D24
    - [ ] D25
  - [ ] Minimising: D26 KV map, D27 KV to DNF, D28 KV to KNF, D29 don't cares, D30 implicants,
        D31 Quine–McCluskey, D32 cover table, D33 Tison, D34 cost
    - [ ] D26
    - [ ] D27
    - [ ] D28
    - [ ] D29
    - [ ] D30
    - [ ] D31
    - [ ] D32
    - [ ] D33
    - [ ] D34
  - [ ] Designing: D35 Shannon, D36 design
    - [ ] D35
    - [ ] D36
  - [ ] The Einführung: table, KV, gates, numbers
  - [ ] The exams: combination lock, greenhouse, weather
- [ ] 21.12 Port: the app's Einführung T1/T2 in YAML, its cards as the app's book ("Bedienung")
      as stopgap topics, the clips recorded again (`npm run clips`)
  - [ ] The pack build checks `app.` keys against the app's locales and `app:` links against its
        book (until then they pass unchecked)
- [ ] 21.13 The switch
  - [ ] The TypeScript format, the SDK's generator parts, the per-lesson tests and loading both
        formats removed
  - [ ] Fingerprints accepted again; saved sheets reset with the existing notice
  - [ ] Skills, `docs/authoring.md`, `docs/hosting.md` and CLAUDE.md rewritten for the new format
- [ ] 21.14 The editor's skeleton: Tauri in `editor/`, the WASM engine, open a pack folder, keep
      YAML comments, watch for hand edits, undo per file, the official packs read-only
- [ ] 21.15 Editing lessons
  - [ ] Forms from the schema, each kind declaring its fields
  - [ ] Values and scenarios as tables with sample draws
  - [ ] Texts in both languages side by side, missing ones marked, placeholders completed
  - [ ] Parts and stations: a list per part, a new station picked from the registry
  - [ ] A new lesson as a copy of an existing one
  - [ ] The live preview: seed and variant, solving as a teacher
  - [ ] Circuits drawn in Quantus's editor, values bound to names
  - [ ] Exams: parts picked from lessons, `with` and `carry` chosen from earlier parts' values
- [ ] 21.16 Editing the Formelsammlung: Markdown and the rendered chapter, block buttons, a visual
      editor per figure block (plot, circuit, diagram)
- [ ] 21.17 Testing and export
  - [ ] The seed gallery and the generic test in the editor, errors at their field, "task changed"
        warnings
  - [ ] The kinds and blocks of each app version published with its release
  - [ ] Zip export for a chosen app version, naming what that version lacks
  - [ ] The packs server accepts pack zips in its mounted directory, built like folders
- [ ] 21.18 Editor releases for Linux and Windows in CI, unsigned; a notice of newer releases
- [ ] 21.19 Release 0.4.0: the PR from `dev` into `master`, notes (saved sheets reset, packs in the
      old format no longer load, the editor's download)

After 0.4.0:

- [ ] 21.20 The Formelsammlung written anew, replacing the stopgap topics under their ids
  - [ ] Skills `create-topic` and `review-topic`
  - [ ] The app's own book ("Bedienung") for the Einführung T1/T2
  - [ ] Electrical, chapter by chapter, each approved
  - [ ] Maths (before it leaves `debugOnly`)
  - [ ] Digital-intro (before it leaves `debugOnly`)
- [ ] 21.21 Geometry
  - [ ] **(Q)** `GeometryView` exports and imports its objects
  - [ ] The geometry block in the Formelsammlung
  - [ ] Geometry drawn in the editor
- [ ] 21.22 (v2.1) Scripts in QuickJS: a spike for size and time, then the sandbox, its limits and
      `allowScripts`

## M13 Knowledge, look and reach

Alongside the rest; finished last.

- [ ] 13.4 Load the engine lazily, split the bundle
- [ ] 13.5 Offline as a PWA, the Formelsammlung included
- [ ] 13.6 A browser test of one worksheet in CI
- [ ] 13.7 Repo visibility: GitHub Pages needs a paid plan for private repos; otherwise stay public
