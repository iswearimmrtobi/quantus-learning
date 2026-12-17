---
name: create-subject
description: Create a new subject (content pack) for Quantus Learning - subject.ts with its levels, world style and milestones, then its first lessons. Use when asked to add a subject, course, pack or a new area such as digital technology, mechanics or statistics.
---

# Create a subject

A subject is a content pack, `content/<id>/`. See "Packs" in `docs/authoring.md`.

## 1. Settle the subject

Ask the user (AskUserQuestion, with a free-text comment option) only what is not clear:

- **id**: short, lower case, hyphens allowed (`digital`, `mechanics`). Not `introduction`,
  `map-lab`, `teacher` or `dev`.
- **Family letter**: one capital letter no other pack uses (`B` electrical, `M` maths; `A` and
  `T` are the app's). `D` is meant for digital.
- **Title**, and the **languages** if not both.
- **The concept ladder**: the topics in the order a textbook or teacher would teach them, each one
  topic, and which builds on which. Write it down first. It becomes the families, `buildsOn` and
  the milestones. Missing fundamentals are the most common flaw of a curriculum, so check the
  first rungs especially.

## 2. Scaffold

```sh
npm run new-subject <id> -- --letter <X> --title "<Title>" --format 1
```

`--format 1` makes a TypeScript pack, which the app can draw today. Without it the scaffold writes
a pack of the format 2 (`pack.yaml`), whose lessons the app can't draw until the interpreter
(PLAN.md, M21.5) is done.

This writes `content/<id>/subject.ts`, marked `debugOnly`: its tab shows only with the test tools
on.

## 3. Fill in subject.ts

- **`intro`**: one or two sentences on what the subject covers.
- **`levels`**: what the four levels are called and ask *in this subject*. 1 is the most guided,
  3 has the learner set up the approach, 4 is the exam: no hints, locks or solution. Compare
  `content/maths/subject.ts`.
- **`world`**: the map style (`islands`, `trail`, `circuit`, `plot`, `schematic`).
- **`aids`**: only for a subject with circuit figures.
- **`version`**: `0.1.0`.

## 4. Lessons

Create the first lessons with the `create-lesson` skill, in the order of the ladder. Then:

- **`buildsOn`**: each family's nearest prerequisites.
- **`milestones`**: groups of families, each a badge with a `sign`.

## 5. Test

```sh
npm run typecheck
npm run fingerprints      # writes content/<id>/fingerprints.json
npm test
npm run packs             # the pack must build on its own
```

In `npm run dev` (test tools on), the subject has its tab. Check the start page, the map, the
teacher page `#/teacher` and the seed gallery of each lesson.

## 6. Finish

Commit the pack skeleton and each lesson as their own commits. Remove `debugOnly` only when the
user says the subject is ready to be shown.
