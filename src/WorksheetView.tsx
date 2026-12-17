import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { checkStation, expectedOf, rightAnswer, type Context } from './check';
import type { Carried } from './exam/carried';
import { stationPoints } from './exam/points';
import { useDevice } from './device';
import { InfoCards, useCardTargets } from './InfoCards';
import { loadProgress, recordSheet, saveProgress, savedSheet } from './progress';
import { fingerprint } from './worksheet/fingerprint';
import { ProtocolView } from './ProtocolView';
import { Rich } from './Rich';
import { routeHash, type BookMode, type Task } from './route';
import { SheetEndDialog } from './SheetEndDialog';
import { ShareLink } from './ShareLink';
import { SheetControls } from './SheetControls';
import { WelcomeDialog } from './WelcomeDialog';
import { SpotlightOverlay } from './SpotlightOverlay';
import { StationCard } from './StationCard';
import { resetSheets, solvedState, wrongState } from './testing';
import { NamesContext, useLearnT, useLocalized, type Localized } from './texts';
import { FigureMarksContext } from './figures/circuit/FigureMarksContext';
import { FigureSlotContext } from './InFigure';
import type { Answer, Variant, Verdict, Worksheet } from './worksheet/model';
import { DRAW_ID, type DrawnCircuit } from './worksheet/draw';
import { CircuitFigureView } from './figures/circuit/CircuitFigureView';
import { LogicFigureView } from './figures/logic/LogicFigureView';
import { logicFigureOf } from '@sdk/model';
import { useCircuitFigure, useCircuitSheet, withDrawStart } from './figures/circuit/useCircuitFigure';
import { aliases, figureNames, learnerNames, withNames } from './worksheet/names';
import { rowStatus } from './worksheet/protocol';
import { useSubject } from './subjects';
import { clampSplit, loadSplit, saveSplit, SPLIT_MAX, SPLIT_MIN } from './split';
import { resultMode } from './teacher/resultCode';
import { checked, counted, current, FRESH, helpOffered, isDone, layOut, optional, slotsOf, statusOf, waitingFor, type Slot, type StationState, type View } from './worksheet/state';

interface Props {
  worksheet: Worksheet;
  /** The choices for "Gegeben", the one chosen (null: drawn at random), the one drawn, and the switch. */
  variants: Variant[];
  given: string | null;
  drawnGiven: string;
  onGiven(given: string | null): void;
  /** The level and the aids the editor draws. */
  view: View;
  /** Teacher mode: the level fixed in the shared link, and solving a station or the sheet. */
  teacher: boolean;
  /** The test tools shown: reset, a new seed, a wrong value, the console. */
  debug: boolean;
  language: string;
  /** Draws a new task: the same worksheet afresh. */
  onNew(): void;
  /** The lesson to go on with when the sheet is finished (null: the start page), and the way there. */
  next?: Localized | null;
  onNext?(): void;
  /** Back to the start page. */
  onOverview?(): void;
  /** Where its progress is kept (`sheetKey`), the lesson it counts for, and the seed that drew it. */
  progressKey: string;
  lesson: string;
  seed: string;
  /** The route that gives this task again, for the teacher's link. */
  route: Task;
  /**
   * In an exam: the part's letter, the results carried, points instead of badges, the drawing it
   * starts with, and what follows once its last station is done (the exam's own dialog).
   */
  inExam?: { letter: string; carried: Carried | null; points: boolean; start?: DrawnCircuit | null; onFinished?(): void };
  /** In an exam: the whole story with every part's task, folded at the foot of the task card. */
  story?: ReactNode;
  /** In an exam: what follows the stations, its Protokoll. */
  after?: ReactNode;
  /** The Formelsammlung as a teacher's link sets it: only cards, or closed (no cards at all). */
  book?: BookMode;
}

/**
 * A worksheet (design/layout.md): it fills the window under the bar, the header on top, the task
 * card and the figure on the left always in view, the stations on the right scrolling on their own;
 * on a narrow page the figure on top and the stations under it.
 */
export function WorksheetView({ worksheet: written, variants, given, drawnGiven, onGiven, view, teacher, debug, language, onNew, next = null, onNext, onOverview, progressKey, lesson, seed, route, inExam, story, after, book }: Props) {
  const t = useLearnT();
  const localized = useLocalized();
  const subject = useSubject();
  const device = useDevice();
  const aids = view.aids;
  /** As far as the learner got before, if this worksheet was worked on. */
  const [print] = useState(() => fingerprint(written));
  const [{ sheet: saved, outdated }] = useState(() => savedSheet(loadProgress(), progressKey, print));
  const [states, setStates] = useState<Record<string, StationState>>(saved?.states ?? {});
  /** Every result checked, and how many were right, for the Protokoll. */
  const [checks, setChecks] = useState(saved?.checks ?? { checked: 0, right: 0 });
  const [started] = useState(() => saved?.started ?? Date.now());
  /** When the sheet was finished, and whether the end dialog is open. */
  const [ended, setEnded] = useState(saved?.ended);
  const [ending, setEnding] = useState(false);
  /** The info card shown in the overlay, or null while it is closed. */
  const [card, setCard] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  /** The Einführung's word before the sheet, until it is closed; the spotlights wait for it. */
  const [welcoming, setWelcoming] = useState(!!(written.learn || written.welcome));
  /** Where a station's editor takes the figure's place, and whether one is open there. */
  const [editorHost, setEditorHost] = useState<HTMLElement | null>(null);
  const [editing, setEditing] = useState(false);
  /** On a phone: the task card shown whole, not folded to its first line. */
  const [taskUnfolded, setTaskUnfolded] = useState(false);
  // The stations' share of the width beside a figure, dragged by the learner, kept per subject.
  const [split, setSplit] = useState(() => loadSplit(subject.id));
  const [dragging, setDragging] = useState(false);
  const columns = useRef<HTMLDivElement>(null);
  const figureSlot = useMemo(() => ({ host: editorHost, onOpen: setEditing }), [editorHost]);
  /**
   * The station the learner opened, or null when they closed it; undefined follows the work: the
   * station to work on now is open.
   */
  const [unfolded, setUnfolded] = useState<string | null | undefined>(undefined);
  /** Test tools (dev server only): the stations still to solve, one after the other, and a count that renews the cards. */
  const [solving, setSolving] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);

  /** The sheet in the learner's part names once they drew its circuit. */
  const circuitSheet = useCircuitSheet(written, states);
  const worksheet = circuitSheet.worksheet;
  /** What the sheet links as cards: its info cards and the topics of the book. */
  const linked = useCardTargets(worksheet.cards, worksheet.topics);
  const targets = book === 'closed' ? [] : linked;
  const start = inExam?.start;
  const layout = useMemo(() => layOut(withDrawStart(worksheet, start), device, view), [worksheet, device, view, start]);
  // The task card lists every part's sub-task, a), b), c), under the scenario, as on paper.
  const subtasks = layout.parts.filter((part) => part.slots.length > 0 && part.task);
  /** The quantities' names: the learner's where they gave one, else the figure's. */
  const names = useMemo(() => ({ ...figureNames(worksheet), ...learnerNames(states) }), [worksheet, states]);
  // The cards below get the names from the context; the sheet itself is outside it.
  const local = (text: Localized) => withNames(localized(text), names);
  // Only a name changed makes new aliases: the context stays while the learner works on.
  const aliasKey = JSON.stringify(aliases(figureNames(worksheet), learnerNames(states)));
  const nameAliases = useMemo(() => JSON.parse(aliasKey) as Record<string, string>, [aliasKey]);
  const slots = useMemo(() => slotsOf(layout), [layout]);
  const active = current(slots, states)?.station ?? undefined;
  /** The circuit figure, if the sheet has one: what it shows, its marks, and what the stations are checked against there. */
  const circuit = useCircuitFigure({
    written,
    sheet: circuitSheet,
    saved: saved ?? null,
    states,
    layout,
    slots,
    active,
    view,
    local,
    learnerNames: learnerNames(states),
    carried: inExam?.carried,
  });
  const { marks } = circuit;

  const update = (id: string, change: (state: StationState) => StationState) => {
    setStates((all) => ({ ...all, [id]: change(all[id] ?? FRESH) }));
    // The figure and its caption go back to the task and what the stations ask of it.
    circuit.reset();
  };

  // Kept once the learner has done something: a worksheet only opened is not progress.
  const opened = useRef({ states, checks, own: marks.own, ended });
  useEffect(() => {
    const first = opened.current;
    if (states === first.states && checks === first.checks && marks.own === first.own && ended === first.ended) return;
    // A11 is optional: the sheet is finished without it.
    const shownStations = counted(slots).flatMap((slot) => (slot.station ? [{ id: slot.id, kind: slot.station.kind }] : []));
    const sheet = { subject: subject.id, lesson, family: worksheet.family, seed, given, fingerprint: print, states, checks, drawing: marks.own, elements: circuit.elements, started, ...(ended ? { ended } : {}) };
    saveProgress(recordSheet(loadProgress(), progressKey, sheet, shownStations, Date.now()));
  }, [states, checks, marks.own, circuit.elements, slots, subject.id, lesson, worksheet.family, seed, given, print, started, ended, progressKey]);
  /** The stations that count, and how many are done; every one done, Weiterdenken too, ends the sheet. */
  const toCount = counted(slots);
  const doneCount = toCount.filter((slot) => isDone(states[slot.id])).length;
  const allDone = toCount.length > 0 && doneCount === toCount.length;
  const wasAllDone = useRef(allDone);
  /** "Finish": the time stops, if it still ran. */
  const finish = () => {
    setEnded((at) => at ?? Date.now());
    setEnding(true);
  };
  useEffect(() => {
    // Only on the step to all done here, not for a sheet that was done when it was opened; the
    // time is taken now, even if the learner finished early and went on.
    if (allDone && !wasAllDone.current) {
      if (inExam) inExam.onFinished?.();
      else {
        setEnded(Date.now());
        setEnding(true);
      }
    }
    wasAllDone.current = allDone;
  }, [allDone]); // eslint-disable-line react-hooks/exhaustive-deps
  /** What answers are checked against: the figure, and every value asked for. */
  const context = useMemo<Context>(
    () => ({
      ...circuit.context,
      others: slots.flatMap((slot) => (slot.station?.check.type === 'value' ? [{ title: slot.station.title, check: slot.station.check }] : [])),
      aliases: nameAliases,
    }),
    [circuit.context, slots, nameAliases],
  );
  // Test tools: solve the stations queued, one a render; a station on the figure waits for the
  // figure's solution, which a drawing or model solved before it brings.
  // The right answer is entered as the learner would and checked, so it shows in the station.
  useEffect(() => {
    if (!solving.length) return;
    const [id, ...rest] = solving;
    const station = slots.find((slot) => slot.id === id)?.station;
    if (station && circuit.waits(station)) return;
    let current = true;
    void (async () => {
      const open = station && !isDone(states[id]) ? station : null;
      let right: { answer: Answer; verdict: Verdict } | null = null;
      if (open && id !== DRAW_ID) {
        const answer = await rightAnswer(open.check, context, language);
        const verdict = answer === null ? null : await checkStation(open.check, answer, context);
        if (answer !== null && verdict?.kind === 'right') right = { answer, verdict };
      }
      if (!current) return;
      if (open) {
        update(id, (state) => solvedState(open, written, state, localized, right));
        circuit.solvedByTools(id, open);
      }
      setSolving(rest);
      setRevision((r) => r + 1);
    })();
    return () => {
      current = false;
    };
  }, [solving, context.solution, slots, states]); // eslint-disable-line react-hooks/exhaustive-deps
  const solveUpTo = (id: string) => {
    const k = slots.findIndex((slot) => slot.id === id);
    setSolving(slots.slice(0, k + 1).map((slot) => slot.id));
  };
  const enterWrong = async (slot: Slot) => {
    const check = slot.station?.check;
    if (check?.type !== 'value') return;
    const right = await expectedOf(check, context);
    if (!right) return;
    update(slot.id, (state) => wrongState(state, `1.2\\cdot ${right.result}`));
    setRevision((r) => r + 1);
  };

  /** What the figure expects now: the station to work on says so, or the figure. */
  const caption = active?.caption ?? circuit.figure?.caption;
  /** The logic figure, if the sheet has one. */
  const logicFigure = logicFigureOf(worksheet);
  const openId = unfolded === undefined ? current(slots, states)?.id : unfolded;
  /** The spotlights the learner put away, by station: their indices. */
  const [unlit, setUnlit] = useState<Record<string, number[]>>({});
  const spotlights = openId ? worksheet.spotlights?.[openId] : undefined;

  const stationCard = (slot: Slot) => (
    <StationCard
      // A station asked another way on another level is a new card.
      key={`${slot.id}:${slot.station?.check.type ?? ''}:${revision}`}
      slot={slot}
      status={statusOf(slot, slots, states)}
      waitingFor={waitingFor(slot, slots, states)}
      state={states[slot.id] ?? FRESH}
      context={context}
      open={openId === slot.id}
      next={openId !== slot.id && current(slots, states)?.id === slot.id}
      onToggle={() => setUnfolded(openId === slot.id ? null : slot.id)}
      editor={circuit.editorOf(slot)}
      // Kept with the sheet, without what a step of the learner resets (`update`): the figure stays as it is.
      onDraft={(draft) => setStates((all) => ({ ...all, [slot.id]: { ...(all[slot.id] ?? FRESH), draft } }))}
      onChecked={(answer, verdict) => {
        update(slot.id, (state) => checked(state, answer, verdict));
        // Right, the station stays open to show its feedback; the next one is marked until the learner opens it.
        if (verdict.kind === 'right') setUnfolded(slot.id);
        circuit.checked(slot, answer, verdict);
        if (verdict.kind !== 'unreadable') setChecks((c) => ({ checked: c.checked + 1, right: c.right + (verdict.kind === 'right' ? 1 : 0) }));
      }}
      cards={targets}
      onOpenCard={setCard}
      previewing={circuit.preview === slot.id}
      onPreview={() => circuit.togglePreview(slot.id)}
      onHint={() => update(slot.id, (state) => ({ ...state, hints: Math.min(3, state.hints + 1) }))}
      onShowSolution={() => {
        update(slot.id, (state) => ({ ...state, solutionShown: true }));
        circuit.solutionShown(slot);
      }}
      language={language}
      explore={slot.station?.slider && { value: circuit.sliders[slot.id] ?? slot.station.slider.start, onValue: (value) => circuit.slide(slot.id, value) }}
      working={aids.working}
      help={helpOffered(view)}
      // In exam mode a station shows its points instead of its badge.
      points={inExam?.points && slot.station?.kind !== 'A11' ? stationPoints(states[slot.id]) : undefined}
      test={
        (teacher || debug) && slot.station
          ? {
              onSolve: () => setSolving([slot.id]),
              onSolveUpTo: () => solveUpTo(slot.id),
              onWrong: debug && slot.station.check.type === 'value' ? () => void enterWrong(slot) : undefined,
            }
          : undefined
      }
    />
  );

  const sheet = (
    <div className={inExam ? 'learn-exam-part' : 'learn-worksheet'}>
      {!inExam && (
        <header className="learn-sheet-header">
          <div>
            <h1>{local(worksheet.title)}</h1>
            <p className="learn-muted">{local(worksheet.intro)}</p>
          </div>
          <SheetControls onNew={onNew}>
            <label className="learn-given">
              {t('given')}
              <select value={given ?? ''} onChange={(e) => onGiven(e.target.value || null)} disabled={variants.length < 2}>
                <option value="">
                  {t('given.random')}
                  {variants.length > 1 && `: ${local(variants.find((v) => v.id === drawnGiven)?.label ?? { en: '' })}`}
                </option>
                {variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {local(variant.label)}
                  </option>
                ))}
              </select>
            </label>
            {targets.length > 0 && <button onClick={() => setCard(targets[0].id)}>{t('cards')}</button>}
            <button onClick={() => setSharing(true)}>{t('share')}</button>
          </SheetControls>
        </header>
      )}
      <div
        ref={columns}
        className={['learn-columns', !(circuit.figure || logicFigure) && 'no-figure', dragging && 'dragging'].filter(Boolean).join(' ')}
        style={split === undefined || !(circuit.figure || logicFigure) ? undefined : ({ '--stations': `${(split * 100).toFixed(1)}%` } as CSSProperties)}
      >
        <div className={editing ? 'learn-left editing' : 'learn-left'}>
          <section className={taskUnfolded ? 'learn-taskcard unfolded' : 'learn-taskcard'} aria-label={t('task')}>
            <div className="learn-taskcard-head">
              <h2>{inExam ? t('exam.part', { letter: inExam.letter }) : t('task')}</h2>
              {/* On a phone the task is folded to a line above the figure. */}
              <button type="button" className="learn-link learn-task-fold" aria-expanded={taskUnfolded} onClick={() => setTaskUnfolded((open) => !open)}>
                {taskUnfolded ? t('task.fold') : t('task.unfold')}
              </button>
            </div>
            {outdated && <p className="learn-updated">{t('task.updated')}</p>}
            <p>
              <Rich text={local(worksheet.scenario)} />
            </p>
            {subtasks.length > 0 && (
              <ol className="learn-subtasks">
                {subtasks.map((part, index) => {
                  const title = local(part.title);
                  const letter = /^\s*([a-z]\))\s/.exec(title)?.[1];
                  return (
                    <li key={index}>
                      <span className="learn-subtask-label">{letter ?? <Rich text={`${title}:`} />}</span>{' '}
                      <Rich text={local(part.task!)} />
                    </li>
                  );
                })}
              </ol>
            )}
            {story}
          </section>
          {circuit.figure && (
            <CircuitFigureView
              state={circuit}
              caption={caption && <Rich text={local(caption)} />}
              aids={aids}
              language={language}
              onDraw={() => setUnfolded(DRAW_ID)}
              onCard={setCard}
            />
          )}
          {logicFigure && <LogicFigureView figure={logicFigure} caption={<Rich text={local(active?.caption ?? logicFigure.caption)} />} />}
          <div className="learn-figure-host" ref={setEditorHost} />
        </div>
        {(circuit.figure || logicFigure) && (
          <div
            className="learn-splitter"
            role="separator"
            aria-orientation="vertical"
            aria-label={t('split')}
            aria-valuemin={Math.round(SPLIT_MIN * 100)}
            aria-valuemax={Math.round(SPLIT_MAX * 100)}
            aria-valuenow={split === undefined ? undefined : Math.round(split * 100)}
            tabIndex={0}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragging(true);
            }}
            onPointerMove={(event) => {
              if (!dragging || !columns.current) return;
              const box = columns.current.getBoundingClientRect();
              if (box.width > 0) setSplit(clampSplit((box.right - event.clientX) / box.width));
            }}
            onPointerUp={() => {
              if (!dragging) return;
              setDragging(false);
              saveSplit(subject.id, split);
            }}
            onLostPointerCapture={() => setDragging(false)}
            onDoubleClick={() => {
              setSplit(undefined);
              saveSplit(subject.id, undefined);
            }}
            onKeyDown={(event) => {
              const now = split ?? columns.current!.querySelector<HTMLElement>('.learn-stations')!.offsetWidth / Math.max(1, columns.current!.offsetWidth);
              const next = { ArrowLeft: now + 0.02, ArrowRight: now - 0.02, Home: SPLIT_MAX, End: SPLIT_MIN }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              setSplit(clampSplit(next));
              saveSplit(subject.id, next);
            }}
          />
        )}
        <div className="learn-stations">
          {(teacher || debug) && (
            <div className="learn-row learn-tools">
              <span>{t('tools')}</span>
              <button type="button" onClick={() => setSolving(slots.map((slot) => slot.id))} disabled={solving.length > 0}>
                {solving.length ? t('tools.solving', { count: String(solving.length) }) : t(inExam ? 'tools.solvePart' : 'tools.solveSheet')}
              </button>
            </div>
          )}
          {debug && (
            <div className="learn-row learn-test">
              <span>Test</span>
              <button type="button" onClick={() => resetSheets([progressKey])}>
                {inExam ? 'Reset part' : 'Reset sheet'}
              </button>
              {!inExam && (
                <button type="button" onClick={onNew} title={`Seed ${seed}`}>
                  New seed ({seed})
                </button>
              )}
              <button type="button" onClick={() => console.log(`${lesson} ?seed=${seed}`, written)}>
                Log to console
              </button>
              {!inExam && !route.from?.length && <a href={routeHash({ kind: 'gallery', subject: subject.id, id: lesson })}>Seed gallery</a>}
            </div>
          )}
          {layout.parts.map((part, index) => part.slots.length > 0 && (
            <section key={index}>
              <h2 className="learn-part">
                <Rich text={local(part.title)} />
              </h2>
              {part.task && (
                <p className="learn-part-task">
                  <Rich text={local(part.task)} />
                </p>
              )}
              {part.slots.map(stationCard)}
            </section>
          ))}
          {layout.further.length > 0 && (
            <section>
              <h2 className="learn-part">{t('further')}</h2>
              <p className="learn-muted">{t('further.intro')}</p>
              {layout.further.map(stationCard)}
            </section>
          )}
          {!inExam && (
            <ProtocolView
              started={started}
              task={{ kind: 'lesson', subject: route.subject, id: route.id, seed, given: given ?? undefined, from: route.from, level: view.level, fingerprint: print }}
              mode={resultMode(teacher, debug)}
              ended={ended}
              onNew={onNew}
              onFinish={finish}
              protocol={{
                title: local(worksheet.title),
                ...checks,
                rows: slots.map((slot) => {
                  const state = states[slot.id] ?? FRESH;
                  return {
                    number: slot.number,
                    title: slot.station ? local(slot.station.title) : '',
                    status: rowStatus(statusOf(slot, slots, states), state.tries, state.hints, optional(slot.station)),
                    tries: state.tries,
                    hints: state.hints,
                    warnings: state.warnings ?? 0,
                  };
                }),
              }}
            />
          )}
          {after}
        </div>
      </div>
      {welcoming && <WelcomeDialog title={worksheet.title} learn={written.learn} text={written.welcome} onClose={() => setWelcoming(false)} />}
      {ending && !inExam && (
        <SheetEndDialog
          title={worksheet.title}
          seconds={Math.max(0, ((ended ?? Date.now()) - started) / 1000)}
          done={doneCount}
          total={toCount.length}
          next={next}
          onNext={() => (setEnding(false), onNext?.())}
          onOverview={() => (setEnding(false), onOverview?.())}
          onNew={() => (setEnding(false), onNew())}
          onClose={() => setEnding(false)}
        />
      )}
      {sharing && <ShareLink route={route} level={view.level} teacher={teacher} onClose={() => setSharing(false)} />}
      {card && book !== 'closed' && (
        // In exam mode and at level 4 the cards stand alone, as a printed Formelsammlung.
        <InfoCards cards={worksheet.cards} topics={worksheet.topics} open={card} onOpen={setCard} onClose={() => setCard(null)} cardsOnly={book === 'cards' || view.level === 4 || !!inExam?.points} />
      )}
    </div>
  );
  const figureMarks = { ...circuit.figureMarks, language };
  return (
    <NamesContext.Provider value={names}>
      <FigureMarksContext.Provider value={figureMarks}>
        <FigureSlotContext.Provider value={figureSlot}>
          {sheet}
          {spotlights && !welcoming && (
            <SpotlightOverlay
              key={openId}
              spotlights={spotlights}
              hidden={unlit[openId!] ?? []}
              checked={!!states[openId!]?.verdict || isDone(states[openId!])}
              done={isDone(states[openId!])}
              onHide={(k) => setUnlit((all) => ({ ...all, [openId!]: [...(all[openId!] ?? []), k] }))}
            />
          )}
        </FigureSlotContext.Provider>
      </FigureMarksContext.Provider>
    </NamesContext.Provider>
  );
}
