---
name: create-lesson
description: Create a new Quantus Learning lesson (task family) in a content pack, from a description of the topic or from an old exam or exercise sheet (PDF, photo, text) - generator, scenarios and tests, passing without manual fixes. Use when asked to write, add or build a lesson, worksheet or task family, or to turn exam tasks into a lesson.
---

# Create a lesson

The result is a lesson in `content/<subject>/<id>/` that typechecks and passes its tests, with its
fingerprints recorded. Read `docs/authoring.md` first; it is the reference for everything below.

## 1. Understand what is asked

- **From a description**: the topic, the subject, the level of the learners, the situations they
  should meet.
- **From an old exam or exercise PDF**: read it whole (the `pdf` skill for PDFs). List each task:
  - what it gives
  - what it asks
  - the method
  - the formulas it needs

  Then generalise. A lesson draws a *new* task for every seed: the exam's situation becomes one
  scenario among several, and its numbers become ranges. Never copy an exam's text or figures
  verbatim. `content/` is CC BY 4.0, and a textbook's or someone else's exam is not.
- **One topic per lesson.** If the material spans several topics, propose several lessons, or
  lessons the new one builds on, and say so before writing.
- Ask the user (AskUserQuestion, with a free-text comment option) only what you cannot decide:
  - the subject, if unclear
  - the lesson id and title
  - which family it builds on
  - the languages (default: both, en and de)

## 2. Scaffold

```sh
npm run new-lesson <subject> <id> -- --title "<English title>"
```

This writes `generator.ts`, `scenarios.ts` and `generator.test.ts` (calling `familyTests`), takes
the next family code and registers the lesson in `subject.ts`. A new subject comes first with the
`create-subject` skill.

## 3. Write it

Study a similar existing lesson before writing:

- `content/maths/rearranging/`: a formula, without a figure
- `content/maths/linear-equations/`: choice below level 3, set up by the learner from it
- `content/electrical/ohm/`: a circuit figure

Then:

1. **`scenarios.ts`**: 3–6 real situations as data (see "Scenarios for lecturers"):
   - an `id` each
   - texts in the lesson's languages
   - ranges `{ from, to, step }` with the unit in a comment
   - German names in their forms where a text needs them
   - values that real devices or situations have
2. **`generator.ts`**: `make(random, given, scenario)` returns the sheet.
   - Draw only from `random`. Choose ranges so the results come out with few digits; use
     `drawUntil` if a draw must meet a condition.
   - Stations in order: Gegeben (`givenStation`), Gesucht (`askedStation`), then the steps of
     the method, each `after` the ones it needs, then a check or variation in `further` (A22)
     where it teaches something.
   - Choose station kinds from the catalogue in `docs/authoring.md`. Values: `valueStation` with
     `check.expected` (LaTeX with units) or a part's quantity on the figure. Equations:
     `{ type: 'equation', expected, solvedFor? }`. Concepts: `choice`, with a `why` on every
     wrong option.
   - Every station worked out by a formula (value, table, balance, equation with an expected
     formula): a `working`, the Lösungsweg line by line with `worked(quantity, formula, values,
     { names, unit })`, one line per intermediate result, in the symbols of the hints
     (docs/authoring.md, Stations). The tests require it and check it ends at the station's value.
   - Every station: three hints (prompt → hint → approach), a solution, and info cards where a
     new idea comes up (in the pack's `cards.ts`, listed in the sheet's `cards`). A new card also
     goes into the subject's `cards` (the Formelsammlung's index), with `symbols` for its formula,
     and `more` or an `example` where the topic deserves it; check every number of the example.
   - Every level: a station only for some levels takes `levels`. Look at the levels as the
     subject names them (`subject.levels`).
   - `summary` is at most 100 characters. Variants of Gegeben (`GIVEN`) are named in plain text,
     without LaTeX.
3. **`generator.test.ts`**: keep `familyTests(LESSON)`. Above it, add tests for what the lesson
   must reject: a typical wrong answer, the formula not rearranged, the wrong option. Model them
   on the existing lessons' tests.

## 4. Test until green

```sh
npm run typecheck
npm run fingerprints                      # records the new lesson's tasks
npm test -- content/<subject>/<id>
```

Read every failure and fix the lesson, not the test. `familyTests` failures name the seed and
station. Common causes:

- a value on Gegeben that the scenario text does not contain as written (decimal comma in German!)
- a hint or text missing in a declared language
- a station `after` an id that does not exist
- a value the engine cannot evaluate: check the LaTeX units
- `summary` too long

Then run the whole suite once: `npm test`. Only the new lesson's keys may appear in the diff of
`fingerprints.json`.

## 5. Check it by eye

Start `npm run dev` and open the seed gallery `#/dev/<subject>/lesson/<id>`:

- **Solve all**: no ✗ on any level.
- Read the task cards of several seeds. Do they read naturally, are the values realistic, and does
  each variant give what it says?

Use the `run` skill or Playwright for screenshots if you cannot look yourself. Put the welcome
dialog away with `localStorage.setItem('quantus-learning.welcome', '1')`.

## 6. Finish

- Add the family to `buildsOn` and to a milestone in `subject.ts` where it belongs.
- Go through the review checklist at the end of `docs/authoring.md`, or run the `review-lesson`
  skill, and fix what it finds.
- Commit as the repo does (CLAUDE.md): one commit for the lesson, with a message saying what is now
  true, e.g. "M3 Percentages: a price before and after a discount". Include the changed
  `fingerprints.json`.
