---
name: add-scenarios
description: Add or change scenarios of a Quantus Learning lesson from a lecturer's plain-words description (e.g. "add an e-bike battery, 36 V, 10 to 15 A") - writes the scenarios.ts entries and runs the lesson's tests. Use when a lecturer or anyone asks for new situations, devices, values or ranges in an existing lesson.
---

# Add scenarios

For lecturers: they describe a situation in plain words, and the skill turns it into entries of
the lesson's `scenarios.ts` and runs the tests. No change to the generator. If the description
needs one, say so and hand over to `create-lesson`. See "Scenarios for lecturers" in
`docs/authoring.md`.

## 1. Find the lesson

From what the lecturer says (topic, family code such as `B1`, lesson title), find
`content/<subject>/<lesson>/scenarios.ts`. Read it whole, with its interface comments: they say
what an entry holds, which fields are texts, ranges, names or choices, and in which unit. Read how
`generator.ts` uses a scenario. Some lessons key logic by scenario id; a new id may need nothing
there, or may need an entry there. If it does, that is a generator change: say so.

## 2. Write the entries

- **Match the existing entries exactly** in shape, style and length of texts.
- **`id`**: new, lower case, unique in the file, naming the situation (`ebike`).
- **Texts in the lesson's languages** (usually en and de), natural in each. German device names
  get their forms where the file uses them: `nominative`, `accusative`, `at` ("am Akku").
- **Ranges** `{ from, to, step }` in the unit the file uses, with the unit in a comment. Use values
  real devices have. If the lecturer gave a range, keep it. If it does not fit the file's unit,
  convert it and say so.
- **Not realistic?** If a value the lecturer gave is not realistic, or makes the task break (a
  result with many digits, a negative or zero value), say so and propose a fix before writing.
- **Changing an entry**: change only what was asked. Renaming an `id` or changing a range changes
  the tasks under existing links: tell the lecturer.

## 3. Test

```sh
npm test -- content/<subject>/<lesson>
```

- **A new scenario changes which scenario some seeds draw**, so the fingerprint test fails for
  those seeds. That is expected for a new entry. Show the lecturer which tasks change and accept
  them with `npm run fingerprints`, then run the test again.
- **Any other failure** means the entry is wrong: a value on Gegeben not as the text writes it, a
  text missing in a language, a range that gives impossible values. Fix the entry and run again
  until green.

Then run `npm run typecheck`.

## 4. Show and finish

- Tell the lecturer what was added, in their words, and show one task the new scenario draws. The
  seed gallery `#/dev/<subject>/lesson/<lesson>` in `npm run dev` shows several; find a seed that
  draws it.
- Commit the scenarios and `fingerprints.json` together, e.g. "B1 Ohm's law: an e-bike battery
  scenario".
