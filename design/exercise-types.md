# Exercise types

What a learner can be asked to do, and on which topics. Two lists that combine freely:

- **A. Station kinds**: the building blocks of a worksheet, one interaction each.
- **B. Task families**: topics with everyday scenarios; each worksheet is a family plus a choice
  of stations, generated anew with every "Neue Aufgabe".

The worksheet "Reale Spannungsquelle" (example.html) is one family (B6) using stations A1, A2, A5,
A6, A8, A10, A11 and A22. The point of this list is that the same blocks carry every other topic.

**Engine status** per item: *now* means Quantus already computes what is needed; *core* names
what `quantus-core` (in the Quantus repo) still needs.

---

## A. Station kinds

### Understanding the circuit

| # | Station | The learner … | Checked by | Engine |
|---|---|---|---|---|
| A1 | **Choose the model** | picks one of 2–4 small schematics (ideal/real source, which equivalent circuit, which wiring); the choice then appears in the main figure | the option's id | now (pictures drawn by the Quantus editor) |
| A2 | **Draw arrows** | with the tool Current I or Voltage U above the figure, drags along a part or wire the way the arrow points, or from one point to another for a voltage between them; drawn the other way it turns, a click removes | every arrow present; directions consistent with one reference system (Verbraucher-/Erzeugerzählpfeilsystem); with "random direction" the learner has to check each one | core: reference directions per part and per terminal pair |
| A3 | **Mark junctions** | with the tool Junction, clicks the nodes that count as junctions (Knoten); a second click removes | set of nodes; redundant ones accepted | now (Kirchhoff junctions) |
| A4 | **Draw loops** | with the tool Loop, draws a circle in each mesh the way the loop turns; a click in the mesh removes | loops independent and enough (branches − nodes + 1) | core: learner loops in `KirchhoffRequest` |
| A5 | **Assign given values** | level 1: matches each value from the text ("11 A with the fridge on") to a quantity of the figure (I, U, U_q …); from level 2 types the Gegeben lines themselves, `U_q = 10\,V` each in a math field | level 1: the assignment; typed: each line matched to a value of the text by the engine (any prefix), a name per quantity (warning for another index, error for a letter that does not fit the unit or a name twice) | now (`define_variable` in a scratch session) |
| A6 | **Concept question** | answers a single- or multiple-choice question on why something holds | the options; each wrong option has its own explanation | now |
| A7 | **Tendency (je – desto)** | says for each quantity whether it rises, falls or stays (↑ ↓ =) when something changes | per quantity; then the figure shows the change live | now (solve both circuits, compare) |
| A8 | **Signs in an equation** | sets + or − for each term of a mesh or junction equation | against the learner's own arrows from A2 | core: equations in the learner's conventions |

### Calculating

| # | Station | The learner … | Checked by | Engine |
|---|---|---|---|---|
| A9 | **Write the equation** | types an equation (MathLive), e.g. a mesh rule or a formula solved for R_L | equivalent to one that holds, up to a factor and the order of terms; with `solvedFor` (rearranging a formula) right only with that symbol alone on one side | now (`check_equation`) |
| A10 | **Value with unit** | types a number and picks or types a unit, any prefix | ratio to the right value; diagnoses: no unit, wrong quantity, sign (arrows!), ×1000 (prefix), rounded too coarsely, two quantities swapped | now |
| A11 | **Own intermediate result** | picks any quantity of the circuit and checks the value they got on their own route | any quantity of the solved circuit | now |
| A12 | **Fill in the table** | fills U, I, P per part (Tabelle) | per cell, with the A10 diagnoses | now |
| A13 | **Power balance** | shows generated = consumed power | the sum | now (Kirchhoff power balance) |
| A14 | **Unit conversion and estimate** | converts (mA → A, Wh → J, kWh → €) or estimates the order of magnitude | value within a factor | now |

### Working with the circuit

| # | Station | The learner … | Checked by | Engine |
|---|---|---|---|---|
| A15 | **Build the circuit** | draws a circuit in the editor to a spec ("from 12 V make 5 V at 10 mA"; "two lamps, each switchable") | the spec, solved by Quantus; any circuit that meets it counts | now for DC; core for switches |
| A16 | **Reduce step by step** | selects two resistors in series or parallel and merges them, until one is left | each merge valid | now (Kirchhoff equivalent merges, star–delta) |
| A17 | **Find the fault** | taps the wrong part: ammeter in parallel, broken wire, wrong polarity, a resistor that does not match the measurements | the part | now (solve the circuit with each candidate fault) |
| A18 | **Place the meter** | puts a voltmeter or ammeter where it measures the asked quantity, then predicts the reading | position and reading | core: meter parts (ideal and with internal resistance) |
| A19 | **Explore with a slider** | moves a slider (R_L, U_q, temperature) and watches the figure and a plot, then answers | the follow-up station | now; plots from the Quantus analysis mode |
| A20 | **Read or sketch a graph** | reads a value from a characteristic curve, or drags points to sketch I(U), P(R_L), u_C(t) | values or the shape within tolerance | now for algebraic curves; core for transients |
| A21 | **Choose a component** | picks from a real list: E12 resistor, power rating, fuse, cable cross-section, battery | meets the requirement with margin | now (+ E-series and material tables in the app) |

### Around the worksheet

| # | Station | The learner … | Checked by | Engine |
|---|---|---|---|---|
| A22 | **Think further** (Weiterdenken) | answers a variation: twice the current, a cold battery, a second load, short circuit | as A6, A7 or A10 | now |
| A23 | **Order the steps** | puts the steps of a method in order (branch-current method, Thévenin) | the order; some swaps allowed | none |
| A24 | **Read a datasheet** | takes values from a datasheet excerpt (battery, LED, resistor) | as A5 | none |
| A25 | **Truth table** | fills the output cells (0, 1, –), on request the intermediate columns too | the function, row by row | now (Quantus logic mode) |
| A26 | **Number in a base** | writes a number in a base, word width and representation (unsigned, VB, 1K, 2K, Gray, BCD) | the value, by Basis-N | core: any base and width, VB, 1K, Gray, BCD |
| A27 | **Draw the circuit from the text** | draws the circuit the task describes in an empty editor with the family's palette, names the parts and frames the real components with their labels; the drawing then is the figure | the circuit (wires as nodes, parts by kind and value), each frame with its members and label; part names as in A5. A part carries only a value the text gives (a rating plate as its U_N and P_N); any other part is open, drawn without a value or with the right one, and a test holds every family to it | core: comparing two circuits |
| A28 | **What is asked** (Gesucht) | types the quantities asked as symbols (`I`, `I = ?`), one per line | each asked quantity there; missing is an error, extra or another index a warning | now |

### Digital

| # | Station | The learner … | Checked by | Engine |
|---|---|---|---|---|
| A29 | **Fill the KV map** | enters a function given as a table, terms or words into an empty KV map | the function | now |
| A30 | **KV blocks** | draws the blocks of 1s (or of 0s), a minimal set where asked | each block (size, shape, no 0 inside), the set (all 1s covered, none could grow, none redundant) | now (`checkBlocks`) |
| A31 | **Logic expression** | types an expression or a list of minterms or maxterms, of the form asked: any, DNF, KNF, canonical, minimal, NAND-only, NOR-only | equal to the function (a counterexample row if not), then the form | now; core: canonical, NAND-only, NOR-only as forms |
| A32 | **Terms** | lists implicants, the prime implicants, the essential ones or a cover | the set against the engine's | core: the learner's set |
| A33 | **Quine–McCluskey table** | fills the groups by number of 1s, the terms combined round by round, the ticks | each round against the engine's | core: the learner's table |
| A34 | **Build the gate circuit** | builds the function in the logic editor from a palette (e.g. NAND only), within a number of gates or levels | equal to the function, then the counts | now (Quantus logic editor) |
| A35 | **Bit row** | fills a row of bits: the carries or borrows, the result, the flags c and v | per bit, by Basis-N | core: the carry row and flags as data |

Every station shares: hints in three stages (thought prompt → hint → approach), each with a link to
its info card; the solution after 3 hints or 3 wrong tries; a lock until the station it builds on
is solved; and a line in the Protokoll.

---

## B. Task families

A family's code has the letter of its subject (content pack): **B…** electrical, **M…** maths,
**D…** digital. **A…** are the station kinds and **T…** the Einführung, the same in every subject.
A new subject takes a letter no other pack uses (`npm run new-subject`).

Each family has several scenarios (everyday settings with value ranges) and several **variants of
what is given** (the "Gegeben" choice). Values are drawn so they come out sensibly (E-series
resistors, real battery voltages) and every result is computed exactly by Quantus.

### Basics

| # | Family | Scenarios | Typical stations | Engine |
|---|---|---|---|---|
| B0 | **The circuit** | closed and open loop, the ideal wire (one potential at both ends, 0 V across it), the whole voltage across the load, one current round the loop, short circuit, where a meter goes; torch, bicycle light, doorbell, model railway | A5, A6, A10, A22 | now |
| B1 | **Ohm's law** | U, I and R alone, on loads whose resistance stays: heating wire, toaster element, rear-window heater, heated blanket, soldering iron, a resistor | A5, A7, A10, A14 | now |
| B2 | **Power and energy** | P = U·I and the rating plate, P = U²/R for a heating element; kettle, standby devices over a year, e-car charge, solar panel yield | A7, A10, A14, A21 | now |
| B3 | **Line resistance and voltage drop** | extension cable on a reel, garden pump at 50 m, car cable, copper vs aluminium; warm vs cold (temperature coefficient) | A1, A10, A19, A21 | now (Quantus materials) |

### Resistor networks

| # | Family | Scenarios | Typical stations | Engine |
|---|---|---|---|---|
| B4 | **Series** | fairy lights, LED with series resistor, two heating stages | A2, A7, A10, A15 | now (LED as fixed voltage drop) |
| B5 | **Parallel** | sockets of a room and the fuse that trips, car lights, bulbs in a house | A7, A10, A17, A21 | now |
| B6 | **Real sources** | motorhome battery, tool battery, car battery, 9 V block, e-bike (the example); batteries in series and in parallel; load matching and efficiency | A1, A2, A5, A6, A8, A10, A19, A22 | now |
| B7 | **Mixed networks and equivalent resistance** | resistor networks of growing size, ladder networks; nothing that needs star–delta | A16, A10, A12 | now |
| B8 | **Voltage and current divider** | volume potentiometer, sensor with NTC or LDR, loaded divider (why it sags), level shifting | A1, A7, A10, A15, A19 | now |
| B9 | **Measuring** | range extension with a shunt or series resistor, meter internal resistance, measurement error of current- vs voltage-correct wiring | A18, A10, A17, A21 | core: meter parts |
| B10 | **Kirchhoff's rules** | two sources: jump-starting a car, solar panel charging a battery with a load, two chargers in parallel | A3, A4, A2, A8, A9, A12, A13 | now; core for learner loops (A4, A8) |
| B11 | **Wheatstone bridge** | strain gauge, temperature sensor, balancing a bridge | A7, A10, A19 | now |
| B12 | **Equivalent source and superposition** | Thévenin / Norton of a sensor circuit, superposition with two sources | A1, A9, A10, A23 | core: Thévenin/Norton between two terminals (the A–B resistance exists already) |
| B23 | **Star–delta** | the bridge with a fifth resistor across its middle, not balanced: a meter with internal resistance, a seat heating mat with a cross wire, a test load, a lab kit; a delta turned into a star, the current through the fifth | A6, A10, A16 | now |

### Beyond DC resistors (need engine work)

| # | Family | Scenarios | Typical stations | Engine |
|---|---|---|---|---|
| B13 | **Capacitor** | camera flash, RC delay of a stairwell light, buffer capacitor, energy stored | A10, A19, A20 | core: capacitor part, charging and discharging curves |
| B14 | **Coil** | relay coil switching on, why a diode across it | A6, A20 | core: inductor, transients |
| B15 | **AC basics** | mains RMS and peak, kettle on 230 V, phase angle, reactive power | A10, A14, A20 | now (complex arithmetic); core: AC circuit solver |
| B16 | **Filters and resonance** | RC low-pass of an audio input, crossover in a speaker, tuning circuit | A15, A19, A20 | core: AC circuit solver, frequency sweep |
| B17 | **Diode and LED** | LED series resistor from the datasheet, rectifier, polarity protection | A21, A24, A10 | core: diode as a model (fixed drop, then characteristic) |
| B18 | **Transistor as a switch** | switching a relay or LED strip from a microcontroller pin | A10, A21 | core: transistor model |

### Digital: the pack "Einführung in die Digitaltechnik" (`digital-intro`)

Every task is drawn from a seed: a random function or number, or one of the scenarios. Variables
are listed most significant first, so a row's index is its number. Small circuits (half adder,
1-bit comparator, 2:1 multiplexer) may appear as scenarios before their own lessons (PLAN.md M19).

| # | Family | Scenarios | Typical stations | Engine |
|---|---|---|---|---|
| D1 | **Statements and truth tables** | a bike light, a phone charger | A6, A25, A10 | now |
| D2 | **NOT, AND, OR** | seat-belt warning, a safe with two keys | A25, A6, A34 | now |
| D3 | **XOR, XNOR, NAND, NOR, implication** | staircase light with two switches, coffee machine and water tank | A25, A6, A31 | now |
| D4 | **Reading and drawing gate circuits** | alarm system, greenhouse vent | A31, A34, A25 | now |
| D5 | **Evaluating expressions, precedence** | random expressions | A10, A6, A31 | now |
| D6 | **The truth table of an expression** | majority vote, lift door | A25, A10 | now |
| D7 | **Positional number systems** | a sensor value in hex, a base-5 tally | A26, A6 | core: any base |
| D8 | **Decimal to base B** | colour values, register settings | A26, A23 | core: any base, the working |
| D9 | **Binary, octal, hexadecimal** | MAC address bytes, file permissions | A26 | now |
| D10 | **Binary addition** | an 8-bit step counter that wraps | A35, A26, A6 | core: carry row |
| D11 | **Binary subtraction** | the stock of a vending machine | A35, A26 | core: borrow row |
| D12 | **Signed numbers: VB, 1K, 2K** | temperature sensor, lift floors below ground | A26, A6, A25 | core: VB, 1K, small widths |
| D13 | **Two's complement arithmetic, overflow** | a drone's altitude, an 8-bit account balance | A35, A26, A6 | core: the flags |
| D14 | **Gray code** | the rotary encoder of a volume knob | A26, A25, A6 | core: Gray |
| D15 | **BCD code** | clock digits, a petrol pump display | A26, A6 | core: BCD |
| D16 | **Row index** | random functions | A10, A25 | now |
| D17 | **Laws of Boolean algebra** | random functions | A6, A25, A31 | now |
| D18 | **Simplifying with the laws** | random expressions, a door interlock | A31, A23, A6 | now |
| D19 | **De Morgan and negation** | random expressions | A31, A6 | now |
| D20 | **NAND-only, NOR-only** | a board with only one chip type left | A34, A31 | now |
| D21 | **DNF** | random expressions | A31, A23 | now |
| D22 | **Canonical DNF, minterms** | a car park's "full" sign | A31, A25 | core: canonical as a form |
| D23 | **KNF** | random expressions | A31 | now |
| D24 | **Canonical KNF, maxterms** | the stop conditions of a machine | A31, A25, A6 | core: canonical as a form |
| D25 | **Canonical DNF ↔ KNF** | random functions | A31, A10 | now |
| D26 | **The KV map** | random functions | A29, A6, A25 | now |
| D27 | **Minimal DNF with the KV map** | a seven-segment segment, a vending machine | A30, A31 | now |
| D28 | **Minimal KNF with the KV map** | random functions, a greenhouse | A30, A31 | now |
| D29 | **Don't cares** | BCD digit tests, a traffic light with impossible states | A29, A30, A31 | now |
| D30 | **Implicants and prime implicants** | random functions | A32, A6 | core: the learner's set |
| D31 | **Quine–McCluskey** | random 4-input functions with don't cares | A33, A32 | core: the learner's table |
| D32 | **The cover table** | random functions, a cyclic one among the seeds | A32, A6, A23 | core: essentials and cover |
| D33 | **Tison's method** | random DNFs | A32, A23 | core: Tison |
| D34 | **Cost and delay** | random functions | A10, A6 | now; core: gate inputs as counted here |
| D35 | **Shannon expansion** | random functions | A31, A25 | now |
| D36 | **From words to a circuit** | half adder, comparator, multiplexer, interior light, two-hand safety switch | A25, A30, A31, A34, A10 | now |

### Maths (pilot pack, debug only)

No figure: the task card alone. Level 3 has the learner set up the equation themselves.

| # | Family | Scenarios | Typical stations | Engine |
|---|---|---|---|---|
| M1 | **Linear equations** | a task in words as one equation in $x$: phone and electricity tariffs, tiles and a fence, mixing coffee and nuts, cyclists and trains meeting | A5, A28, A6 (the equation chosen, below level 3), A9, A10, A6 (the check) | now (`check_equation`) |
| M2 | **Rearranging formulas** | a formula of three quantities rearranged for the one asked, then the values put in: speed, density, Ohm's law, power | A5, A28, A9 with `solvedFor`, A10 | now |

### Safety (with care)

| # | Family | Scenarios | Typical stations | Engine |
|---|---|---|---|---|
| B22 | **Fuses and protection** | why the fuse trips, cable vs fuse rating, RCD (FI) principle; body current only as an orders-of-magnitude reading, no instructions for live work | A6, A21, A10 | now |

---

## C. What makes tasks diverse

- **Scenario × variant × values**: every family has at least 4 scenarios and 2–3 "Gegeben"
  variants; values come from ranges, so no two tasks are the same.
- **Seed in the URL**: the same link gives the same task (homework, a teacher's test).
- **Mixing**: a "Gemischte Übung" draws stations from the families already done.
- **Difficulty**: one setting, the level, decides how much the learner does alone; the stations
  of a family stay the same, the level only adds or leaves out what is around them.

  | Level | Aids drawn | Gegeben, Gesucht | Figure | Hints, locks |
  |---|---|---|---|---|
  | 1 Geführt | all | A5 chips, no Gesucht | given | yes |
  | 2 Selbst rechnen | none | typed (A5 typed, A28) | given | yes |
  | 3 Selbst zeichnen | none | typed | the learner draws, names and frames it first (A27) | yes |
  | 4 Prüfung | none | typed | as 3 | no hints, no locks, no solution |

  The aid toggles (junctions, arrows, loops, working) stay under "Anpassen" and override the
  level's aids.
- **Names**: each quantity has the names it may take, the figure's first (`U_q`, `U_0`). Another
  index is a warning, not an error: the answer counts and the learner's name is used from then on,
  in station texts, equations and the figure. The same holds for the parts named in A27.
- **Arrows, junctions, loops** (A2, A3, A4) are asked only where Kirchhoff's rules are needed to
  finish the task (B10, B6's loop, networks that need them), never on a sheet like B1; the level
  decides whether the editor draws them or the learner does.

---

## D. Building on each other

Most families build on others; a family is offered (not forced) once the ones it builds on are done.
Only the nearest are named; what those build on is implied. The lessons are listed in this order:
B0, B1, B2, B4, B3, B5, B22, B8, B11, B6, B7, B10, B23, B12.

```
B0 circuit ── B1 Ohm ─┬─ B2 power and energy
                      └─ B4 series ─┬─ B3 line resistance
                                    └─ B5 parallel ─┬─ B22 fuses and protection (also B3)
                                                    ├─ B8 divider ── B11 bridge
                                                    ├─ B6 real sources ─┐
                                                    └─ B7 mixed ────────┴─ B10 Kirchhoff ─┬─ B23 star–delta
                                                                                          └─ B12 equivalent source
B7 ── B9 measuring           B1 ── B13 capacitor, B14 coil ── B15 AC ── B16 filters
B4 ── B17 diode/LED ── B18 transistor
```

The digital pack (D…), in its own order D1–D36; only the nearest are named:

```
D1 statements ── D2 NOT/AND/OR ── D3 other gates ─┬─ D4 circuits
                                                  └─ D5 expressions ── D6 truth table ─┬─ D17 laws ─┬─ D18 simplifying ── D21 DNF ─┬─ D23 KNF
D7 places ── D8 to base B ── D9 bin/oct/hex ─┬─ D10 addition ── D11 subtraction            └─ D19 De Morgan ── D20 NAND/NOR (also D4)
                                             ├─ D12 signed (also D10) ── D13 2K arithmetic (also D11)
                                             ├─ D14 Gray
                                             └─ D15 BCD
D16 row index (D6, D7) ── D22 canonical DNF (also D21) ─┬─ D24 canonical KNF (also D23) ── D25 conversion
                                                         ├─ D26 KV map ── D27 minimal DNF ─┬─ D28 minimal KNF (also D24)
                                                         │                                 ├─ D29 don't cares (also D15)
                                                         │                                 ├─ D30 implicants ─┬─ D31 Quine–McCluskey ── D32 cover table
                                                         │                                 │                  └─ D33 Tison
                                                         │                                 └─ D34 cost and delay (also D4)
                                                         └─ D35 Shannon
D36 from words to a circuit: D27, D28, D20, D34
```

Stations build on each other the same way inside a worksheet (A2 arrows before A8 signs before
A9 equation), and the short drills of a family (one value, one loop) come before its long tasks.

## E. Exam tasks (Prüfungsaufgaben)

Exams ask longer tasks from real life that run through several families at once. An exam task is
one scenario with parts a), b), c) …, each part a family's worksheet section, and later parts use
the results of earlier ones.

Example, **Wohnmobil**: a) model the battery from two measurements with the roof fan on (B6);
b) the fan off, the fridge on its 5 m cable from that real battery: the voltage drop (B3); c)
fridge, lights and pump in parallel: total current, does the 15 A fuse hold (B5, B22); d) how long
the battery lasts overnight (B2); e) the solar panel charges the battery while the fridge runs on
its cable: currents with Kirchhoff (B10). a), b) and e) are one circuit that grows. Others: **Werkstatt** (tool battery, extension
reel, loaded divider of a sensor), **Fahrrad** (dynamo, LED lights with series resistor, bridge
for a speed sensor), **Smart Home** (gates for the alarm, number systems of the sensor values).

The digital pack has three: **Wetterstation**: a frosty temperature byte in hex, a) in binary (D9),
b) its two's complement value (D12), c) a calibration offset added in bits, with the overflow flag
(D13). **Gewächshaus**: a controller rule in words, a) its table and minimal DNF (D36), b) built
from NAND chips only (D20), c) its gate inputs (D36). **Zahlenschloss**: the digits of a code from
a BCD keypad, a) the KV map with the six don't cares (D29), b) the prime implicants by
Quine–McCluskey (D31), c) the essential ones and a minimal cover (D32). Each part works on the
value or function of the one before.

- **One circuit that grows**: a part that goes on with an earlier part's circuit starts its
  drawing (A27) from that part's drawing as the learner left it (or its right circuit, once its
  solution was seen); the learner changes what the new part changes. Its marks (arrows, junctions,
  loops) are the learner's to draw, as on paper: the figure never shows marks nobody drew.
- **Carried results (Folgefehler)**: a later part is checked against the learner's own earlier
  result when that was wrong, as an examiner would; the feedback says so.
- **Generated like the rest**: scenario, values and which parts appear are drawn per seed; the
  parts are the families' own stations, nothing written twice.
- **Exam mode**: aids off, no hints, no lock between parts, points per part instead of the
  station badges; the Protokoll shows the points. Practice mode (hints, locks) stays the default.
- **Unlocked** when the families it uses are done (section D), or at once from a teacher link.

## F. Devices

From desktop to phone. A station that needs more room or a finer pointer than the device has is
**not offered** there; no cramped version.

| Device | Detection | Not offered |
|---|---|---|
| Desktop, laptop | ≥ 900 px wide, fine pointer | – |
| Tablet | ≥ 600 px, touch | – (A15 and A27 drawn by hand or by touch) |
| Phone | < 600 px | A15 build the circuit; A20 sketching a graph (reading one stays); A16 on networks too large to tap reliably |

- Stations on the figure (A2, A3, A4 drawn with its tools; A17, A18 tapped) stay on the phone: the
  figure can be zoomed and panned, touch targets ≥ 44 px, and the tapped part is highlighted before
  it counts.
- The figure's tools (Current I, Voltage U, Junction, Loop) can be used at any time, on every
  level; once the learner draws a mark of a kind, it replaces the editor's aid marks of that kind.
  A click on a mark takes it away with any tool, and the eraser takes away what it is dragged
  across. On level 3 and 4 the tools are in the A27 editor too: the figure takes over the drawn
  circuit's parts, so marks drawn while building it carry over. A mark drawn before its station is
  kept and checked there.
- A station not offered is **replaced** where an equivalent exists (A15 build → A1 choose the
  circuit that meets the spec; A20 sketch → A1 choose the curve), otherwise **skipped** with a
  line "Nur auf größerem Bildschirm" that stays in the Protokoll. A worksheet is never blocked by it:
  the next station unlocks.
- Families and exam tasks state which stations they lose on a phone; a family that is mostly
  A15 (B16 filters) is listed but marked for larger screens.

## G. Einführung (family T)

Short worksheets that teach how to work here, not the subject: the task is trivial (a price per
kilo, a speed; a battery and a lamp) so the attention goes to the interaction. T1 and T2 are the
app's (`src/einfuehrung/`), on everyday examples without a figure, and come first in every subject;
T3 on are a pack's own. Each station's text says
exactly what to do, and a short clip shows the gesture where words are not enough. They are real
worksheets, listed above the families, suggested first while nothing is done, never required.

| # | Lesson | Teaches | Stations |
|---|---|---|---|
| T1 | Erste Schritte | the page, stations and locks, a choice, a value with unit and prefix, hints and the solution, the Protokoll, Neue Aufgabe and Gegeben (apples by the kilo) | A6, A10, A14 |
| T2 | Formeln eintippen | Gegeben and Gesucht lines, indices, fractions, an equation, calculating on with an own result (a bike ride's average speed) | A5 typed, A28, A9, A10 |
| T3 | Im Schaltbild zeichnen | the figure's tools: arrows, voltages, junctions, loops, removing, the eraser, zoom | A2, A3, A4, A8 |
| T4 | Mit der Schaltung arbeiten | reduce step by step, find the fault, a slider, je–desto, Ausprobieren | A16, A17, A19, A7 |
| T5 | Eine Schaltung zeichnen | the editor: palette, wires, values, an open part, names, frames (larger screens only) | A27 |

The levels, links with a seed, exam mode and where progress is kept are explained in a help
section, not a worksheet.

## Order of building

1. The worksheet frame (layout, stations, hints, Protokoll) with A1, A5, A6, A7, A10, A11, A22;
   families B1, B4, B5, B6, B8 work with these alone.
2. Learner drawing: A2, A3, A4, A8 (core: reference directions and learner loops); family B10.
3. A9 (core: equation check), A12, A13, A16, A17; families B7, B11.
4. A15, A19, A20, A21; families B2, B3, B12.
5. Digital, a pack of its own: core work for Basis-N and the logic checks, A25, A26, A29–A35;
   families D1–D36 (PLAN.md M11).
6. Core work for B9, B13–B18 one family at a time.

Device rules (F) hold from step 1; exam tasks (E) come after step 3, when B2, B3, B5, B6 and B10
exist for the first one (Wohnmobil).
