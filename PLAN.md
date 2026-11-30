# Plan

Where Quantus Learning goes. The worksheet "Reale Spannungsquelle" (example.html, not in the
repo) shows the kind of exercise; this app goes beyond it: every circuit is a real Quantus circuit,
every number and equation is checked by the Quantus engine, and tasks are generated, not written out.

The exercise catalogue is [design/exercise-types.md](design/exercise-types.md) (station kinds A1–A26,
task families B1–B22); the page is [design/layout.md](design/layout.md). This roadmap follows the
catalogue's "Order of building", except that exam tasks come after M9: the first one (Wohnmobil)
needs B2 and B3.

Engine features (checking equations, learner-chosen loops, …) go into `quantus-core` in the Quantus
repo first; this repo adds only UI and storage.

**How to read it.** Milestones in the order they are built. Every step and substep is a checkbox;
a substep is about one commit, a step is ticked when all its substeps are. **(Q)** marks work in the
Quantus repo, followed by a submodule bump here.

**Family checklist.** Every task family (B…) is done when these hold; they are written out under
each family so each can be ticked on its own:
scenarios (at least 4, with value ranges, en/de), "Gegeben" variants (2–3), the worksheet (parts,
stations, hints, Weiterdenken), its info cards, the phone check (which stations are replaced or
skipped), generator tests (a sample of seeds all solve, answers in range).

---

## M0 Skeleton

- [x] Repo, Quantus as submodule, GitHub Pages workflow
- [x] `quantus-core` as WebAssembly behind the desktop's command names; Quantus's `api.ts`, circuit
      editor, Kirchhoff overlay and working used unchanged
- [x] Settings in local storage: language, theme, and the aids the editor draws (junctions, current
      arrows, voltage arrows, loops, working)
- [x] One lesson (Kirchhoff's rules) with value-and-unit tasks checked by the engine
- [x] Start dialog on the first visit, again from "About": no guarantee of correctness, link to
      Quantus on GitHub, made with the help of AI; shown again when `WELCOME_VERSION` is raised
- [x] Footer "Powered by Quantus" with the submodule's version, linking quantus.tobifrosch.dev

## M1 Groundwork

Needs M0. Done when tests run in CI, texts live in `locales/`, routes carry lesson and seed, and the
page has its own look.

- [x] 1.1 Tests
  - [x] Vitest with jsdom, `npm test`
  - [x] CI runs `npm test`
  - [x] Tests for `check.ts`: right, wrong, unit, unreadable, decimal comma
- [x] 1.2 Texts in `locales/`, like Quantus
  - [x] The strings of `src/texts.ts` move to `locales/en.json` and `locales/de.json`
  - [x] A test that both files have the same keys
- [x] 1.3 Routing
  - [x] Hash routes `#/lesson/<id>?seed=…&aids=…`
  - [x] Back and forward work; an unknown route shows the lesson list
- [x] 1.4 Look (design/layout.md § Look)
  - [x] Barlow and Barlow Semi Condensed self-hosted (SIL OFL), no font CDN
  - [x] Colour tokens with `light-dark()`: paper, ink, muted, copper (currents), blue (voltages),
        green and red (right and wrong)
  - [x] Dark mode follows the theme setting; the Quantus themes stay for the figure
- [x] 1.5 Device classes (design/exercise-types.md § F)
  - [x] `useDevice()`: desktop ≥ 900 px with a fine pointer, tablet ≥ 600 px touch, phone < 600 px
  - [x] Stations can declare the devices they need

## M2 The figure: the Quantus editor embedded

Needs M0. Done when the figure is the Quantus editor without its chrome, reports taps, and draws
component frames.

- [x] 2.1 (Q) Embedded mode of the circuit editor
  - [x] Props to hide the palette, the zoom toolbar and the status bar
  - [x] Fitted to its content, scaled with its container
  - [x] Read-only flag: no dragging, no deleting
- [x] 2.2 (Q) Taps
  - [x] `onTapPart`, `onTapWire`, `onTapFace`, `onTapNode`
  - [x] Hit areas ≥ 44 px on touch; the tapped thing is highlighted before it counts
- [x] 2.3 (Q) Component frames (design/layout.md § Component frames)
  - [x] A `Frame` element in the schematic model: label, member ids, terminals, closed
  - [x] Saved and loaded with the circuit file
  - [x] Drawn by `view.tsx` and `picture.tsx`: dash 6 5, stroke 1.3, radius 10; the label placed off
        the wires; terminals as dots with their letters
  - [x] A closed frame drawn as a black box; the "?" placeholder
  - [x] Frames may nest, never cross
  - [x] "Rahmen um Auswahl" in the editor
  - [x] Tests
- [x] 2.4 (Q) Small pictures: `picture.tsx` renders a circuit snippet as SVG for options and info cards
- [x] 2.5 Here
  - [x] Submodule bump
  - [x] `LearnCircuit` uses the embedded mode
  - [x] Frame labels are tappable

## M3 The worksheet frame

Needs M1, M2. Done when the Kirchhoff lesson runs as a worksheet with stations, locks, hints, info
cards and a Protokoll, in the layout of design/layout.md.

- [x] 3.1 Data model
  - [x] `Worksheet`: family, scenario text, parts a), b), c), stations, Weiterdenken
  - [x] `Station`: kind, title, question, check, three hints, info cards, what it builds on, devices
  - [x] Station state: open, locked or solved; tries, hints used, last answer
  - [x] Replaces `Lesson` and `Task`
- [x] 3.2 Layout
  - [x] Thin top bar: "Lektionen" menu, settings
  - [x] Worksheet header: title, one-line intro, "Gegeben", "Neue Aufgabe", "Infokarten"
  - [x] Left column, sticky: task card, figure, caption
  - [x] Right column: part headings, station cards
  - [x] Narrow layout stacked, with "Zum Schaltbild" links
- [x] 3.3 Station card
  - [x] Number, title, badge: offen, gesperrt (with the reason), gelöst ✓
  - [x] Question in muted text, the inputs, one feedback box, hidden when empty
  - [x] Touch targets ≥ 44 px
- [x] 3.4 Locks and devices
  - [x] A station unlocks when the ones it builds on are solved
  - [x] A station not offered on the device is replaced, or skipped with "Nur auf größerem
        Bildschirm"; the worksheet is never blocked
- [x] 3.5 Hints
  - [x] Three stages: thought prompt → hint → approach, "Tipp n von 3"
  - [x] The solution after 3 hints or 3 wrong tries
  - [x] Each hint can link its info card
- [x] 3.6 Info card overlay
  - [x] Card list left, card right; stacked on a phone
  - [x] Formulas in KaTeX, figures from 2.4
  - [x] Opened from hints, station texts, frame labels and the header
- [x] 3.7 Figure caption: each station says what the figure expects now
- [x] 3.8 Protokoll
  - [x] Working time; intermediate results checked and how many right
  - [x] A row per station: status, wrong tries, tips used
  - [x] "Protokoll kopieren" as text; "Neue Aufgabe"
- [x] 3.9 Weiterdenken section after the stations
- [x] 3.10 The Kirchhoff lesson ported to the worksheet model

## M4 First station kinds

Needs M3. Done when B1, B4, B5, B6, B8 can be built from these stations alone. Each station comes
with its check, en/de texts and tests.

- [x] 4.1 A10 Value with unit
  - [x] Number and unit, any prefix, decimal comma or point
  - [x] Diagnosis: no unit
  - [x] Diagnosis: wrong quantity (dimension)
  - [x] Diagnosis: right magnitude, wrong sign (check your arrows)
  - [x] Diagnosis: off by a factor 1000 (prefix)
  - [x] Diagnosis: rounded too coarsely
  - [x] Diagnosis: swapped with another quantity asked for
  - [x] A test per diagnosis
- [x] 4.2 A11 Own intermediate result: any quantity of the solved circuit
- [x] 4.3 A1 Choose the model
  - [x] 2–4 options drawn with 2.4
  - [x] The choice fills the "?" frame in the figure
- [x] 4.4 A5 Assign given values: values from the text to quantities of the figure
- [x] 4.5 A6 Concept question: single or multiple choice, an explanation per wrong option
- [x] 4.6 A7 Tendency ↑ ↓ =
  - [x] Both circuits solved, compared per quantity
  - [x] The figure then shows the change live
- [x] 4.7 A14 Unit conversion and estimate: value within a factor
- [ ] 4.8 A22 Think further: a variation answered as A6, A7 or A10

## M5 Generated tasks and the first families

Needs M4. Done when "Neue Aufgabe" draws a new task, the seed in the URL reproduces it, and B6, B1,
B4, B5, B8 are worksheets.

- [ ] 5.1 Generator core
  - [ ] Seeded random numbers; the seed in the URL
  - [ ] Value ranges; E12/E24 resistors, real battery voltages
  - [ ] Values that come out sensibly; exact results from Quantus
  - [ ] Test: the same seed gives the same task
- [ ] 5.2 Circuit generator
  - [ ] Series, parallel, mixed networks of growing size
  - [ ] Layout that leaves room for frames
- [ ] 5.3 "Gegeben" variants, random or chosen in the header
- [ ] 5.4 B6 Real sources (the example worksheet)
  - [ ] Scenarios: motorhome battery, tool battery, car battery, 9 V block, e-bike; batteries in
        series and in parallel; load matching and efficiency
  - [ ] Gegeben variants: open-circuit voltage, terminal voltage, current, …
  - [ ] Worksheet: A1, A5, A6, A10, A11, A22 (A2 and A8 follow in 6.9)
  - [ ] Info cards: real source, open circuit and short circuit, power
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 5.5 B1 Ohm's law and power
  - [ ] Scenarios: torch, heating wire, toaster, USB charger, phone charger
  - [ ] Gegeben variants
  - [ ] Worksheet: A5, A7, A10, A14
  - [ ] Info cards: U, I, R; Ohm's law; units and prefixes
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 5.6 B4 Series
  - [ ] Scenarios: fairy lights, LED with series resistor (fixed drop), two heating stages, …
  - [ ] Gegeben variants
  - [ ] Worksheet: A7, A10 (A2 after M6, A15 after M9)
  - [ ] Info cards: series connection
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 5.7 B5 Parallel
  - [ ] Scenarios: sockets of a room and the fuse, car lights, bulbs in a house, …
  - [ ] Gegeben variants
  - [ ] Worksheet: A7, A10 (A17 after M7, A21 after M9)
  - [ ] Info cards: parallel connection
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 5.8 B8 Voltage and current divider
  - [ ] Scenarios: volume potentiometer, sensor with NTC or LDR, loaded divider, level shifting
  - [ ] Gegeben variants
  - [ ] Worksheet: A1, A7, A10 (A15, A19 after M9)
  - [ ] Info cards: divider, loaded divider
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 5.9 The "Lektionen" menu lists the families

## M6 Drawing it yourself: arrows, junctions, loops

Needs M5. Done when, with an aid off, the learner draws it on the circuit and the app checks it.

- [ ] 6.1 (Q) The learner's conventions in `KirchhoffRequest`
  - [ ] Reference directions per part (current and voltage)
  - [ ] Learner loops (members and turn)
  - [ ] Response: equations in those conventions; whether the loops are independent and enough;
        which junction is redundant
  - [ ] Tests; submodule bump
- [ ] 6.2 The overlay draws the learner's marks in the Quantus look; a wrong one turns red after a check
- [ ] 6.3 A2 Draw arrows
  - [ ] Tap a part, a wire or the gap between two wires; again flips, a third time removes
  - [ ] Current arrows copper, voltage arrows blue
  - [ ] Checked for one reference system (Verbraucher-/Erzeugerzählpfeilsystem); a
        "random direction" variant
  - [ ] Voltage arrows between a frame's terminals
- [ ] 6.4 A3 Mark junctions: tap and name; missing or extra ones pointed out; redundant ones accepted
- [ ] 6.5 A4 Draw loops: tap inside a mesh, again reverses; count and independence checked
- [ ] 6.6 A8 Signs in an equation: + or − per term, against the learner's own arrows
- [ ] 6.7 The aids in the settings decide which of these stations appear
- [ ] 6.8 B10 Kirchhoff's rules (replaces the first lesson)
  - [ ] Scenarios: jump-starting a car, solar panel charging a battery with a load, two chargers
        in parallel, …
  - [ ] Gegeben variants
  - [ ] Worksheet: A3, A4, A2, A8, A10 (A9, A12, A13 after M7)
  - [ ] Info cards: junction rule, loop rule, reference arrow systems
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 6.9 B6 gets A2 and A8

## M7 Equations and networks

Needs M6. Done when typed equations are checked and B7, B11 are worksheets.

- [ ] 7.1 (Q) Equation check
  - [ ] Equivalent to one that holds, up to a factor, a sign, the order and the dropped junction
  - [ ] A `check_equation` command; its match arm in `engine/src/lib.rs`
- [ ] 7.2 A9 Write the equation (MathLive), feedback naming the term that is off
- [ ] 7.3 A12 Fill in the table: U, I, P per part, A10 diagnoses per cell
- [ ] 7.4 A13 Power balance
- [ ] 7.5 A16 Reduce step by step: series and parallel merges, star–delta
- [ ] 7.6 A17 Find the fault
- [ ] 7.7 B10 gets A9, A12, A13
- [ ] 7.8 B7 Mixed networks and equivalent resistance
  - [ ] Scenarios: networks of growing size, bridges, ladder networks, …
  - [ ] Gegeben variants
  - [ ] Worksheet: A16, A10, A12
  - [ ] Info cards: equivalent resistance, star–delta
  - [ ] Phone check (A16 only on networks small enough to tap)
  - [ ] Generator tests
- [ ] 7.9 B11 Wheatstone bridge
  - [ ] Scenarios: strain gauge, temperature sensor, balancing a bridge, …
  - [ ] Gegeben variants
  - [ ] Worksheet: A7, A10 (A19 after M9)
  - [ ] Info cards: bridge
  - [ ] Phone check
  - [ ] Generator tests

## M8 Progress

Needs M5; grows with every family. Done when progress survives a reload and leads the learner on.

- [ ] 8.1 Progress per station and worksheet in local storage, with a format version
- [ ] 8.2 Export and import as a file
- [ ] 8.3 The family dependencies (design/exercise-types.md § D) in code; a family is offered once
      the ones it builds on are done
- [ ] 8.4 A learning path: what comes next, what to repeat; tasks missed come back later
- [ ] 8.5 "Gemischte Übung": stations drawn from the families done
- [ ] 8.6 Teacher links: a URL that fixes lesson, seed and aids (e.g. all off for a test)

## M9 Working with the circuit

Needs M7. Done when the learner builds, varies and reads circuits, and B2, B3, B12, B22 are worksheets.

- [ ] 9.1 A15 Build the circuit: the full editor in a larger view, the spec checked by Quantus;
      replaced by A1 on a phone
- [ ] 9.2 A19 Explore with a slider, with a plot from the Quantus analysis mode
- [ ] 9.3 A20 Read a graph; sketch one (desktop and tablet only, replaced by A1 on a phone)
- [ ] 9.4 A21 Choose a component: E-series, power ratings, fuses, cable cross-sections
- [ ] 9.5 A23 Order the steps of a method
- [ ] 9.6 (Q) Thévenin and Norton between two terminals
- [ ] 9.7 The earlier families get their A15, A19, A21 stations (B4, B5, B8, B11)
- [ ] 9.8 B2 Energy and cost
  - [ ] Scenarios: kettle, standby over a year, e-car charge, solar panel yield
  - [ ] Gegeben variants
  - [ ] Worksheet: A10, A14, A21
  - [ ] Info cards: energy, kWh and cost
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 9.9 B3 Line resistance and voltage drop
  - [ ] Scenarios: extension reel, garden pump at 50 m, car cable, copper vs aluminium, warm vs cold
  - [ ] Gegeben variants
  - [ ] Worksheet: A1, A10, A19, A21 (Quantus materials, temperature coefficient)
  - [ ] Info cards: specific resistance, temperature coefficient
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 9.10 B12 Equivalent source and superposition
  - [ ] Scenarios: Thévenin/Norton of a sensor circuit, superposition with two sources, …
  - [ ] Gegeben variants
  - [ ] Worksheet: A1 (a closed frame asks what replaces it), A9, A10, A23
  - [ ] Info cards: Thévenin, Norton, superposition
  - [ ] Phone check
  - [ ] Generator tests
- [ ] 9.11 B22 Fuses and protection (body current only as orders of magnitude, no instructions for live work)
  - [ ] Scenarios: why the fuse trips, cable vs fuse rating, RCD principle
  - [ ] Gegeben variants
  - [ ] Worksheet: A6, A21, A10
  - [ ] Info cards: fuse, RCD
  - [ ] Phone check
  - [ ] Generator tests

## M10 Exam tasks

Needs M8, M9. Done when the Wohnmobil exam runs in exam mode with carried results
(design/exercise-types.md § E).

- [ ] 10.1 Exam task model: a scenario with parts a), b), c) … drawn from the families' stations;
      later parts use earlier results
- [ ] 10.2 Carried results (Folgefehler): a later part checked against the learner's own wrong
      earlier value, and the feedback says so
- [ ] 10.3 Exam mode: aids and hints off, no locks, points per part in the Protokoll
- [ ] 10.4 Unlocked by the family dependencies, or at once from a teacher link
- [ ] 10.5 Wohnmobil (B6, B3, B5, B22, B2, B10)
- [ ] 10.6 Werkstatt
- [ ] 10.7 Fahrrad
- [ ] 10.8 Smart Home (after M11)

## M11 Digital

Needs M3. Done when B19–B21 are worksheets on the Quantus logic editor and Basis-N.

- [ ] 11.1 A25 Logic tasks: truth table, KV map, gate circuit
- [ ] 11.2 A26 Number systems: bases, two's complement, IEEE 754
- [ ] 11.3 B21 Number systems
  - [ ] Scenarios: sensor values in hex, two's complement temperature, float precision
  - [ ] Worksheet, info cards, phone check, generator tests
- [ ] 11.4 B19 Gates and truth tables
  - [ ] Scenarios: alarm system, staircase light, majority vote
  - [ ] Worksheet, info cards, phone check, generator tests
- [ ] 11.5 B20 Simplifying
  - [ ] Scenarios: seven-segment segment, vending machine
  - [ ] Worksheet, info cards, phone check, generator tests

## M12 Beyond DC resistors

One family at a time, the engine work in Quantus first. Each family then follows the family checklist.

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

## M13 Knowledge, look and reach

Alongside the rest; finished last.

- [ ] 13.1 Info cards: the card index complete, every card linked from somewhere
- [ ] 13.2 Glossary in both languages, linked to the Quantus library search where it fits
- [ ] 13.3 Phone
  - [ ] The figure pinch-zoomed and panned
  - [ ] Tapping stations checked on real phones
  - [ ] Decide whether A15 is offered on tablets
- [ ] 13.4 Load the engine lazily, split the bundle
- [ ] 13.5 Offline as a PWA
- [ ] 13.6 A browser test of one worksheet in CI
- [ ] 13.7 Repo visibility: GitHub Pages needs a paid plan for private repos; otherwise stay public
