import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Kirchhoff } from '@quantus/api';
import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import { changed, checkStation, expectedOf, rightAnswer, type Context } from './check';
import type { Carried } from './exam/carried';
import { stationPoints } from './exam/points';
import { useDevice } from './device';
import { InfoCards } from './InfoCards';
import { loadProgress, recordSheet, saveProgress, savedSheet } from './progress';
import { fingerprint } from './worksheet/fingerprint';
import { LearnCircuit } from './LearnCircuit';
import { ProtocolView } from './ProtocolView';
import { Rich } from './Rich';
import type { Task } from './route';
import { SheetEndDialog } from './SheetEndDialog';
import { ShareLink } from './ShareLink';
import { WelcomeDialog } from './WelcomeDialog';
import { SpotlightOverlay } from './SpotlightOverlay';
import { StationCard } from './StationCard';
import { resetSheets, solvedState, wrongState } from './testing';
import { NamesContext, useLearnT, useLocalized, type Localized } from './texts';
import { FigureMarksContext } from './FigureMarksContext';
import { FigureTools } from './FigureTools';
import { FigureSlotContext } from './InFigure';
import { useFigureMarks } from './useFigureMarks';
import { changesOf, chosenModels, withRightModels } from './worksheet/answers';
import { onFigure } from './kinds';
import type { Answer, Variant, Verdict, Worksheet } from './worksheet/model';
import { drawnFrames, DRAW_ID, filledDrawing, referenceFrames, type DrawnCircuit } from './worksheet/draw';
import { renameParts } from './worksheet/rename';
import { aliases, figureNames, learnerNames, partNames, withNames } from './worksheet/names';
import { rowStatus } from './worksheet/protocol';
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
  /** The test tools shown: solve, solve up to here, reset. */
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
}

/**
 * A worksheet (design/layout.md): it fills the window under the bar, the header on top, the task
 * card and the figure on the left always in view, the stations on the right scrolling on their own;
 * on a narrow page the figure on top and the stations under it.
 */
export function WorksheetView({ worksheet: written, variants, given, drawnGiven, onGiven, view, debug, language, onNew, next = null, onNext, onOverview, progressKey, lesson, seed, route, inExam, story, after }: Props) {
  const t = useLearnT();
  const localized = useLocalized();
  const device = useDevice();
  const aids = view.aids;
  /** As far as the learner got before, if this worksheet was worked on. */
  const [print] = useState(() => fingerprint(written));
  const [{ sheet: saved, outdated }] = useState(() => savedSheet(loadProgress(), progressKey, print));
  const [elements, setElements] = useState<EditorElement[]>(saved?.elements ?? written.circuit);
  const [solution, setSolution] = useState<Kirchhoff | null>(null);
  /** The station whose change the figure shows, once it is done (A7), or whose slider moves it (A19). */
  const [preview, setPreview] = useState<string | null>(null);
  /** Where each slider stands (A19), by station. */
  const [sliders, setSliders] = useState<Record<string, number>>({});
  /** While the figure shows a change, its solution is not the task's. */
  const previewing = useRef(false);
  const solved = useCallback((next: Kirchhoff | null) => {
    if (!previewing.current) setSolution(next);
  }, []);
  const [states, setStates] = useState<Record<string, StationState>>(saved?.states ?? {});
  /** Every result checked, and how many were right, for the Protokoll. */
  const [checks, setChecks] = useState(saved?.checks ?? { checked: 0, right: 0 });
  const [started] = useState(() => saved?.started ?? Date.now());
  /** When the sheet was finished, and whether the end dialog is open. */
  const [ended, setEnded] = useState(saved?.ended);
  const [ending, setEnding] = useState(false);
  const [frame, setFrame] = useState<Frame | null>(null);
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
  const figureSlot = useMemo(() => ({ host: editorHost, onOpen: setEditing }), [editorHost]);
  /** The figure's frame and its size, which the drawing is fitted to. */
  const [figureBox, setFigureBox] = useState<HTMLDivElement | null>(null);
  const [figureSize, setFigureSize] = useState('');
  useEffect(() => {
    if (!figureBox || typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(([entry]) => setFigureSize(`${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`));
    observer.observe(figureBox);
    return () => observer.disconnect();
  }, [figureBox]);
  /**
   * The station the learner opened, or null when they closed it; undefined follows the work: the
   * station to work on now is open.
   */
  const [unfolded, setUnfolded] = useState<string | null | undefined>(undefined);
  /** Test tools (dev server only): the stations still to solve, one after the other, and a count that renews the cards. */
  const [solving, setSolving] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);

  /** The circuit the learner drew (A27) and how their parts pair with the sheet's, once it is right. */
  const drawState = states[DRAW_ID];
  const drawnRight = drawState?.solved && drawState.verdict?.kind === 'right' ? { drawn: drawState.answer as DrawnCircuit, parts: drawState.verdict.parts ?? {}, points: drawState.verdict.points } : null;
  /** The sheet in the learner's part names once they drew it. */
  const worksheet = useMemo(() => (drawnRight ? renameParts(written, drawnRight.parts, drawnRight.points) : written), [written, drawnRight?.parts, drawnRight?.points]);
  /** The frames of the figure: the learner's drawn ones, the right ones once the drawing's solution is seen, else the sheet's. */
  const sheetFrames = useMemo(
    () => (drawnRight ? drawnFrames(referenceFrames(written), drawnRight.drawn.frames) : drawState?.solutionShown ? referenceFrames(written) : written.frames),
    [written, drawnRight?.drawn, drawState?.solutionShown],
  );
  const start = inExam?.start;
  const layout = useMemo(() => layOut(start ? { ...worksheet, drawStart: start } : worksheet, device, view), [worksheet, device, view, start]);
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
  /** The figure's parts under the learner's names, by the part's id in the figure (theirs once they drew it). */
  const shownNamesKey = JSON.stringify(
    Object.fromEntries(Object.entries(partNames(written, learnerNames(states))).map(([part, name]) => [drawnRight?.parts[part] ?? part, name])),
  );
  // Kept the same object while no name changes, so the figure's labels stay as they are.
  const shownNames = useMemo(() => JSON.parse(shownNamesKey) as Record<string, string>, [shownNamesKey]);
  /** From level 3 the figure shows once the learner has drawn the circuit (A27). */
  const toDraw = slots.some((slot) => slot.id === DRAW_ID && slot.station) && !isDone(states[DRAW_ID]);
  /** A27's editor: open from the start while the circuit is still to draw, closed by "Done", opened again from either side. */
  const [drawOpen, setDrawOpen] = useState(true);
  /** The models chosen in A1 stations, by the placeholder frame they fill. */
  const models = useMemo(() => chosenModels(worksheet, states), [worksheet, states]);
  /** The circuit as the figure shows it: with the models chosen in their frames. */
  const shown = useMemo(() => [...elements, ...[...models.values()].flatMap((m) => m.elements)], [elements, models]);
  const frames = useMemo(
    () =>
      sheetFrames.map((f) => {
        const model = models.get(f.id);
        const frame = { ...f, label: local(f.label) };
        return model ? { ...frame, members: model.elements.map((e) => e.id), terminals: model.terminals ?? f.terminals, closed: false, box: undefined } : frame;
      }),
    [sheetFrames, local, models],
  );
  /** A placeholder still empty: the circuit cannot be solved yet. */
  const incomplete = sheetFrames.some((f) => f.closed && !f.members.length && !models.has(f.id));

  const update = (id: string, change: (state: StationState) => StationState) => {
    setStates((all) => ({ ...all, [id]: change(all[id] ?? FRESH) }));
    // The figure and its caption go back to the task and what the stations ask of it.
    setFrame(null);
    setPreview(null);
  };
  /** The change the figure shows, if it shows one. */
  const changes = useMemo(() => {
    const station = preview ? slots.find((slot) => slot.id === preview)?.station : null;
    if (station?.slider) {
      const { part, also = [], field, template, unit, start } = station.slider;
      const value = sliders[station.id] ?? start;
      return [part, ...also].map((id) => ({ part: id, set: { [field]: template ? template.replaceAll('{x}', String(value)) : `${value}${unit}` } }));
    }
    return station ? changesOf(station.check) : null;
  }, [preview, slots, sliders]);
  /**
   * Ausprobieren: a copy of the circuit the learner changes freely, or null. The task, its
   * solution and every check stay with the worksheet's own circuit.
   */
  const [trying, setTrying] = useState<EditorElement[] | null>(null);
  /** The figure shows something else than the task: a change worked out, or a copy tried out. */
  const apart = changes !== null || trying !== null;
  previewing.current = apart;
  const figure = useMemo(() => trying ?? (changes ? changed(shown, changes) : shown), [trying, changes, shown]);
  /**
   * Trying out shows the values at the parts, so it would give the answers away: it is offered
   * once the parts are worked through, or with the working on, never on the exam level; and it
   * needs a whole circuit.
   */
  const partsDone = layout.parts.every((part) => part.slots.every((slot) => !slot.station || isDone(states[slot.id])));
  const offerTry = view.level !== 4 && !incomplete && !changes;
  const canTry = offerTry && (partsDone || aids.working);
  const active = current(slots, states)?.station ?? undefined;
  const offered = useMemo(() => slots.flatMap((slot) => (slot.station ? [slot.station] : [])), [slots]);
  const marks = useFigureMarks({ worksheet, stations: offered, active, aids, solution, elements: shown, frames, initial: saved?.drawing });

  // Kept once the learner has done something: a worksheet only opened is not progress.
  const opened = useRef({ states, checks, own: marks.own, ended });
  useEffect(() => {
    const first = opened.current;
    if (states === first.states && checks === first.checks && marks.own === first.own && ended === first.ended) return;
    // A11 is optional: the sheet is finished without it.
    const shownStations = counted(slots).flatMap((slot) => (slot.station ? [{ id: slot.id, kind: slot.station.kind }] : []));
    const sheet = { lesson, family: worksheet.family, seed, given, fingerprint: print, states, checks, drawing: marks.own, elements, started, ...(ended ? { ended } : {}) };
    saveProgress(recordSheet(loadProgress(), progressKey, sheet, shownStations, Date.now()));
  }, [states, checks, marks.own, elements, slots, lesson, worksheet.family, seed, given, print, started, ended, progressKey]);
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
  /** The earlier results carried, set on the learner's own parts once they drew the circuit. */
  const carriedKey = JSON.stringify(inExam?.carried ? { ...inExam.carried, changes: inExam.carried.changes.map((c) => ({ ...c, part: drawnRight?.parts[c.part] ?? c.part })) } : null);
  const carried = useMemo(() => JSON.parse(carriedKey) as Carried | null, [carriedKey]);
  /** What values are checked against: the circuit, its solution, and every value asked for. */
  const context = useMemo<Context>(
    () => ({
      elements: shown,
      solution,
      others: slots.flatMap((slot) => (slot.station?.check.type === 'value' ? [{ title: slot.station.title, check: slot.station.check }] : [])),
      drawing: marks.drawing,
      aliases: nameAliases,
      carried,
    }),
    [shown, solution, slots, marks.drawing, nameAliases, carried],
  );
  // Test tools: solve the stations queued, one a render; a station on the figure waits for the
  // figure's solution, which a drawing or model solved before it brings.
  // The right answer is entered as the learner would and checked, so it shows in the station.
  useEffect(() => {
    if (!solving.length) return;
    const [id, ...rest] = solving;
    const station = slots.find((slot) => slot.id === id)?.station;
    if (station && onFigure(station.check) && !solution) return;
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
        if (id === DRAW_ID) setElements(withRightModels(written));
        if (onFigure(open.check)) marks.showSolution(open);
      }
      setSolving(rest);
      setRevision((r) => r + 1);
    })();
    return () => {
      current = false;
    };
  }, [solving, solution, slots, states]); // eslint-disable-line react-hooks/exhaustive-deps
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

  /** What the figure expects now: the station to work on says so, or the worksheet. */
  const caption = current(slots, states)?.station?.caption ?? worksheet.caption;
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
      editor={slot.id === DRAW_ID ? { open: drawOpen && toDraw, onOpen: setDrawOpen } : undefined}
      // Kept with the sheet, without what a step of the learner resets (`update`): the figure stays as it is.
      onDraft={(draft) => setStates((all) => ({ ...all, [slot.id]: { ...(all[slot.id] ?? FRESH), draft } }))}
      onChecked={(answer, verdict) => {
        update(slot.id, (state) => checked(state, answer, verdict));
        // Right, the station stays open to show its feedback; the next one is marked until the learner opens it.
        if (verdict.kind === 'right') setUnfolded(slot.id);
        // The circuit drawn right becomes the figure.
        if (slot.id === DRAW_ID && verdict.kind === 'right' && slot.station?.check.type === 'draw')
          setElements(filledDrawing((answer as DrawnCircuit).elements, slot.station.check, verdict.parts ?? {}));
        if (slot.station && onFigure(slot.station.check)) marks.setWrong(new Set(verdict.kind === 'marks' ? verdict.wrong : []));
        if (verdict.kind !== 'unreadable') setChecks((c) => ({ checked: c.checked + 1, right: c.right + (verdict.kind === 'right' ? 1 : 0) }));
      }}
      cards={worksheet.cards}
      onOpenCard={setCard}
      previewing={preview === slot.id}
      onPreview={() => {
        setPreview((open) => (open === slot.id ? null : slot.id));
        setFrame(null);
      }}
      onHint={() => update(slot.id, (state) => ({ ...state, hints: Math.min(3, state.hints + 1) }))}
      onShowSolution={() => {
        update(slot.id, (state) => ({ ...state, solutionShown: true }));
        if (slot.id === DRAW_ID) setElements(withRightModels(written));
        if (slot.station) marks.showSolution(slot.station);
      }}
      language={language}
      explore={
        slot.station?.slider && {
          value: sliders[slot.id] ?? slot.station.slider.start,
          onValue: (value) => {
            setSliders((all) => ({ ...all, [slot.id]: value }));
            // The figure follows the slider.
            setPreview(slot.id);
            setFrame(null);
          },
        }
      }
      working={aids.working}
      help={helpOffered(view)}
      // In exam mode a station shows its points instead of its badge.
      points={inExam?.points && slot.station?.kind !== 'A11' ? stationPoints(states[slot.id]) : undefined}
      test={
        debug && slot.station
          ? {
              onSolve: () => setSolving([slot.id]),
              onSolveUpTo: () => solveUpTo(slot.id),
              onWrong: slot.station.check.type === 'value' ? () => void enterWrong(slot) : undefined,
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
          <div className="learn-controls">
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
            <button className="learn-primary" onClick={onNew}>
              {t('newTask')}
            </button>
            {worksheet.cards.length > 0 && <button onClick={() => setCard(worksheet.cards[0].id)}>{t('cards')}</button>}
            <button onClick={() => setSharing(true)}>{t('share')}</button>
          </div>
        </header>
      )}
      <div className="learn-columns">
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
          <div className={trying ? 'learn-circuit trying' : 'learn-circuit'} ref={setFigureBox}>
            {toDraw ? (
              <div className="learn-figure-hidden">
                <p className="learn-muted">{t('draw.first')}</p>
                <button type="button" className="learn-primary" onClick={() => (setUnfolded(DRAW_ID), setDrawOpen(true))}>
                  {t('draw.open')}
                </button>
              </div>
            ) : (
            <>
            <div className="learn-figure-bar">
              {trying ? (
                <>
                  <span className="learn-muted learn-try-hint" title={t('try.hint')}>
                    {t('try.hint')}
                  </span>
                  <button type="button" onClick={() => setTrying(shown)}>
                    {t('try.reset')}
                  </button>
                  <button type="button" className="learn-primary" onClick={() => setTrying(null)}>
                    {t('try.done')}
                  </button>
                </>
              ) : (
                <>
                  {!changes && <FigureTools tools={marks.tools} tool={marks.tool} onTool={marks.setTool} />}
                  {offerTry && (
                    <button
                      type="button"
                      className="learn-try"
                      disabled={!canTry}
                      title={canTry ? undefined : t('try.later')}
                      onClick={() => (setTrying(shown), marks.setTool(null), setPreview(null))}
                    >
                      {t('try.start')}
                    </button>
                  )}
                </>
              )}
            </div>
            <LearnCircuit
              elements={figure}
              // Only the worksheet's own parts change, such as a flipped arrow; a model stays as
              // chosen, and a change shown is not the task's. Tried out, the copy changes.
              onChange={(next) => (trying ? setTrying(next) : !changes && setElements((own) => next.filter((e) => own.some((o) => o.id === e.id))))}
              editable={trying !== null}
              incomplete={incomplete}
              values={apart}
              marked={trying ? undefined : changes ? changes.map((c) => c.part) : marks.drawing.tapped ? [marks.drawing.tapped] : undefined}
              aids={apart ? aids : marks.aids}
              language={language}
              onSolved={solved}
              frameSize={figureSize}
              partNames={shownNames}
              learner={apart ? undefined : marks.learner}
              drawing={apart ? undefined : marks.drawn}
              wrong={marks.wrong}
              taps={apart ? undefined : marks.taps}
              draw={!apart && marks.tool ? { tool: marks.tool, onStroke: marks.onStroke } : undefined}
              frames={trying ? frames.map((f) => ({ ...f, members: f.members.filter((id) => trying.some((e) => e.id === id)) })) : frames}
              onTapFrame={(tapped) => {
                setFrame(tapped);
                const linked = worksheet.frameCards?.[tapped.id];
                if (linked) setCard(linked);
              }}
              caption={
                trying
                  ? t('try.caption')
                  : frame
                    ? t('frame.tapped', { label: frame.label })
                    : changes
                      ? t(preview && slots.find((slot) => slot.id === preview)?.station?.slider ? 'explore.caption' : 'preview.caption')
                      : <Rich text={local(caption)} />
              }
            />
            </>
            )}
          </div>
          <div className="learn-figure-host" ref={setEditorHost} />
        </div>
        <div className="learn-stations">
          {debug && (
            <div className="learn-row learn-test">
              <span>Test</span>
              <button type="button" onClick={() => setSolving(slots.map((slot) => slot.id))} disabled={solving.length > 0}>
                {solving.length ? `Solving… (${solving.length})` : inExam ? 'Solve part' : 'Solve sheet'}
              </button>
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
      {sharing && <ShareLink route={route} level={view.level} onClose={() => setSharing(false)} />}
      {card && <InfoCards cards={worksheet.cards} open={card} onOpen={setCard} onClose={() => setCard(null)} />}
    </div>
  );
  const figureMarks = { tools: marks.tools, tool: marks.tool, setTool: marks.setTool, own: marks.own, wrong: marks.wrong, strokeOn: marks.strokeOn, language };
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
