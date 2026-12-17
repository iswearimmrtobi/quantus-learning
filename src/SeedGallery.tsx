import { useEffect, useMemo, useRef, useState } from 'react';
import { newSeed } from '@sdk/random';
import { GALLERY_SEEDS, solveSheet, type Solved } from './gallery';
import { Rich } from './Rich';
import { routeHash } from './route';
import { LEVELS, type Level } from './settings';
import type { Subject } from './subjects';
import { useLocalized } from './texts';
import { makeSheet } from './worksheet/sheet';
import type { Worksheet, WorksheetGenerator } from './worksheet/model';
import { layOut, optional, slotsOf, viewOf } from './worksheet/state';

interface Props {
  subject: Subject;
  lesson: WorksheetGenerator;
  language: string;
}

/** A cell's key: seed, variant and level. */
const keyOf = (seed: string, given: string, level: Level) => `${seed}|${given}|${level}`;

/** A cell of the gallery: the sheet a seed draws in a variant, or why it could not be drawn. */
type Cell = { given: string; worksheet: Worksheet; error?: undefined } | { given: string; worksheet?: undefined; error: string };

/** The sheet `seed` draws in `given`; a lesson that fails to draw (a pack's lesson can) says why in its cell. */
function drawCell(lesson: WorksheetGenerator, seed: string, given: string): Cell {
  try {
    return { given, worksheet: makeSheet(lesson, seed, given) };
  } catch (error) {
    return { given, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * The seed gallery (`#/dev/<subject>/lesson/<id>`, debug mode): the sheets a lesson draws, a row
 * per seed and a column per variant of Gegeben, each with its task card and a link to it on every
 * level; "Solve all" answers every station as the test tools would and marks what fails. A sheet
 * that cannot be drawn shows why in its cell. A debug
 * tool, in English like the test tools.
 */
export function SeedGallery({ subject, lesson, language }: Props) {
  const local = useLocalized();
  const [seeds, setSeeds] = useState(GALLERY_SEEDS);
  const [typed, setTyped] = useState(GALLERY_SEEDS.join(' '));
  const [solved, setSolved] = useState<Record<string, Solved>>({});
  const [solving, setSolving] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const sheets = useMemo(
    () => seeds.map((seed) => ({ seed, cells: lesson.given.map((variant) => drawCell(lesson, seed, variant.id)) })),
    [lesson, seeds],
  );

  const takeSeeds = (next: string[]) => {
    const unique = [...new Set(next.filter(Boolean))];
    setSeeds(unique);
    setTyped(unique.join(' '));
  };

  const solveAll = async () => {
    setSolving(true);
    setSolved({});
    for (const { seed, cells } of sheets)
      for (const { given, worksheet } of cells) {
        if (!worksheet) continue;
        for (const level of LEVELS) {
          const result = await solveSheet(worksheet, level, language);
          if (!live.current) return;
          setSolved((all) => ({ ...all, [keyOf(seed, given, level)]: result }));
        }
      }
    setSolving(false);
  };

  const done = Object.values(solved);
  const failing = done.filter((s) => s.wrong.length).length;
  const undrawn = sheets.reduce((n, { cells }) => n + cells.filter((c) => c.error).length, 0);

  return (
    <div className="learn-gallery">
      <h1>
        Seed gallery: {lesson.family} {local(lesson.title)}
      </h1>
      <p className="learn-muted">
        Every seed in every variant of Gegeben; a link per level opens the sheet. “Solve all” answers each station as “Solve sheet” does: ✓ right, ✋ by hand (no one
        right answer, or on the figure), ✗ the right answer did not check.
      </p>
      <form
        className="learn-row learn-test"
        onSubmit={(e) => {
          e.preventDefault();
          takeSeeds(typed.split(/[\s,]+/));
        }}
      >
        <label>
          Seeds <input value={typed} onChange={(e) => setTyped(e.target.value)} spellCheck={false} size={40} />
        </label>
        <button type="submit">Show</button>
        <button type="button" onClick={() => takeSeeds([...seeds, ...Array.from({ length: 4 }, newSeed)])}>
          4 more
        </button>
        <button type="button" onClick={() => void solveAll()} disabled={solving}>
          {solving ? `Solving… (${done.length}/${seeds.length * lesson.given.length * LEVELS.length})` : 'Solve all'}
        </button>
        {undrawn > 0 && <span className="learn-gallery-undrawn">✗ {undrawn} not drawn</span>}
        {done.length > 0 && !solving && <span>{failing ? `✗ ${failing} sheet${failing > 1 ? 's' : ''} with a failing station` : '✓ all solved'}</span>}
        <a href={routeHash({ kind: 'lessons', subject: subject.id })}>Back to {local(subject.title)}</a>
      </form>
      <div className="learn-gallery-scroll">
        <table>
          <thead>
            <tr>
              <th>Seed</th>
              {lesson.given.map((v) => (
                <th key={v.id}>
                  {local(v.label)} <code>{v.id}</code>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheets.map(({ seed, cells }) => (
              <tr key={seed}>
                <th>
                  <code>{seed}</code>
                </th>
                {cells.map(({ given, worksheet, error }) =>
                  !worksheet ? (
                    <td key={given} className="learn-gallery-error">
                      ✗ {error}
                    </td>
                  ) : (
                    <td key={given}>
                      <div className="learn-gallery-task">
                        <Rich text={local(worksheet.scenario)} />
                      </div>
                      <div className="learn-gallery-levels">
                        {LEVELS.map((level) => {
                          const result = solved[keyOf(seed, given, level)];
                          const count = slotsOf(layOut(worksheet, 'desktop', viewOf(level))).filter((slot) => slot.station && !optional(slot.station)).length;
                          const mark = !result ? '' : result.wrong.length ? `✗${result.wrong.length}` : `✓${result.right.length}${result.byHand.length ? ` ✋${result.byHand.length}` : ''}`;
                          const title = result
                            ? [...result.wrong.map((w) => `✗ ${w.id}: ${w.why}`), ...(result.byHand.length ? [`✋ ${result.byHand.join(', ')}`] : [])].join('\n') || 'all right'
                            : `${count} stations`;
                          return (
                            <a
                              key={level}
                              className={result?.wrong.length ? 'learn-gallery-wrong' : result ? 'learn-gallery-right' : undefined}
                              href={routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id, seed, given, level })}
                              title={title}
                            >
                              L{level} · {count}
                              {mark && ` ${mark}`}
                            </a>
                          );
                        })}
                      </div>
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
