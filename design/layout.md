# Layout

The worksheet layout of example.html, with the Quantus circuit editor as the figure.
Replaces the current full-screen editor with a text column.

## Wide (laptop, ≥ 900 px)

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ Quantus Learning   Lektionen ▾                              Einstellungen  ◐ │  thin bar
├───────────────────────────────────────────────────────────────────────────────┤
│ Reale Spannungsquelle                      Gegeben: [Zufällig      ▾]        │
│ Löse die Aufgabe selbst und prüfe jeden    [Neue Aufgabe]  [Infokarten]     │
│ Schritt hier. Hilfe gibt es in Stufen …                                      │
├───────────────────────────────────┬───────────────────────────────────────────┤
│ ┌ Aufgabe ──────────────────────┐ │ a) Ersatzschaltbild                       │
│ │ In einem Wohnmobil wird …     │ │ ┌ 1 · Wie sieht die Quelle innen aus? ✓ ┐ │
│ │ a. Skizzieren Sie …           │ │ │ … four small schematics …             │ │
│ │ b. Berechnen Sie …            │ │ └───────────────────────────────────────┘ │
│ │ c. Berechnen Sie …            │ │ ┌ 2 · Pfeile einzeichnen      offen ────┐ │
│ └───────────────────────────────┘ │ │ Tippe auf ein Bauteil … Infokarte     │ │
│ ┌ figure: Quantus editor ───────┐ │ │ [Pfeile prüfen]                       │ │
│ │  ┌ Batterie ┐ A ┌ Kühlschrank┐│ │ └───────────────────────────────────────┘ │
│ │  │   ?      │   │     R_L    ││ │ …                                         │
│ │  └──────────┘ B └────────────┘│ │ b) Berechnung am Verbraucher              │
│ └───────────────────────────────┘ │ ┌ Widerstand des Verbrauchers R_L ──────┐ │
│ Tippe auf ein Bauteil …  (caption)│ │ R_L = [Zahl] [Einheit ▾] [Prüfen]     │ │
│        sticky while scrolling     │ │ [Tipp 1 von 3] [Lösung …]             │ │
│                                   │ └───────────────────────────────────────┘ │
│                                   │ Weiterdenken …                            │
│                                   │ Protokoll  (table, copy, new task)        │
└───────────────────────────────────┴───────────────────────────────────────────┘
```

- Max width 1320 px, centred; columns about 1 : 1.05, gap 28 px.
- **Left, sticky**: the task card (scenario text and the sub-tasks a, b, c), the figure, and a
  caption that says what the figure expects now ("Tippe auf ein Bauteil …", "Wähle in Station 1 …").
- **Right**: the parts a), b), c) as headings, their stations as cards, then Weiterdenken, then
  the Protokoll.
- The lesson list moves out of the header into a menu ("Lektionen"); the page header belongs to
  the worksheet: title, one-line intro, "Gegeben", "Neue Aufgabe", "Infokarten".

Under everything a thin footer: "Powered by Quantus" and the Quantus version, linking
quantus.tobifrosch.dev.

## Narrow (phone, < 900 px)

Stacked: header, task card, figure (not sticky), stations. Stations that work on the figure get a
"Zum Schaltbild" link that scrolls up to it. Info cards: the navigation becomes a row of buttons.

On a phone (< 600 px) the figure can be pinch-zoomed and panned; stations that are not offered on
the device are replaced or skipped as in [exercise-types.md § F](exercise-types.md#f-devices).

## Stations

- Card with number and title, a badge on the right: *offen*, *gesperrt* (with the reason, e.g.
  "Erst Station 1 lösen."), *gelöst ✓* (green border).
- The question in muted text, then the inputs, then one feedback box: green when right, red with
  the diagnosis when not; empty boxes are hidden.
- Below: "Tipp 1 von 3" (each tip opens the next stage), "Lösung (nach 3 Tipps oder 3 Versuchen)".
- Value inputs: number field, unit select (or typed unit), "Prüfen"; 44 px touch targets.

## The figure

The Quantus circuit editor, in a worksheet mode:

- No palette, no zoom toolbar, no status bar; fitted to its content, scaled with the column.
- What the learner may do depends on the station: nothing, tap to place arrows/junctions/loops,
  or (in "Build the circuit") the full editor with its palette, then in a larger view.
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
station texts ("Infokarte: Maschenregel").

## Protokoll

At the end of the worksheet: working time, intermediate results checked (and how many right), and
a table per station: status, wrong tries, tips used. "Protokoll kopieren" (as text for a teacher),
"Neue Aufgabe".
