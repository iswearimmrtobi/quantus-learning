import { useLearnT, useLocalized } from '../texts';
import type { WorldPage } from './pages';

/**
 * The pages of a world map, over its foot: back, the page's milestones and its number, on. Shown
 * only when there is more than one page.
 */
export function WorldPager({ pages, page, onPage, inset = 0 }: { pages: WorldPage[]; page: number; onPage(page: number): void; /** How much of the map's right a panel covers: the pager keeps to the middle of the rest. */ inset?: number }) {
  const t = useLearnT();
  const local = useLocalized();
  if (pages.length < 2) return null;
  const number = t('map.page', { n: String(page + 1), total: String(pages.length) });
  return (
    <nav className="learn-world-pager" aria-label={t('map.pages')} style={{ right: 16 + inset }}>
      <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label={t('map.pagePrev')} title={t('map.pagePrev')}>
        ‹
      </button>
      <span className="learn-world-pager-label" aria-live="polite">
        <span className="learn-world-pager-milestones">
          {pages[page].milestones.map((m) => (
            <span key={m.id}>
              <span className="learn-world-pager-sign" aria-hidden="true">
                {m.sign}
              </span>{' '}
              {local(m.title)}
            </span>
          ))}
        </span>
        <span className="learn-world-pager-number">{number}</span>
      </span>
      <button type="button" disabled={page === pages.length - 1} onClick={() => onPage(page + 1)} aria-label={t('map.pageNext')} title={t('map.pageNext')}>
        ›
      </button>
    </nav>
  );
}
