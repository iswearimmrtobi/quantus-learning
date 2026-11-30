import { useState } from 'react';
import type { Kirchhoff } from '@quantus/api';
import { check, type Verdict } from './check';
import { CardLink } from './InfoCards';
import { Rich } from './Rich';
import { useLearnT, useLocalized } from './texts';
import type { InfoCard } from './worksheet/model';
import type { Slot, StationState, Status } from './worksheet/state';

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
}

/**
 * A station (design/layout.md § Stations): number, title and a badge; the question in muted
 * text, the inputs, one feedback box.
 */
export function StationCard({ slot, status, waitingFor, state, solution, onChecked, figureId, cards, onOpenCard }: Props) {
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
    </section>
  );
}
