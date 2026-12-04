# Plan

Where Quantus Learning goes. The worksheet "Reale Spannungsquelle" (example.html, not in the
repo) shows the kind of exercise; this app goes beyond it: every circuit is a real Quantus circuit,
every number and equation is checked by the Quantus engine, and tasks are generated, not written out.

The exercise catalogue is [design/exercise-types.md](design/exercise-types.md) (station kinds A1–A28,
task families B1–B22); the page is [design/layout.md](design/layout.md). The move to several
subjects, content packs and self-hosting is planned in [PLATFORM.md](PLATFORM.md).

Engine features (checking equations, learner-chosen loops, comparing circuits, …) go into
`quantus-core` in the Quantus repo first; this repo adds only UI and storage.

**How to read it.** Only the work still open; finished milestones are in the git history (their
commits start with the step number, e.g. "9.11 B22 …"). Milestones keep their numbers and are
listed in the order they are built. Every step and substep is a checkbox; a substep is about one
commit, a step is ticked when all its substeps are. **(Q)** marks work in the Quantus repo,
followed by a submodule bump here.

**Family checklist.** Every task family (B…) is done when these hold; they are written out under
each family so each can be ticked on its own:
scenarios (at least 4, with value ranges, en/de), "Gegeben" variants (2–3), the worksheet (parts,
stations, hints, Weiterdenken), its info cards, the phone check (which stations are replaced or
skipped), generator tests (a sample of seeds all solve, answers in range).

**Done so far.** M0 skeleton, M1 groundwork, M2 the embedded Quantus editor, M3 the worksheet frame,
M4 the first station kinds, M5 generated tasks (B1, B4, B5, B6, B8), M6 the learner's arrows,
junctions and loops (A2, A3, A4, A8; B10, B6's arrows), M7 equations and networks (A9, A12, A13,
A16, A17; B7, B11), M8 progress, M9 working with the circuit (A15, A19–A21, A23; B2, B3, B12, B22), M17 the start page as a map
of the topics, with optional stars, level and badges; in game mode that map is a world drawn from
a seed of the lessons (islands, trail or circuit board per subject, design/layout.md § The start
page as a world map).

---

## M14 Difficulty levels: the learner reads, names and draws

Needs M6. Done when one setting runs from "I click through" to "I draw it myself": on the higher
levels the learner takes the values from the text and writes them down, names what is asked, and
draws, names and frames the circuit, and the worksheet goes on in the learner's own names and
drawing.

Today A5 "What is given?" lists the values and asks for a symbol each, and the figure is always
there: the learner never pulls the values out of the text, never draws a circuit, never says which
parts are which real component.

**The levels.** The aid toggles of today stay under "Anpassen" and override the aids of a level.

| Level | Aids drawn | Gegeben, Gesucht | Figure | Hints, locks |
|---|---|---|---|---|
| 1 Geführt | all | A5 chips, no Gesucht | given | yes |
| 2 Selbst rechnen | none | typed | given | yes |
| 3 Selbst zeichnen | none | typed | the learner draws, names and frames it first | yes |
| 4 Prüfung | none | typed | as 3 | no hints, no locks, no solution |

**Rules.**
- Typed lines are Quantus math fields (MathLive): `\frac`, `\sqrt`, indices format as they are
  typed. A line `U_q = 10\,V` is split at `=`: the name is the app's to check, the value is read
  by Quantus `evaluate` (value, unit, dimension). `define_variable` is not used: Quantus names
  need an index, and `I`, `U`, `R` have none.
- Names: each quantity has the names it may take, the figure's first (`U_q`, `U_0`). Another index
  is a **warning**, not an error: the answer counts and the learner's name is used from then on, in
  station texts, equations and the figure. A letter that does not fit the unit (`I = 10 V`) or a
  name used twice is an error.
- The same for parts the learner names on level 3: a name that does not fit its kind (a resistor
  `U_x`) is a warning, one used twice an error.
- Arrows, junctions and loops (A2, A3, A4) are asked only where Kirchhoff's rules are needed to
  finish the task (B10, B6's loop, networks that need them), never on a sheet like B1; the level
  decides whether the editor or the learner draws them.

- [x] 14.1 Docs: design/exercise-types.md gets the levels (§ C Difficulty), A5 typed, A27 Draw the
      circuit from the text, A28 What is asked, and the rule for A2–A4
- [x] 14.2 Levels
  - [x] `level` (1–4) and `custom` aids in `src/settings.ts`; `aidsOf`; saved aids migrate (all on
        → 1, all off → 2, else 2 with custom); tests
  - [x] `forLevel` in `src/worksheet/state.ts` replaces `withAids`: A2–A4 as today, A5 chips or
        typed, Gesucht and A27 only from the levels that have them; tests
  - [x] Settings panel: the levels with a line each, the toggles under "Anpassen"
  - [x] `level=` in routes and teacher links
  - [x] Level 4: no hints, no locks, no solution offered
- [x] 14.3 Warnings: a right answer may carry warnings; an amber note in the station card; counted
      in the Protokoll
- [x] 14.4 A5 typed "Gegeben"
  - [x] ~~`define_variable` match arm~~: not needed, the lines are read with `evaluate` (see the rules)
  - [x] Accepted names per quantity (`Named.names`)
  - [x] The check: each line matched to a value of the text by the engine (10 000 mV counts as
        10 V); errors: a value missing (how many, not which), a value not in the text or worked
        out, letter and unit apart, a name twice, a line unreadable (marked); warning: another
        index; tests per case
  - [x] Input: math-field lines, Enter adds one, Backspace in an empty one removes it
  - [x] The learner's names: kept with the sheet's progress (in the right verdict of the station that
        took them, so the format stays); `\sym{key}` in station texts shows them
  - [x] Equations (A9) read the learner's names: they join the check's definitions
  - [x] B1 and B6 move to it
- [x] 14.5 A28 "Gesucht"
  - [x] Check: the quantities asked, as symbols (`I`, `I = ?`); missing is an error, extra or
        another index a warning; tests
  - [x] Input (the same lines); its names join the learner's names
  - [x] B1 and B6; the calculations of part a) come after it
- [x] 14.6 (Q) Drawing checked by Quantus
  - [x] `compare_circuits(reference, learner)`: wires to nodes, parts matched by kind and value;
        the mapping of the learner's parts, or the first difference (part missing, extra part,
        wrong connection, wrong value); tests
  - [x] A part's name editable in the editor, kept unique (if it is not yet)
  - [x] Submodule bump; match arm in `engine/src/lib.rs`, with a test
- [x] 14.7 A27 Draw the circuit from the text (level 3 and 4)
  - [x] Station first on the sheet; the figure hidden until it is solved
  - [x] The editor empty, the family's palette, the scenario's real components as frame labels
  - [x] Check: the circuit by 14.6, each frame with the right members and label; part names as in
        the rules; tests
  - [x] `renameParts(worksheet, mapping)`: every part a check refers to, renamed to the learner's;
        a test per check kind
  - [x] The learner's drawing becomes the figure; their part names join the learner's names
  - [x] Phone and tablet: replaced by today's figure with A1 where the editor is not offered
- [x] 14.8 Every family gets typed Gegeben, Gesucht and A27, with generator tests that the expected
      lines and a reshuffled, renamed copy of the circuit check as right
  - [x] B2 Energy and cost
  - [x] B3 Line resistance
  - [x] B4 Series
  - [x] B5 Parallel
  - [x] B7 Mixed networks
  - [x] B8 Divider
  - [x] B10 Kirchhoff
  - [x] B11 Bridge
  - [x] B12 Equivalent source
  - [x] B22 Fuses
- [ ] 14.9 A27 with devices given by operating values (U and P, U and I, a meter): the learner
      draws them without working out R first
  - [x] Quantus: a resistor by its rating ($R = U_N^2/P_N$), in core and the editor's inspector
  - [x] Quantus: `compare_circuits` takes open parts, drawn without a value or with the right one
  - [x] Submodule bump
  - [x] B2, B5, B22: a rating-plate device is a resistor by its rating; a measured one is open
  - [x] A27 sends the open parts; a right drawing's open parts take the sheet's value in the figure;
        generator tests draw them without a value
  - [x] A27's hint names the rating plate
  - [x] A test for every family, variant and exam part: every value drawn is one the text gives,
        every other part is open
  - [x] What it found: B1 by rating plate or U and I, B3's load by its rating, B4 by current or a
        voltmeter, B8 by the output voltage, B10 by U_AB, the exam's e) load from b)
  - [x] The A27 question says a part the text gives no value for is drawn without one
  - [ ] Checked in the browser: B2 by rating plate and by current at level 3
  - [ ] Checked in the browser at level 3: B1 "voltage and current", B4 "current", B8 "output",
        B10 "terminal voltage", each drawn with the open part blank
- [ ] 14.10 Checked in the browser on B1 and B6 at every level
- [ ] 14.11 Marks drawn with tools on the figure, at any time and on every level: a toolbar above
      it (Current I, Voltage U, Junction, Loop); a kind the learner draws replaces the editor's aid
  - [x] A stroke sets or removes a mark: a drag along a part its arrow, between two points a
        voltage (a frame's terminals name it), a click a junction, a circle in a mesh its loop
  - [x] The figure takes the drag while a tool is chosen and shows the stroke
  - [x] The toolbar; a station's tool chosen when it comes up; texts of A2, A3, A4 say how to draw
  - [x] Checked in the browser on B10: every tool draws, a click removes, no errors
  - [x] Offered on level 1 too: the learner's marks of a kind replace the editor's
  - [x] A click on a mark takes it away with any tool; an eraser takes away what it passes over
  - [x] The tools in the A27 editor too, while the circuit is drawn; its marks carry to the figure
  - [ ] The figure keeps its scale while marks are drawn (it fits again when a label is added)
  - [ ] Checked by touch on a real phone

## M15 Worksheet layout: the circuit as the workspace

Done when the figure is always in view at any window size, the page uses the whole width, the
stations take little room until they are worked on, and drawing happens in the figure, not in a
dialog ([design/layout.md](design/layout.md)).

- [x] 15.1 Full width: no max width, 20 px at the sides; the stations column 510 px, narrower below
      a 1280 px window
- [x] 15.2 The figure always in view: under the header the two columns fill the window, the left
      one holds the task card, the figure filling the rest and the caption; only the stations scroll
- [x] 15.3 The parts carry their sub-task text; the task card holds the scenario only
  - [x] `Part` gets its sub-task text, `Worksheet.tasks` goes; every generator and exam moved over
  - [x] Shown under each part's heading
- [x] 15.4 Stations as an accordion: one open at a time, the current one by itself; closed ones a
      line with number, title and status (the result and ✓ when solved, the reason when locked)
- [x] 15.5 Editing in place: the A15 build editor and the A27 draw editor in the figure's place,
      with their heading and "Fertig" above, instead of dialogs (the marks tools were already there)
  - [x] A slot in the left column: an editor shown there hides the figure, framed in copper and
        tinted; a dialog where there is no figure
  - [x] A15 in place
  - [x] A27 in place
- [x] 15.6 Phone: the figure pinned on top, the task card folded to one line, the tools in one row
      above the figure, the stations scrolling below; the "Zum Schaltbild" links go
- [x] 15.7 Checked in the browser on B6, B10 and the Wohnmobil exam, wide (1440, 1024 × 700) and
      phone-sized (390); the header in one row, the figure at least 200 px high, the column scrolling
      on a very short window
- [ ] 15.8 One editor on the left, its mode following the station: view (read-only, zoom and pan),
      marks (the tools), build and draw (A15, A27 in its place, 15.5), and trying things out
  - [x] View: the figure with its zoom controls (−, %, +, Fit, full screen) and wheel zoom; fitted
        again when its frame changes size or the drawing changes
  - [x] Checked: marks drawn while zoomed land where they are drawn
  - [ ] **(Q)** Touch: pinch to zoom and two fingers to pan a read-only figure
  - [ ] **(Q)** "Fitted until zoomed": fitted again whenever the drawing or its labels move, until
        the learner zooms; replaces the fit asked again after 300 ms in `LearnCircuit`
- [x] 15.9 Ausprobieren: a switch above the figure makes it editable on a copy of the circuit
  - [x] Values and parts changed, parts taken out, the values at the parts shown; the task untouched
  - [x] "Zurücksetzen" and leaving it bring the task's circuit back; checks are always against it
  - [x] Not on the exam level, where it would give the answers away; elsewhere once the parts are
        solved or with the working on

## M16 Einführung: how to work with Quantus Learning

Done when a newcomer learns every interaction by doing it once, on short worksheets with trivial
physics (design/exercise-types.md § G), and a short clip shows each gesture that text explains
badly, in the tutorial and in the first hint of the same station kind everywhere.

The lessons are real worksheets (family T): their stations, checks, hints and progress are the
ones every family uses, so they stay right as the page changes. They are listed above the
families, suggested first to a learner with no progress, and never a prerequisite.

- [x] 16.1 The Einführung
  - [x] `INTRODUCTION` lessons beside `WORKSHEETS`, never in the dependencies or the Gemischte Übung;
        the generic worksheet tests run on them too
  - [x] A section "Einführung" above the path in the lesson list and the menu; the path
        suggests T1 while nothing is done
  - [x] The Welcome dialog: "Mit der Einführung beginnen"
- [x] 16.2 T1 Erste Schritte: task card, figure, stations and locks, a choice, a value with unit
      and prefix, hints and the solution, the Protokoll, Neue Aufgabe and Gegeben (A6, A10, A14)
- [x] 16.3 T2 Formeln eintippen: Gegeben and Gesucht lines, indices, `\frac`, an equation, an own
      intermediate result (A5 typed, A28, A9, A11)
- [x] 16.4 T3 Im Schaltbild zeichnen: current and voltage arrows, junctions, loops, their signs,
      removing and the eraser, zoom and fit (A2, A3, A4, A8)
- [x] 16.5 T4 Mit der Schaltung arbeiten: reduce, find the fault, a slider, je–desto,
      Ausprobieren (A16, A17, A19, A7)
- [x] 16.6 T5 Eine Schaltung zeichnen: palette, wires, values, an open part, names, a frame with
      its label (A27); on larger screens only
- [x] 16.7 "Hilfe" in the header: the Einführung, the levels and Anpassen, links with a seed,
      exam mode and Folgefehler, where progress is kept
- [ ] 16.8 Clips "Zeig mir, wie"
  - [x] The player: a station's clips beside its tips, muted loops by language and theme, a
        line of text beside each, still under reduced motion; every family, not on the exam level
  - [x] `npm run clips`: a Playwright script records each gesture on a tutorial at a fixed seed
        to `public/clips/` (VP9 from Chrome's screencast), failing when it no longer solves its
        station
  - [x] Value with unit, Gegeben lines, equation, current and voltage arrows, junctions, loops,
        reduce, fault, slider (1.1 MB)
  - [ ] Eraser, Ausprobieren, zoom, and drawing a circuit in the A27 editor
- [x] 16.10 Spotlights: while a station of the Einführung is open, a rectangle around the parts of
      the page it is about, and an arrow from a short text to each; they follow the page and let
      clicks through, and each is put away by clicking its text, frame or arrow
  - [x] The overlay, from places named by key (`check`, `tips`, `tool-current`, `zoom`, …) mapped
        to the page in one file, so the Quantus editor stays as it is
  - [x] T1–T5 point at what each station is about
- [ ] 16.9 Checked in the browser: T1–T5 at level 1 and 3, wide and phone-sized

## M18 The lessons in a sound order: the circuit first, one topic each

Done when the electrical lessons start from the circuit itself, each practises one topic, they
build on each other in the order a textbook would, and no sheet teaches something wrong.

- [x] 18.1 B4 seat heater: the fuse holds on the high stage
- [x] 18.2 B8 level shifter: the output stays at or below 3.3 V
- [x] 18.3 B11 measures an unknown resistor: R₂ read at balance, R₄ asked
- [x] 18.4 B11: R₂ is adjustable in every scenario's text, as the stations say
- [x] 18.5 B12: two chargers feed a resistive load, not a battery as a resistor
- [x] 18.6 B7: a plain series/parallel network in place of the star–delta bridge
- [x] 18.7 Part a) always opens with Gegeben and Gesucht (B6, B8); B22's own result in its calculation
- [x] 18.8 Variants named for what they ask (B12; B11 came with 18.3)
- [x] 18.9 Order: B3 after B4, B22 after B5 and B3, B8 after B5; BUILDS_ON and the catalogue; parallel after series, only the nearest prerequisites named, so the map has no crossing lines
- [x] 18.10 B1 only U, I and R, on ohmic loads; power and its rating plate move to B2 "Leistung und Energie"
- [x] 18.11 B0 "Der Stromkreis": closed and open, the ideal wire, one potential per node, short
      circuit, where meters go; first on the path, B1 builds on it
- [ ] 18.12 Star–delta (the five-resistor bridge) as a sheet of its own after B10, with its info card

## M10 Exam tasks

Needs M8, M9, M14. Done when the Wohnmobil exam runs in exam mode with carried results
(design/exercise-types.md § E).

**How it is built.** An exam is a scenario told once and parts a), b), c) …, each a family's
worksheet made in that scenario (the family's own stations, a few kept by id, with its own circuit
and figure). The families take the exam's scenario and the values that run through it, and a
quantity carried from an earlier part instead of a value of the text. The exam page shows the
story, a tab per part with the part's worksheet, and the exam's Protokoll with the points.

- [x] 10.1 Exam task model
  - [x] `Exam`, `ExamPart`, `Carry`, `ExamGenerator`; `examSheet(worksheet, keep)`: a family's
        worksheet with only the stations kept, the models that complete its figure, and no locks
        on stations left out; tests
  - [x] The exam page: the story, a tab per part with its worksheet, progress kept per part
  - [x] `#/exam/<id>?seed=…` in routes and the teacher's link
- [x] 10.2 Carried results (Folgefehler)
  - [x] `carriedChanges`: the learner's own wrong earlier answers, as changes to a later part's
        circuit; tests
  - [x] The value check: wrong against the task, right against the circuit with the learner's
        earlier results, is right and says so ("mit deinem Ergebnis aus a)"); tests
  - [x] The exam page passes the carried changes, in the learner's part names once drawn; a
        carried part is open in A27
- [x] 10.3 Exam mode
  - [x] Practice (the learner's level) or exam (level 4), chosen on the exam page and in the link
  - [x] Points: 2 for a station right the first time, 1 when right later, a carried result
        counts; per part in the tabs and in the exam's Protokoll (copied as text too); tests
- [x] 10.4 Unlocked by the families the exam uses (§ D), or at once from a teacher link; exams
      listed under the lessons; tests
- [ ] 10.5 Wohnmobil (B6, B3, B5, B2, B10)
  - [x] B6, B3, B5, B2, B10 take a scenario and values from outside (`…Sheet` beside `make…`)
  - [x] Scenarios "Wohnmobil" where a family has none: B3 the cable to the fridge, B5 fridge,
        lights and pump with the 15 A fuse, B2 the night on the battery (how long it lasts, its store in Wh: Quantus has no Ah),
        B10 the solar panel charging while the fridge runs
  - [x] B3 and B10 take the fridge and the battery's inner resistance carried from a)
  - [x] The exam: a) the battery from two measurements, b) the drop on the 5 m cable, c) total
        current and the fuse, d) the night on the battery, e) Kirchhoff with the solar panel;
        generator tests (every part solves, given values in the text, carried results check)
  - [ ] Checked in the browser, practice and exam mode
- [x] 10.8 One continuous circuit (after a first run through the Wohnmobil)
  - [x] A cable's cores are resistors of ρ·l/A everywhere: figure, solution and drawing alike;
        the slider sets them by a template
  - [x] The figure shows only the marks the learner drew or the sheet gives, never the engine's
        for what no station asks
  - [x] a) measures the battery with the roof fan, so the fridge is only the one of b)
  - [x] b) the fridge from its rating on its cable, fed by the real battery of a) (Rᵢ carried)
  - [x] e) the fridge of b) on its cable and the battery of a); the learner marks junctions,
        loops and arrows first
  - [x] A part's drawing starts from the earlier part's it goes on from (b from a, e from b);
        tests
- [ ] 10.6 Werkstatt (B6, B3, B8): the tool battery, the extension reel, the loaded divider of a sensor
- [ ] 10.7 Fahrrad (needs B17 for the LED lights, M12.5)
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

## M13 Knowledge, look and reach

Alongside the rest; finished last.

- [ ] 13.1 Info cards: the card index complete, every card linked from somewhere
- [ ] 13.2 Glossary in both languages, linked to the Quantus library search where it fits
- [ ] 13.3 Phone
  - [ ] The figure pinch-zoomed and panned
  - [ ] Tapping stations checked on real phones
  - [ ] Decide whether A15 and A27 are offered on tablets
- [ ] 13.4 Load the engine lazily, split the bundle
- [ ] 13.5 Offline as a PWA
- [ ] 13.6 A browser test of one worksheet in CI
- [ ] 13.7 Repo visibility: GitHub Pages needs a paid plan for private repos; otherwise stay public
