---
name: review-lesson
description: Review a Quantus Learning lesson, subject or PR - tests, languages, and didactics (missing fundamentals, one topic per lesson, hints, levels, realistic scenarios). Use when asked to review, check or critique a lesson, a subject's curriculum, or a content PR.
---

# Review a lesson

Review in this order: **didactics first**, then the sheet, then the tests. A list of small bugs
that misses a missing fundamental, or a lesson teaching two topics, is a failed review. The
checklist at the end of `docs/authoring.md` is the minimum.

## 1. The curriculum around it

- **Write down the concept ladder** of the subject: what a textbook or teacher teaches, in order,
  from the very first rung. Then check:
  - Is every rung there, practised on its own?
  - What does this lesson assume, and is it taught before (`buildsOn`, the lessons before it)?
  - Name missing fundamentals explicitly, even when they are outside the lesson under review.
- **One topic per lesson.** Flag every station that practises another topic. Examples: power and
  energy inside Ohm's law; unit conversion as the main difficulty of a formula lesson. Say where
  it belongs instead.
- **Order**: does the lesson come after what it needs (`WORKSHEETS`, `buildsOn`), and do the
  milestones group it sensibly?

## 2. The sheet

Open several seeds in every variant and on every level: the seed gallery
`#/dev/<subject>/lesson/<id>` in `npm run dev`. Without a browser, draw sheets in a scratch test
with `makeSheet(LESSON, seed, given)` and read them. For each:

- **Scenarios**:
  - Real situations with real values: a kettle is not 12 V, a phone charger not 20 A.
  - Results with few digits.
  - Each variant of Gegeben giving what its label says.
- **The task card** reads like a task on paper, and gives every value the stations need.
- **Stations**:
  - Each is one step of the method, in order.
  - `after` locks what truly builds on something.
  - Nothing is asked twice; nothing needed is missing.
- **Hints**:
  - The prompt makes the learner think.
  - The hint narrows it down.
  - The approach shows the way.
  - None gives the result early.
  - A placeholder never shows the answer.
  - Info cards cover every new idea, are in the subject's `cards` (the Formelsammlung), name
    the symbols of their formula, and any worked example in them is right.
- **Workings** ("Show working" after solving): one line per intermediate result, as on the board;
  the symbols of the hints and the figure; the values as the text gives them; no line that only
  repeats a given value. Read a few in both languages.
- **Concept questions**: one right answer, unless several may be chosen. Every wrong option
  explains the misconception behind it, not "wrong".
- **Levels**:
  - Level 1 guides.
  - Level 2 has the learner write Gegeben and Gesucht and calculate.
  - Level 3 has them set up the approach themselves.
  - Level 4 works without hints and locks.
  - Look at what each level drops or swaps (`levels`, `fromLevel`).
- **Language**:
  - Every declared language complete and natural, not a translation of the other's word order.
  - German: "du" in questions and hints, "Sie" in the parts' tasks, decimal commas.
  - English: decimal points.
  - Units with a thin space (`\,`).

## 3. The tests

```sh
npm run typecheck
npm test -- content/<subject>/<id>
```

- `generator.test.ts` calls `familyTests(LESSON)`.
- It adds the lesson's own tests: typical wrong answers rejected, slips diagnosed.
- `fingerprints.json` changed only for the tasks meant to change. In a PR, compare the diff of
  `content/<subject>/fingerprints.json` with what the PR says.
- In the gallery, "Solve all" shows no ✗.

## 4. Report

Order the findings by weight:

1. curriculum gaps and mixed topics
2. wrong or misleading content
3. didactic weaknesses (hints, levels, options)
4. small issues

Give each finding:

- where it is, as `file:line` or station id
- why it matters for a learner
- the concrete fix

Say what is good too, briefly. Do not fix anything unless asked; if asked, fix in the order of the
report and run the tests after each fix.
