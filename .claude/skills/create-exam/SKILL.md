---
name: create-exam
description: Create an exam task for a Quantus Learning subject - one real-life story told once, in parts a), b), c) made from the subject's lessons, later parts carrying earlier results. Use when asked to write an exam, Prüfungsaufgabe, test or combined task across several lessons.
---

# Create an exam

An exam tells one story in parts. Each part is a family's worksheet drawn in that story, with only
the stations the part keeps. See "Exams" in `docs/authoring.md`. The model to follow is
`content/electrical/exams/motorhome.ts` and its test.

## 1. Plan

- **Choose the families** the exam brings together. They must exist as lessons; the exam is
  offered once they are done (`families`).
- **Write the story**: one situation from real life where each part asks what the story needs
  next. Each later part uses an earlier result where that is natural.
- **For each part**: the family, the stations it keeps (by id, from that family's generator), the
  quantities it asks (`asked`), and what it carries from earlier parts.
- An old exam (PDF) may give the structure. As with lessons, generalise it: the values are drawn,
  and nothing is copied verbatim.

## 2. Write it

In `content/<subject>/exams/<id>.ts`:

- **`defineExam({ id, title, families, make(random) })`**. `make` draws the story's values and
  makes each part's worksheet with the family's own functions. The families' scenarios take a
  scenario id for the exam's story (the electrical ones have `'motorhome'` entries). Build that
  sheet with the lesson's `sheet(...)`.
- **`examPart(letter, task, worksheet, keep, { carries, asked, startsFrom })`** for each part:
  - `keep` names the stations kept
  - `carries` the results taken from earlier parts (`{ from, station, element, field }`)
  - `asked` the quantities Gesucht lists
- Register it in the pack's `exams/index.ts`, which `subject.ts` lists under `exams`.

## 3. Test

In `exams/<id>.test.ts`, like `motorhome.test.ts`:

- the parts are as planned
- a wrong earlier result carried on correctly still counts (Folgefehler)
- each part's values come out of its circuit or its expected values

The pack's lessons test (`sheetChecks`) runs every part's sheet.

```sh
npm run typecheck
npm run fingerprints      # records the exam's parts
npm test
```

Open `#/<subject>/exam/<id>` in `npm run dev`. With the test tools, solve the parts, and enter a
wrong value in an early part to see it carried.

## 4. Finish

Commit the exam with its test and the changed `fingerprints.json`.
