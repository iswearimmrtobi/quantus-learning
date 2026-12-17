# Layout

The worksheet layout: the circuit is the workspace, always in view, with the stations beside it.
The Quantus circuit editor is the figure.

## Wide (laptop, ≥ 900 px)

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│ Quantus Learning   Fächer ▾                                    Einstellungen  ◐ │  thin bar
├──────────────────────────────────────────────────────────────────────────────────┤
│ Reale Spannungsquelle  Löse jeden Schritt …   Gegeben [Zufällig ▾] [Neue Aufgabe] … │
├────────────────────────────────────────────────────────┬─────────────────────────┤
│ ┌ Aufgabe ───────────────────────────────────────────┐ │ a) Ersatzschaltbild     │
│ │ In einem Wohnmobil wird … (the scenario only)      │ │ Skizzieren Sie …        │
│ └────────────────────────────────────────────────────┘ │ ① Modell   Uq + Ri  ✓   │
│ ┌ figure: Quantus editor ────────────────────────────┐ │ b) Zählpfeile …         │
│ │                                                    │ │ ┌ ② Zählpfeile ───────┐ │
│ │   ┌ Bordbatterie ┐ A ─────── ┌ Dachlüfter ┐        │ │ │ question, inputs,   │ │
│ │   │    Uq  Ri    │           │     RL     │        │ │ │ feedback, tips      │ │
│ │   └──────────────┘ B ─────── └────────────┘        │ │ └─────────────────────┘ │
│ │            grows with the window                   │ │ ③ Maschenregel  gesperrt│
│ └────────────────────────────────────────────────────┘ │ c) Berechnung …         │
│ Tippe auf ein Bauteil …  (caption)                     │ Weiterdenken, Protokoll │
│                 always in view                         │   scrolls on its own    │
└────────────────────────────────────────────────────────┴─────────────────────────┘
```

- **Full width**: no max width, 20 px at the sides. Under the bar one header row for the
  worksheet: title, one-line intro, "Gegeben", "Neue Aufgabe", "Infokarten". The subjects are a
  menu in the bar ("Fächer"), on every page; a subject's lessons are on its page, which starts
  with its Einführung (open while unfinished, one line once done).
- **Columns** `minmax(0, 1fr) clamp(380px, 40vw, 510px)`: the stations keep a readable width
  (510 px from a 1280 px window, narrower below), the figure takes the rest. Both fill the window
  under the header; the page itself does not scroll.
- **Left, always in view**: the task card (the scenario, then every part's sub-task a), b), c) as on paper),
  the figure filling the rest of the height, and under it a caption that says what the figure
  expects now ("Tippe auf ein Bauteil …", "Wähle oben einen Pfeil …").
- **Right, scrolling on its own**: the parts a), b), c), each a heading with its sub-task text,
  their stations, then Weiterdenken, then the Protokoll.
- **Editing in place**: a station that works on the figure (arrows, junctions, loops, building or
  drawing the circuit) turns the figure into the editor: a toolbar above it (the tools, "Fertig"),
  the figure tinted and framed in copper. The task and the station's question stay in view; there
  is no dialog.
- **In an exam** the part tabs sit under the header; the task card holds the part's text with the
  whole story folded at its foot ("Die ganze Aufgabe, alle Teile"), and the exam's Protokoll follows
  the stations.

Under everything a thin footer: "Powered by Quantus" and the Quantus version, linking
quantus.tobifrosch.dev.

## Narrow (phone, < 900 px)

The figure pinned at the top (about half the height), the stations scrolling under it:

- The header in two short rows: the title, then the controls in one row that scrolls sideways.
- Above the figure the task card folded to its first line, "Ganz zeigen" unfolds it.
- The figure's tools in one row above it; an editor in the figure's place takes most of the height.
- No footer on a worksheet: the screen is the worksheet's (the footer is on the lesson list).
- Info cards: the navigation becomes a row of buttons.

On a phone (< 600 px) the screen is too short for two panes, so the page is one scroll:

- The header in one row: the title (cut off if it must), "Neue Aufgabe" as an icon, and "⋯", a menu
  with "Gegeben", "Infokarten" and "Link kopieren" (in an exam: Übung/Prüfung and the link; the level chosen in teacher mode).
  Nothing scrolls sideways.
- The header scrolls away; the task, folded to its line, and the figure stay pinned at the top
  (about 45 % of the height, an editor about 70 %), the stations scroll under them in the page's
  one scroll. A station brought into view stops under the pinned figure, not behind it.
- "Ganz zeigen" opens the whole task over the figure, not pushing it down.
- The figure's controls are small: the tools by their symbol (the chosen one with its name too),
  the zoom −, + and Fit without the percentage, in the drawing's bottom right corner.

The figure can be pinch-zoomed and panned; stations that are not offered on the device are
replaced or skipped as in [exercise-types.md § F](exercise-types.md#f-devices).

## The start page as a world map

In game mode (the setting "Spielmodus", on by default), a subject's start page is the world map,
with stars, level and badges. With it off, the page is a list of the topics as cards, the path and
progress beside them; there is no map then and no toggle between the two. When the subject's
milestones follow its order, the cards are in chapters, one per milestone: only the one the path is
in is open, a finished one folds to its line with a ✓. The teachers' page groups its lessons the
same way. The world map then comes in pages of at most four milestones, balanced (6 → 3 + 3,
7 → 4 + 3), each drawn as a world of its own (`src/world/pages.ts`): round ‹ › buttons at the
map's foot, between them a pill with the page's milestones and "Seite 1 von 2" (only the number on
a phone). The map opens on the page the learner goes on in; a topic chosen on an exam's card that
stands on another page turns to it. An exam stands on the page of its last family.

The site's start page (`#/`) has a card per subject with its topics done. In game mode each card is
topped by its world in small (the subject's style, the walks drawn on from what is done, a dot per
topic), with its level, stars and badges, and above the cards a strip with the learner's level
from the points of all subjects and their stars and badges together.

- **Drawn, not made by hand**: the world is generated from a seed of the subject's id, its
  families with their English titles in catalogue order, and its exams (`src/world/seed.ts`). The
  same lessons always give the same world; a lesson added, renamed or moved gives a new one.
  What builds on what (`BUILDS_ON`) stays fixed: it decides which topics are joined and their
  order along the map; the seed decides the land, the places and the shape of the ways.
- **A style per subject** (`Subject.world`): `islands` (an island per milestone and per group grown
  from one topic, bridges and boats between them, a harbour at the start), `trail` (roads down
  through fields, forests and rivers, a gate at the start), `circuit` (chips on a board, traces at
  45°, a package per milestone, a network port at the start, current along what is done).
  Electrical engineering is `schematic`, maths `plot`. The debug setting adds a switch to preview the others.
- **The map fills the page** under the bar: drag to move, wheel or two fingers to zoom, arrow keys
  and + and − when it has the focus, ⌖ back to the learner. Topics are buttons in catalogue order
  (Tab goes through them, the map follows the focus); they keep about their size as the map zooms.
- **Over the map**: on the right the Einführung (its lessons as a short list), the path and the progress (level, badges), foldable, folded at
  first on a phone; a topic chosen opens its card beside its marker (on a phone, as a sheet at the
  bottom).
- **Game touches**: clouds over topics and exams that wait for topics not done (their names show
  through, they stay open to choose), cleared once they are unlocked; a spark standing on the topic
  the learner goes on with, walking there along the ways when that changes; exams as castles
  (processors on the board), shut until their topics are done; ways drawn on once the topic they
  come from is done. Less motion: no walking, drifting or pulsing.

## Stations

An accordion: one station is open at a time, the current one (the first not solved) by itself;
a tap on another's heading opens it. A station checked right stays open; the next one is marked
in orange, *(nächste Station)*, until the learner opens it.

- **Closed**: one line, number, title and status: solved shows its result and ✓ (green number,
  green border), locked shows the reason ("Erst Station 2 lösen."), else *offen*.
- **Open**: the question in muted text, then the inputs, then one feedback box: green when right,
  red with the diagnosis when not; empty boxes are hidden. Below: "Tipp 1 von 3" (each tip opens
  the next stage), "Lösung (nach 3 Tipps oder 3 Versuchen)".
- "Lösungsweg zeigen", once a station worked out by a formula is solved or its solution shown
  (never on level 4): a dialog with the working line by line, the formula, the values put in and
  the result, worked out by the engine in the sheet's names.
- Value inputs: number field, unit select (or typed unit), "Prüfen"; 44 px touch targets.
- "Prüfen" is the one filled button; the tips, the solution, the working and "Zeig mir, wie" are small, quiet
  buttons (muted text, no border until hovered, 32 px), so help does not outweigh trying.

## The figure

The Quantus circuit editor, in a worksheet mode:

- One editor whose mode follows the station: **view** (read-only, no palette or status bar, its
  zoom controls and wheel zoom, fitted again when its frame or the drawing changes), **marks**
  (the tools above it), **build and draw** (A15, A27: the palette, in the figure's place) and
  **Ausprobieren** (editable on a copy of the circuit, with the values at its parts;
  "Zurücksetzen" brings the copy back to the task's circuit, "Zurück zur Aufgabe" leaves; the
  checks are always against the task's circuit). As the values give the answers away, it is
  offered once the parts are solved or with the working on, never on the exam level.
- What the learner may do depends on the station: nothing, tap to place arrows/junctions/loops,
  or (in "Build the circuit") the full editor with its palette, in place in the figure.
- **Frames with labels** around groups of parts ("Batterie", "Kühlschrank") and the terminals A, B;
  see [Component frames](#component-frames).
- **Placeholders**: a "?" frame where the learner's choice (station A1) will go.
- Learner marks drawn in the worksheet colours; wrong ones red after a check.

This needs from the Quantus editor (in the Quantus repo, `desktop/src/schematic`):
a read-only/embedded mode (props to hide palette, toolbar and status bar), click handlers on parts,
wires and faces, and frames as a drawing layer. The rest is overlay in this repo.

## Component frames

A dashed, rounded frame around the parts that together model one real thing, labelled with its
name, as around "Batterie" and "Kühlschrank" in the example. It is what links the schematic to the
scenario: the learner sees that U_q and R_i *are* the battery.

```
┌ ─ Batterie ─ ─ ─ ─ ─ ┐            ┌ ─ ─ ─ Kühlschrank ┐
     R_i                 A ●──────────●
│  ─[▭]─┐              │            │      ┌┴┐        │
        ⊖ U_q                              │ │ R_L
│  ─────┘              │            │      └┬┘        │
                         B ●──────────●
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘            └ ─ ─ ─ ─ ─ ─ ─ ─ ┘
```

- **What it holds**: a label, the parts inside (by id) and its terminals where wires leave it
  (named A, B … or unnamed). The frame is drawn around its parts with a margin, so it follows when
  they move; it does not take part in the calculation.
- **Look**: muted ink, dash 6 5, stroke 1.3, corner radius 10 (as `.bx` in the example); the label
  inside the top edge, left or right so it does not cover a wire; terminals as small filled dots
  with their letter outside the frame.
- **Typical frames**: battery or power supply (U_q + R_i), any load (R_L, or several parts of one
  device), cable (two line resistances), real meter (ideal meter + R_i), real coil (L + R),
  LED (drop + R), sensor (divider with NTC), and later a whole sub-circuit seen from A–B
  (Thévenin, B12).
- **Closed and open**: a frame can be shown closed, as a box with its label and terminals only
  ("black box"), and opened to show the model inside. Station A1 opens it with the learner's
  choice; the "?" placeholder is a closed frame with nothing inside yet. Thévenin (B12) closes a
  sub-circuit and asks what replaces it.
- **Quantities named by frames**: the voltage between a frame's terminals is the terminal voltage
  (Klemmspannung) of that device, the current through a terminal is the device's current; the
  task text and stations refer to "U an der Batterie" through the frame, not through part names.
- **Tapping a frame** (on its label) explains the real device and links its info card; in A2 a
  voltage arrow can be placed between a frame's terminals.
- **Overlap**: frames may nest (a battery inside a "Wohnmobil" supply) but not cross; the generator
  lays parts out so frames have room.
- **Phone**: the frame scales with the figure; the label keeps a minimum size and shortens
  ("Kühlschr.") rather than overlapping.

Frames are part of the circuit as the Quantus editor stores it, not an overlay of this repo, so
they move with the parts and show in Quantus too (exported pictures, the full editor in A15, where
the learner can draw one around a selection). Needed in the Quantus repo: a `Frame` element in the
schematic model (label, member ids, terminals, closed), drawn by `view.tsx` and `picture.tsx`, and
"Rahmen um Auswahl" in the editor.

## Look

As in the example:

- White paper and black ink, dark mode as near-black paper; `light-dark()` colours.
- Copper orange for currents, signal blue for voltages, green and red for right and wrong.
- Barlow Semi Condensed for headings, Barlow for text (self-hosted, SIL OFL; no font CDN).
- The Quantus themes stay available for the figure; the default figure style matches the page.

## Info cards

An overlay with the card list on the left and the card on the right (stacked on a phone):
text, a small figure (drawn by the Quantus editor), formulas in KaTeX. Linked from hints and
station texts ("Infokarte: Maschenregel"). A card may name its formula's symbols (a small table),
say more and work an example; on a sheet those two fold under "Mehr dazu".

## Formelsammlung

`#/<subject>/formulas`, linked from the subject's page (on the map beside the Einführung, in the
list under the intro), from the subject menu and from every card ("In der Formelsammlung",
`?card=<id>` scrolls to it and marks it): all the subject's cards, each whole, in chapters, one
per milestone (a card in the first milestone with a family that links it; the rest under
"Weiteres"), and under each card the lessons that practise it. The chapters on the left, sticky;
a search over titles, texts and symbols; "Drucken" prints the cards in two columns without the
app's bar.

## Protokoll

At the end of the worksheet, its buttons first: "Abschließen", "Neue Aufgabe", "Protokoll kopieren"
(as text for a teacher). Then working time, intermediate results checked (and how many right), and
a table per station: status, wrong tries, tips used. A11 (own intermediate result) is optional: it
counts neither for finishing nor for stars.

"Abschließen" stops the time and opens the end dialog; so does the last station done (Weiterdenken
too). The dialog shows the working time and the stations done, and offers: stay, back to the overview, the same task with
new values, or the next lesson not done yet (the overview once all are). A sheet ended early counts
for the stars once its stations are done.
