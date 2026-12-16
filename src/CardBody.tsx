import { CircuitPicture } from '@quantus/circuit/picture';
import { Katex } from '@quantus/components/Katex';
import { Rich } from './Rich';
import { useLearnT, useLocalized } from './texts';
import type { InfoCard } from './worksheet/model';

/**
 * What an info card says, as the overlay on a sheet and the Formelsammlung both draw it: the
 * paragraphs, the formula, its symbols, a figure, then the further paragraphs and the example,
 * folded under "Mehr dazu" unless `full`.
 */
export function CardBody({ card, full = false }: { card: InfoCard; full?: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const more = (card.more?.length ?? 0) > 0 || card.example;
  const further = more && (
    <>
      {card.more?.map((paragraph, index) => (
        <p key={index}>
          <Rich text={local(paragraph)} />
        </p>
      ))}
      {card.example && (
        <div className="learn-card-example">
          <strong>{t('card.example')}</strong>
          <p>
            <Rich text={local(card.example)} />
          </p>
        </div>
      )}
    </>
  );
  return (
    <>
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
      {card.symbols && card.symbols.length > 0 && (
        <table className="learn-card-symbols">
          <caption>{t('card.symbols')}</caption>
          <tbody>
            {card.symbols.map((row) => (
              <tr key={row.symbol}>
                <th scope="row">
                  <Katex latex={row.symbol} />
                </th>
                <td>{local(row.name)}</td>
                <td>{row.unit && <Katex latex={row.unit} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {card.figure && <CircuitPicture className="learn-card-figure" elements={card.figure.elements} frames={card.figure.frames} alt={local(card.title)} />}
      {further &&
        (full ? (
          further
        ) : (
          <details className="learn-card-more">
            <summary>{t('card.more')}</summary>
            {further}
          </details>
        ))}
    </>
  );
}
