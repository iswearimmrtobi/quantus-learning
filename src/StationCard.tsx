import { useState } from 'react';
import type { Kirchhoff } from '@quantus/api';
import { Katex } from '@quantus/components/Katex';
import { check, roundedValue, type Verdict } from './check';
import { CardLink } from './InfoCards';
import { Rich } from './Rich';
import { useLearnT, useLocalized } from './texts';
import type { InfoCard } from './worksheet/model';
import { solutionOffered, type Slot, type StationState, type Status } from './worksheet/state';

interface Props {
  slot: Slot;
  status: Status;
  /** The numbers of the stations it waits for, while locked. */
  waitingFor: number[];
  state: StationState;
  solution: Kirchhoff | null;
  onChecked(answer: string, verdict: Verdict): void;
  figureId: string;
  cards: InfoCard[];
  onOpenCard(id: string): void;
  /** Opens the next hint. */
  onHint(): void;
  onShowSolution(): void;
  language: string;
}

const STAGES = ['hint.prompt', 'hint.hint', 'hint.approach'] as const;

/**
 * A station (design/layout.md § Stations): number, title and a badge; the question in muted
 * text, the inputs, one feedback box.
 */
export function StationCard({ slot, status, waitingFor, state, solution, onChecked, figureId, cards, onOpenCard, onHint, onShowSolution, language }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const [answer, setAnswer] = useState(state.answer);
  const [shown, setShown] = useState<Verdict | null>(state.verdict);
  const station = slot.station;
  const cardLink = (id: string) => {
    const linked = cards.find((c) => c.id === id);
    return linked && <CardLink key={id} card={linked} onOpen={onOpenCard} />;
  };

  if (!station)
    return (
      <section className="learn-station skipped">
        <header>
          <h3>{slot.number}</h3>
          <span className="learn-badge">{t('device.notOffered')}</span>
        </header>
      </section>
    );

  const locked = status === 'locked';
  const done = status === 'solved' || status === 'shown';
  const submit = async () => {
    if (!answer.trim()) return;
    const verdict = await check(answer, station.check, solution);
    setShown(verdict);
    // Only a real check counts; "still being solved" is not a try.
    if (verdict.kind !== 'waiting') onChecked(answer, verdict);
  };

  return (
    <section className={`learn-station ${status}`} aria-labelledby={`station-${slot.id}`}>
      <header>
        <h3 id={`station-${slot.id}`}>
          {slot.number} · <Rich text={local(station.title)} />
        </h3>
        <span className="learn-badge">{t(`station.${status}`)}</span>
      </header>
      <p className="learn-question">
        <Rich text={local(station.question)} /> {station.cards?.map(cardLink)}
      </p>
      {locked && (
        <p className="learn-lock">
          {waitingFor.length === 1 ? t('lock.one', { n: String(waitingFor[0]) }) : t('lock.many', { list: waitingFor.join(', ') })}
        </p>
      )}
      <form
        className="learn-row"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <input
          aria-label={t('answer')}
          placeholder={station.placeholder}
          value={answer}
          disabled={locked || done}
          onChange={(event) => {
            setAnswer(event.target.value);
            setShown(null);
          }}
        />
        <button type="submit" disabled={locked || done}>
          {t('check')}
        </button>
        {station.onFigure && (
          <a className="learn-to-figure" href={`#${figureId}`} onClick={(e) => (e.preventDefault(), document.getElementById(figureId)?.scrollIntoView({ behavior: 'smooth' }))}>
            {t('toFigure')}
          </a>
        )}
      </form>
      {shown && (
        <p className={`learn-feedback ${shown.kind === 'right' ? 'right' : shown.kind === 'waiting' ? '' : 'wrong'}`} role="status">
          {shown.kind === 'unreadable' ? t('check.unreadable', { reason: shown.reason }) : t(`check.${shown.kind}`)}
        </p>
      )}
      {!locked && (
        <>
          <div className="learn-row learn-help">
            <button type="button" onClick={onHint} disabled={state.hints >= 3}>
              {state.hints >= 3 ? t('hint.all') : t('hint.next', { n: String(state.hints + 1) })}
            </button>
            <button type="button" onClick={onShowSolution} disabled={!solutionOffered(state) || state.solutionShown}>
              {state.solutionShown ? t('solution.shown') : solutionOffered(state) ? t('solution.show') : t('solution.later')}
            </button>
          </div>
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
                  <br />
                  {t('solution.value')} <Katex latex={roundedValue(station.check, solution, language) ?? '?'} />
                </li>
              )}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
