# Plan

Where Quantus Learning goes. The worksheet "Reale Spannungsquelle" (example.html, not in the
repo) shows the kind of exercise; this app goes beyond it: every circuit is a real Quantus circuit,
every number and equation is checked by the Quantus engine, and tasks are generated, not written out.

The exercise catalogue is [design/exercise-types.md](design/exercise-types.md) (station kinds A1–A35,
task families B… and D…); the page is [design/layout.md](design/layout.md). How several
subjects, content packs and self-hosting work is [design/platform.md](design/platform.md).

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
order, B0 first. M10 exams with carried results and exam mode, the Wohnmobil as one continuous
circuit (design/exercise-types.md § E). M11 Einführung in die Digitaltechnik: Basis-N and Tison in
Quantus, station kinds A25, A26, A29–A35, the logic figure, D1–D36, DT1–DT4 and three exams. M20
teachers: answer key and print, class sets, result codes, a fuller link builder, teacher mode.
13.8 long subjects in chapters, 13.9 the world map in pages.

---

## M14 Difficulty levels: the learner reads, names and draws

- [ ] 14.9 A27 with devices given by operating values: drawn without working out R first (built and
      tested; the browser checks remain)
  - [ ] Checked in the browser: B2 by rating plate and by current at level 3
  - [ ] Checked in the browser at level 3: B1 "voltage and current", B4 "current", B8 "output",
        B10 "terminal voltage", each drawn with the open part blank
- [ ] 14.10 Checked in the browser on B1 and B6 at every level
- [ ] 14.11 Marks drawn with tools on the figure (toolbar, strokes, eraser, in the A27 editor too:
      done)
  - [ ] The figure keeps its scale while marks are drawn (it fits again when a label is added)
  - [ ] Checked by touch on a real phone

## M15 Worksheet layout: the circuit as the workspace

- [ ] 15.8 One editor on the left, its mode following the station (view with zoom, pinch and pan:
      done)
  - [ ] **(Q)** "Fitted until zoomed": fitted again whenever the drawing or its labels move, until
        the learner zooms; replaces the fit asked again after 300 ms in `LearnCircuit`

## M18 The lessons in a sound order: the circuit first, one topic each

- [ ] 18.12 Star–delta (the five-resistor bridge) as a sheet of its own after B10, with its info card

## M10 Exam tasks

An exam is a scenario told once in parts a), b), c) …, each a family's worksheet in that scenario,
later parts carrying earlier results (design/exercise-types.md § E).

- [ ] 10.5 Wohnmobil (B6, B3, B5, B2, B10; built, with generator tests)
  - [ ] Checked in the browser, practice and exam mode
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

## M13 Knowledge, look and reach

Alongside the rest; finished last.

- [ ] 13.1 Info cards: the card index complete, every card linked from somewhere
- [ ] 13.2 Glossary in both languages, linked to the Quantus library search where it fits
- [ ] 13.3 Phone (the worksheet on a phone, pinch-zoom, A15 and A27 on tablets: done)
  - [ ] Tapping stations checked on real phones
- [ ] 13.4 Load the engine lazily, split the bundle
- [ ] 13.5 Offline as a PWA
- [ ] 13.6 A browser test of one worksheet in CI
- [ ] 13.7 Repo visibility: GitHub Pages needs a paid plan for private repos; otherwise stay public
