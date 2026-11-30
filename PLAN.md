# Plan

Where Quantus Learning goes. The worksheet "Reale Spannungsquelle" (example.html, not in the
repo) shows the kind of exercise; this app goes beyond it: every circuit is a real Quantus circuit,
every number and equation is checked by the Quantus engine, and tasks are generated, not written out.

The exercise catalogue is [design/exercise-types.md](design/exercise-types.md) (station kinds A1–A26,
task families B1–B22, the order of building); the page is [design/layout.md](design/layout.md).

Engine features (checking equations, learner-chosen loops, …) go into `quantus-core` in the Quantus
repo first; this repo adds only UI and storage.

## 0. Skeleton

- [x] Repo, Quantus as submodule, GitHub Pages workflow
- [x] `quantus-core` as WebAssembly behind the desktop's command names; Quantus's `api.ts`, circuit
      editor, Kirchhoff overlay and working used unchanged
- [x] Settings in local storage: language, theme, and the aids the editor draws (junctions, current
      arrows, voltage arrows, loops, working)
- [x] One lesson (Kirchhoff's rules) with value-and-unit tasks checked by the engine
- [x] Start dialog on the first visit, again from "About": no guarantee of correctness, link to
      Quantus on GitHub, made with the help of AI; shown again when `WELCOME_VERSION` is raised
- [x] Footer "Powered by Quantus" with the submodule's version, linking quantus.tobifrosch.dev

## 1. Worksheets: stations, hints, feedback

A lesson is a worksheet of stations, done in order; a station unlocks when the one before is solved.

- [ ] The worksheet layout of design/layout.md: header with "Gegeben", "Neue Aufgabe", "Infokarten";
      task card and figure sticky on the left, stations on the right; Weiterdenken; Protokoll
- [ ] Quantus editor: embedded mode without palette, toolbar and status bar; taps on parts, wires,
      faces (in the Quantus repo)
- [ ] Component frames (design/layout.md § Component frames): a dashed, labelled frame around the
      parts that model one real device (Batterie = U_q + R_i), with terminals A, B; closed or open;
      a `Frame` element in the Quantus schematic model, drawn by the editor and `picture.tsx`

- [ ] Station kinds
  - [ ] Choice with pictures: e.g. which model is a real source (ideal source + R in series, …);
        options drawn by the Quantus editor (`picture.tsx`), not hand-made SVG
  - [ ] Value with unit: one field, any prefix, decimal comma or point
  - [ ] Equation: the learner types an equation (MathLive); Quantus checks it is equivalent to one
        that holds under the learner's own arrows, not to one fixed form
  - [ ] Signs: pick + or − per term of a given mesh/junction equation
  - [ ] Matching: rows to values or quantities (Zuordnung)
  - [ ] Table: fill in U, I, P per part
- [ ] Feedback that names the mistake: missing unit, wrong quantity, right magnitude but wrong sign
      (check your arrows), off by 1000 (prefix), rounded too coarsely, swapped quantities
- [ ] Hints in three stages (thought prompt → hint → approach), each linking its info card;
      the solution unlocks after 3 hints or 3 tries
- [ ] "Think further" questions after a worksheet: what happens with twice the current, a cold
      battery, a second load; answered by changing the circuit and watching Quantus recalculate

## 2. Drawing it yourself: the learner's arrows, junctions and loops

With an aid off, the learner draws it on the circuit and the app checks it.

- [ ] Arrows: tap a part, a wire or the area between two wires to place an arrow; tap again flips
      it, a third time removes it. Current arrows copper, voltage arrows blue
- [ ] Junctions: tap a node to mark it; missing or extra ones are pointed out
- [ ] Loops: tap inside a mesh to place a loop arrow, tap again turns it round
- [ ] Engine (quantus-core): `KirchhoffRequest` takes the learner's reference directions per part
      (current and voltage) and loops (members and turn); the response gives the equations in those
      conventions, says whether the loops are independent and enough, and which junction is redundant
- [ ] Engine: checking a typed equation against the expected set (equivalent up to a factor,
      a sign, and the dropped junction)
- [ ] The overlay then draws the learner's marks with the Quantus look; a wrong one turns red

## 3. Generated tasks

- [ ] Scenarios with value ranges (motorhome battery, tool battery, e-bike, 9 V block, …), as in the
      example, plus circuits that vary: series, parallel, mixed networks of growing size
- [ ] Task types per lesson ("given: open-circuit voltage, terminal voltage, current" …), random or chosen
- [ ] Values that come out nicely (E-series resistors, round voltages), exact answers from Quantus
- [ ] A seed in the URL: the same link gives the same task (homework, comparing answers)

## 3b. Exam tasks

Long real-life tasks over several families, as in exams (design/exercise-types.md § D, E).

- [ ] Families declare what they build on; a family is offered once those are done
- [ ] Exam task = scenario + parts drawn from families' stations; later parts use earlier results
- [ ] Carried results: a later part checked against the learner's own wrong earlier value
- [ ] Exam mode: aids and hints off, no locks, points per part in the Protokoll
- [ ] First exam task: Wohnmobil (B6, B3, B5, B22, B2, B10)

## 4. Knowledge

- [ ] Info cards: real source, open circuit and short circuit, reference arrow systems, junction
      rule, loop rule, power, units and prefixes; reachable from hints and a card index
- [ ] Glossary in both languages, linked to the Quantus library search where it fits

## 5. Curriculum

- [ ] Basics: U, I, R, Ohm's law, power, units and prefixes
- [ ] Series and parallel, equivalent resistance (Quantus's step-by-step reduction, star–delta)
- [ ] Voltage and current divider, loaded divider, potentiometer
- [ ] Real sources, open circuit, short circuit, matching (max. power)
- [ ] Kirchhoff's rules, branch-current method, mesh and node analysis
- [ ] Equivalent sources (Thévenin, Norton), superposition
- [ ] Capacitor and coil, RC/RL charging (needs engine support for transients)
- [ ] AC with complex numbers: impedance, phasors (Quantus's complex arithmetic)
- [ ] Digital: gates, truth tables, KV maps, on the Quantus logic editor

## 6. Progress

- [ ] Progress per station and lesson in local storage; export and import as a file
- [ ] A learning path: what comes next, what to repeat (tasks missed come back later)
- [ ] Teacher links: a URL that fixes lesson, task seed and aids (e.g. all off for a test)

## 7. Look and reach

- [ ] Own design, as in the example: paper and ink, copper currents, blue voltages, green/red
      test lamps; light and dark; Quantus themes stay for the editor
- [ ] Phone layout: task, circuit, stations stacked; the editor usable by touch
- [ ] Device classes (desktop, tablet, phone): stations that do not fit a device (building a
      circuit, sketching a graph) are replaced or skipped there, never blocking the worksheet
      (design/exercise-types.md § F)
- [ ] Texts in `locales/` files like Quantus, checked for completeness
- [ ] Load the engine lazily and split the bundle; offline as a PWA
- [ ] Tests: Vitest for the checks and generators, a browser test of a lesson in CI
- [ ] Private repo: GitHub Pages needs a paid plan for private repos; otherwise make it public
