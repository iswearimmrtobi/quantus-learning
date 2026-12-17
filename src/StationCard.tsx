import { Fragment, useEffect, useRef, useState } from 'react';
import { Katex } from '@quantus/components/Katex';
import { CircuitPicture } from '@quantus/circuit/picture';
import { Graph } from './Graph';
import { STATION_POINTS } from './exam/points';
import { checkStation, solutionValue, type Context } from './check';
import { CardLink, type CardTarget } from './InfoCards';
import { Rich } from './Rich';
import { StationInput } from './StationInput';
import { useLearnT, useLocalized, type LearnKey, type Localized } from './texts';
import { changesOf } from './worksheet/answers';
import { answerFor, clipsOf, kindOf, onFigure, ready } from './kinds/index';
import type { Answer, Verdict } from './worksheet/model';
import { keepsDraft, solutionOffered, type Slot, type StationState, type Status } from './worksheet/state';
import { ClipPlayer } from './ClipPlayer';
import { WorkingDialog } from './WorkingDialog';
import { hasWorking } from './worksheet/worked';

interface Props {
  slot: Slot;
  status: Status;
  /** The numbers of the stations it waits for, while locked. */
  waitingFor: number[];
  state: StationState;
  /** The circuit and its solution, which values are checked against. */
  context: Context;
  onChecked(answer: Answer, verdict: Verdict): void;
  /** The station to work on next while another one is open: drawn in orange until opened. */
  next?: boolean;
  /** What the sheet links as cards (info cards and topics of the book), for the links' titles. */
  cards: CardTarget[];
  onOpenCard(id: string): void;
  /** Opens the next hint. */
  onHint(): void;
  onShowSolution(): void;
  /** Whether the figure shows this station's change, and the switch for it. */
  previewing: boolean;
  onPreview(): void;
  language: string;
  /** A19: where the slider stands, and the switch that moves it (and shows it in the figure). */
  explore?: { value: number; onValue(value: number): void };
  /** The values at the parts are shown (the settings' working). */
  working: boolean;
  /** Hints and the solution are offered: not on the exam level. */
  help: boolean;
  /** In an exam's exam mode: the points it earned, shown instead of the badge. */
  points?: number;
  /** Test tools (dev server only): solve it, solve every station up to it, enter a wrong value. */
  /** Teacher mode: solve the station, or all up to it; in debug mode also enter a wrong value. */
  test?: { onSolve(): void; onSolveUpTo(): void; onWrong?(): void };
  /** Open with its question and inputs, or closed to its heading line; the switch for it. */
  open: boolean;
  onToggle(): void;
  /** A27: its editor open or closed, kept by the sheet. */
  editor?: { open: boolean; onOpen(open: boolean): void };
  /** A circuit drawn or built changed, before it is checked: the sheet keeps it (`StationState.draft`). */
  onDraft?(answer: Answer): void;
}

const STAGES = ['hint.prompt', 'hint.hint', 'hint.approach'] as const;

/** A cell of A12 (`R1:voltage`) or A13 (`generated`) as LaTeX for the feedback. */
function cellLabel(key: string): string {
  if (key === 'generated' || key === 'consumed') return `$\\sum P_{\\mathrm{${key === 'generated' ? 'gen' : 'cons'}}}$`;
  const [part, quantity] = key.split(':');
  const letter = { current: 'I', voltage: 'U', power: 'P', resistance: 'R' }[quantity] ?? quantity;
  return `$${letter}_{\\mathrm{${part}}}$`;
}

/** The feedback for a verdict; `$…$` in it is LaTeX. */
export function feedback(verdict: Verdict, t: (key: LearnKey, values?: Record<string, string>) => string, local: (text: Localized) => string): string {
  switch (verdict.kind) {
    case 'right':
      return verdict.carried?.length ? t('check.carried', { parts: verdict.carried.map((letter) => `${letter})`).join(', ') }) : t('check.right');
    case 'unreadable':
      return t('check.unreadable', { reason: verdict.reason });
    case 'swapped':
      return t('check.swapped', { title: local(verdict.with) });
    case 'unitAsked':
      return t('check.unitAsked', { unit: verdict.unit });
    case 'explained': {
      const why = verdict.why.map(local);
      if (verdict.missing) why.push(t('check.missing'));
      return why.length ? why.join(' ') : t('check.notThis');
    }
    case 'some':
      return verdict.wrong.length === 1 ? t('check.someOne') : t('check.some', { n: String(verdict.wrong.length) });
    case 'cells':
      return Object.entries(verdict.cells)
        .map(([key, cell]) => `${cellLabel(key)}: ${feedback(cell, t, local)}`)
        .join(' ');
    case 'term':
      return t(`check.term.${verdict.slip}`, { term: verdict.term });
    case 'step':
      return t(`reduce.${verdict.error}`);
    case 'symbols':
      return t('check.symbols', { list: verdict.symbols.map((symbol) => '$' + symbol + '$').join(', ') });
    case 'notSolvedFor':
      return t('check.notSolvedFor', { symbol: verdict.symbol });
    case 'build':
      return t('build.unmet', { list: verdict.unmet.map(local).join(' ') });
    case 'given':
      return t('build.given', { part: verdict.part });
    case 'unsolved':
      return t('build.unsolved', { reason: verdict.reason });
    case 'component':
      return local(verdict.why);
    case 'drawing': {
      const problem = verdict.problem;
      switch (problem.kind) {
        case 'frameMissing':
        case 'frameMembers':
          return t(`draw.${problem.kind}`, { label: local(problem.label) });
        case 'missing':
          return t('draw.missing', { kind: t(`draw.kind.${problem.partKind}` as LearnKey) });
        case 'field': {
          const name = (field: string) => t(`draw.fieldName.${field}` as LearnKey);
          return problem.into
            ? t('draw.field.into', { part: problem.part, value: problem.value, field: name(problem.field), into: name(problem.into) })
            : t('draw.field', { part: problem.part, value: problem.value, field: name(problem.field) });
        }
        case 'rating':
          return t('draw.rating', { part: problem.part, missing: t(`draw.fieldName.${problem.missing}`) });
        default:
          return t(`draw.${problem.kind}`, { part: problem.part });
      }
    }
    case 'lines':
      return verdict.problems.map((p) => t(`lines.${p.key}${p.n === 1 ? '.one' : ''}` as LearnKey, { n: String(p.n ?? '') })).join(' ');
    case 'logic':
      return t(`logic.${verdict.key}` as LearnKey, verdict.values);
    case 'marks':
      return verdict.problems.map((p) => t(`marks.${p.key}${p.n === 1 ? '.one' : ''}` as LearnKey, { n: String(p.n ?? '') })).join(' ');
    default:
      return t(`check.${verdict.kind}`);
  }
}

/**
 * A station (design/layout.md § Stations), one of an accordion: a heading line with its number,
 * title and status; open, the question in muted text, the inputs, one feedback box. Closed, it
 * keeps what the learner typed.
 */
export function StationCard({ slot, status, waitingFor, state, context, onChecked, next, cards, onOpenCard, onHint, onShowSolution, previewing, onPreview, language, explore, working, help, points, test, open, onToggle, editor, onDraft }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const station = slot.station;
  const card = useRef<HTMLElement>(null);
  // Opened by the worksheet as the learner goes on, it comes into view in the stations' column.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) card.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    wasOpen.current = open;
  }, [open]);
  const [answer, setAnswer] = useState<Answer>(station ? answerFor(station.check, state.draft ?? state.answer) : '');
  const [shown, setShown] = useState<Verdict | null>(state.verdict);
  /** "Show working" is open. */
  const [showingWorking, setShowingWorking] = useState(false);
  /** The value the solution names, worked out once it is shown. */
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    if (!state.solutionShown || !station) return;
    let current = true;
    void solutionValue(station.check, state.answer, context, language).then((found) => current && setValue(found));
    return () => {
      current = false;
    };
  }, [state.solutionShown, state.answer, station, context, language]);
  const cardLink = (id: string) => {
    const linked = cards.find((c) => c.id === id);
    return linked && <CardLink key={id} card={linked} onOpen={onOpenCard} />;
  };

  if (!station)
    return (
      <section className="learn-station closed skipped">
        <h3 className="learn-station-head">
          <span>
            <span className="learn-station-number">{slot.number}</span>
            <span className="learn-station-title" />
            <span className="learn-badge">{t('device.notOffered')}</span>
          </span>
        </h3>
      </section>
    );

  const locked = status === 'locked';
  const lockReason = waitingFor.length === 1 ? t('lock.one', { n: String(waitingFor[0]) }) : t('lock.many', { list: waitingFor.join(', ') });
  /** What the heading line says: the points in an exam, the value given once solved, why it is locked. */
  const statusText =
    points !== undefined && !locked
      ? t('points.short', { earned: String(points), max: String(STATION_POINTS) })
      : status === 'solved' && station.check.type === 'value' && typeof state.answer === 'string' && state.answer.trim()
        ? `${state.answer.trim()}  ✓`
        : next
          ? t('station.next')
          : locked && !open
          ? lockReason
          : status === 'open' && open
            ? ''
            : t(`station.${status}`);
  const head = (
    <h3 className="learn-station-head" id={`station-${slot.id}`}>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span className="learn-station-number">{slot.number}</span>
        <span className="learn-station-title">
          <Rich text={local(station.title)} />
        </span>
        <span className="learn-badge">{statusText}</span>
      </button>
    </h3>
  );
  if (!open)
    return (
      <section ref={card} className={`learn-station closed ${status}${next ? ' next' : ''}`} aria-labelledby={`station-${slot.id}`}>
        {head}
      </section>
    );
  // A quantity of one's own can be checked again and again.
  const done = (status === 'solved' || status === 'shown') && !kindOf(station.check.type).optional;
  const submit = async () => {
    // On the figure, the marks drawn are the answer.
    const given = onFigure(station.check) && context.drawing ? context.drawing : answer;
    if (!ready(station.check, given)) return;
    const verdict = await checkStation(station.check, given, context);
    setShown(verdict);
    // Only a real check counts; "still being solved" is not a try.
    if (verdict.kind !== 'waiting') onChecked(given, verdict);
  };

  return (
    <section ref={card} className={`learn-station expanded ${status}`} aria-labelledby={`station-${slot.id}`}>
      {head}
      <div className="learn-station-body">
      <p className="learn-question">
        <Rich text={local(station.question)} />
        {station.cards?.map((id) => (
          <Fragment key={id}> {cardLink(id)}</Fragment>
        ))}
      </p>
      {station.check.type === 'value' && station.check.factor && <p className="learn-lock">{t('estimate', { factor: String(station.check.factor) })}</p>}
      {!locked && station.slider && explore && (
        <div className="learn-slider">
          <label>
            <Katex latex={`${station.slider.symbol} = ${(language === 'de' ? String(explore.value).replace('.', '{,}') : String(explore.value))}\\,\\mathrm{${station.slider.unit}}`} />
            <input
              type="range"
              min={station.slider.min}
              max={station.slider.max}
              step={station.slider.step}
              value={explore.value}
              onChange={(e) => explore.onValue(Number(e.target.value))}
            />
          </label>
        </div>
      )}
      {!locked && station.plot && <Graph plot={station.plot} label={local(station.title)} marker={station.slider ? explore?.value : undefined} />}
      {locked && <p className="learn-lock">{lockReason}</p>}
      <form
        className="learn-row"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <StationInput
          id={slot.id}
          check={station.check}
          answer={answer}
          onAnswer={(next) => {
            setAnswer(next);
            setShown(null);
            if (keepsDraft(station.check)) onDraft?.(next);
          }}
          disabled={locked || done}
          context={context}
          placeholder={station.placeholder}
          verdict={shown}
          onSubmit={() => void submit()}
          working={working}
          editor={editor}
        />
        <button type="submit" className="learn-primary" disabled={locked || done}>
          {t('check')}
        </button>
      </form>
      {shown && (
        <p className={`learn-feedback ${shown.kind === 'right' ? 'right' : shown.kind === 'waiting' ? '' : 'wrong'}`} role="status">
          <Rich text={feedback(shown, t, local)} />
        </p>
      )}
      {shown?.kind === 'right' && shown.warnings?.length ? (
        <ul className="learn-feedback warning" role="status">
          {shown.warnings.map((warning, k) => (
            <li key={k}>
              <Rich text={t(`warning.${warning.kind}`, { name: `$${warning.name}$`, usual: warning.kind === 'otherName' ? `$${warning.usual}$` : '' })} />
            </li>
          ))}
        </ul>
      ) : null}
      {(status === 'solved' || status === 'shown') && changesOf(station.check) && (
        <div className="learn-row">
          <button type="button" aria-pressed={previewing} onClick={onPreview}>
            {previewing ? t('preview.hide') : t('preview.show')}
          </button>
        </div>
      )}
      {!locked && help && (
        <>
          <div className="learn-row learn-help">
            <button type="button" onClick={onHint} disabled={state.hints >= 3}>
              {state.hints >= 3 ? t('hint.all') : t('hint.next', { n: String(state.hints + 1) })}
            </button>
            <button type="button" onClick={onShowSolution} disabled={!solutionOffered(state) || state.solutionShown}>
              {state.solutionShown ? t('solution.shown') : solutionOffered(state) ? t('solution.show') : t('solution.later')}
            </button>
            <ClipPlayer clips={clipsOf(station)} language={language} />
            {hasWorking(station) && (status === 'solved' || status === 'shown') && (
              <button type="button" onClick={() => setShowingWorking(true)}>
                {t('worked.show')}
              </button>
            )}
          </div>
          {showingWorking && <WorkingDialog station={station} language={language} onClose={() => setShowingWorking(false)} />}
          {(state.hints > 0 || state.solutionShown) && (
            <ul className="learn-hints">
              {station.hints.slice(0, state.hints).map((hint, index) => (
                <li key={index}>
                  <b>{t(STAGES[index])}:</b> <Rich text={local(hint.text)} /> {hint.card && cardLink(hint.card)}
                </li>
              ))}
              {state.solutionShown && (
                <li>
                  <b>{t('solution')}:</b> <Rich text={local(station.solution)} />
                  {station.check.type === 'build' && <CircuitPicture className="learn-card-figure" elements={station.check.example} alt={local(station.title)} />}
                  {value && (
                    <>
                      <br />
                      {t('solution.value')} <Katex latex={value} />
                    </>
                  )}
                </li>
              )}
            </ul>
          )}
        </>
      )}
      {test && (
        <div className="learn-row learn-tools">
          <span>{t('tools')}</span>
          <button type="button" onClick={test.onSolve}>{t('tools.solve')}</button>
          <button type="button" onClick={test.onSolveUpTo}>{t('tools.solveUpTo')}</button>
          {/* Debug mode only. */}
          {test.onWrong && (
            <button type="button" className="learn-test" title="Enters 1.2 × the right value, for a later exam part to carry" onClick={test.onWrong}>
              Wrong value
            </button>
          )}
        </div>
      )}
      </div>
    </section>
  );
}
