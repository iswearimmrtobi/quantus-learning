# The Einführung

An introductory lesson is a lesson ([lesson.md](lesson.md)) in `einfuehrung/<id>.yaml`, with
fixed values instead of draws and a few keys of its own. The app's T1 and T2 are written the same
way, in the app's own folder, their texts in the app's locales and their topics in the app's
book (`app:rate`, `app:units`, `app:speed`). A pack's Einführung follows them (T3 on) in the
order of its `pack.yaml`.

## What differs from a lesson

- **Fixed values:** every value is an `is:` of numbers or of the values above it. `pick`, `draw`,
  `sample`, `shuffle`, `chance`, `first` and random logic functions are refused by the build.
- At most **one variant**, whose label the menu shows; **no scenarios**: the texts sit directly
  under the lesson's key.
- Whatever the app shuffles (options, the rows of a tendency) is shuffled from the lesson's id as
  the seed, so the sheet is the same every time.

## Its own keys

| Key | |
|---|---|
| `level` | the level it shows at, whatever the learner's setting (1–4) |
| `own-tools` | `true`: the learner chooses the tools above the figure; no station takes up its own |
| `intro` | the line under the title, a key, in place of the shared one |
| `welcome` | a key: a word before the sheet, in the dialog it opens with; paragraphs split by blank lines |
| `learn` | a key holding a list: what it teaches, one point each, at the top of that dialog |
| `spotlights` | the parts of the page each station points at, below |

Clips are on the stations, by the clip's id, as in any lesson (`clips: [current-arrows]`).

## Spotlights

```yaml
spotlights:
  every:                                 # on every station, after its own
    - { place: next, from: done, text: spot.next }
  stations:
    currents:
      - { place: tool-current, until: chosen, text: spot.currents.tool }
      - { place: figure, from: chosen, text: spot.currents.drag }
      - { place: check, marks: 3, text: spot.currents.check }
    draw:                                # A27, which the app puts first at level 3
      - { place: palette, until: grabbed, text: spot.draw.palette }
```

| Field | |
|---|---|
| `place` | the part of the page: `task`, `figure`, `frame-label`, `tools`, `tool-current`, `tool-voltage`, `tool-junction`, `tool-loop`, `tool-erase`, `zoom`, `try`, `question`, `input`, `check`, `tips`, `solution`, `clip`, `slider`, `chips`, `new-task`, `given`, `palette`, `canvas`, `next` |
| `text` | what it says, a key |
| `from` | shown only once this happened on the station: `grabbed`, `placed`, `chosen`, `checked`, `done` |
| `until` | put away by itself once this happened |
| `marks` | shown only once the figure has this many of the learner's marks |

`stations` names stations by id, `draw` included; the build checks each exists. `every` is said
once for all stations (T1's "next").

## The values the clips record

The clips "Zeig mir, wie" (`scripts/record-clips.mjs`) type and point at what the sheet shows.
Each Einführung's fixed values are the ones its sheet has today on the seed `clip`, so the clips
show the same task after the port:

| Lesson | Fixed values | Clips (station) |
|---|---|---|
| T1 `intro-first-steps` | apples at 2.60 €/kg, 2 kg, a 10 € note | `value` (`cost`: types 5.20 €) |
| T2 `intro-typing` | s = 45 km, t₁ = 2 h, t₂ = 1 h (v = 15 km/h) | `given` (`given`), `asked` (`asked`: v, t), `equation` (`equation`: v = s / (t₁ + t₂)) |
| T3 `intro-marking` | 12 V; R₁ = 220 Ω, R₂ = 820 Ω, R₃ = 680 Ω | `current-arrows`, `erase-zoom` (`currents`), `voltage-arrows` (`voltages`), `junctions`, `loops`, `signs` (`junction-signs`) |
| T4 `intro-working` | 12 V; R₁ = 60 Ω, R₂ = 12 Ω, R₃ = 10 Ω; R₁ broken (2.2 A); the slider's R₃ = 15 Ω; R₁ fails in the tendency | `reduce`, `fault`, `slider`, `tendency`, `try` (R₂ doubled) |
| T5 `intro-drawing` | 12 V; R₁ = 470 Ω; 10 mA, so the lamp R₂ = 730 Ω | `draw-place`, `draw-wire`, `draw-inspect`, `draw-frame` (`draw`, at level 3) |
| digital T3 `intro-table` | f = b ∧ a; g = b ∧ ¬a | – |
| digital T4 `intro-kv` | f = ¬c ∧ b ∨ c ∧ a | – |
| digital T5 `intro-gates` | f = c ∧ b ∨ ¬a | – |
| digital T6 `intro-numbers` | 11 as 4 bits; 167 as a hex byte; 0101₂ + 0110₂ | – |

The figure's layout follows from the topology, not the values, so the points the drawing clips
click stay where they are.

Two clips are recorded on a lesson, B1 Ohm in the variant `ui` at level 1: `own` and
`frame-card`. A lesson stays drawn, so with the interpreter seed `clip` draws other values than
today's (the rear-window heater at 12 V and 10.5 A, typed as 126 W). When the clips are recorded
again (M21.12), these two read the voltage and current from the sheet and type their product,
and every clip names its station by id instead of its place on the sheet.
