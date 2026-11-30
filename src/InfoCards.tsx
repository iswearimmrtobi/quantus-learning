import { useEffect, useRef } from 'react';
import { CircuitPicture } from '@quantus/circuit/picture';
import { Katex } from '@quantus/components/Katex';
import { Rich } from './Rich';
import { useLearnT, useLocalized } from './texts';
import type { InfoCard } from './worksheet/model';

interface Props {
  cards: InfoCard[];
  /** The card shown. */
  open: string;
  onOpen(id: string): void;
  onClose(): void;
}

/**
 * The info cards of a worksheet (design/layout.md § Info cards): the list on the left, the card on
 * the right, stacked on a phone; text, a formula in KaTeX and a small figure.
 */
export function InfoCards({ cards, open, onOpen, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  const card = cards.find((c) => c.id === open) ?? cards[0];
  if (!card) return null;

  return (
    <div
      className="learn-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cards-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="learn-cards">
        <header>
          <h2 id="cards-title">{t('cards')}</h2>
          <button ref={close} onClick={onClose}>
            {t('close')}
          </button>
        </header>
        <nav aria-label={t('cards')}>
          {cards.map((c) => (
            <button key={c.id} aria-current={c.id === card.id} onClick={() => onOpen(c.id)}>
              {local(c.title)}
            </button>
          ))}
        </nav>
        <article>
          <h3>{local(card.title)}</h3>
          {card.body.map((paragraph, index) => (
            <p key={index}>
              <Rich text={local(paragraph)} />
            </p>
          ))}
          {card.formula && (
            <div className="learn-formula">
              <Katex latex={card.formula} display />
            </div>
          )}
          {card.figure && (
            <CircuitPicture className="learn-card-figure" elements={card.figure.elements} frames={card.figure.frames} alt={local(card.title)} />
          )}
        </article>
      </div>
    </div>
  );
}

/** "Infokarte: …", a link that opens a card. */
export function CardLink({ card, onOpen }: { card: InfoCard; onOpen(id: string): void }) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <button type="button" className="learn-link" onClick={() => onOpen(card.id)}>
      {t('card.link', { title: local(card.title) })}
    </button>
  );
}
