import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLearnT } from './texts';

/**
 * The controls in a worksheet's or exam's header: "Neue Aufgabe" and the rest (`children`, the first
 * of them before "Neue Aufgabe"). On a phone the rest folds into a "⋯" menu and "Neue Aufgabe"
 * shows only its symbol, so the header keeps to one row (design/layout.md § Narrow).
 */
export function SheetControls({ onNew, children }: { onNew(): void; children: ReactNode }) {
  const t = useLearnT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => !box.current?.contains(event.target as Node) && setOpen(false);
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className="learn-controls" ref={box}>
      {/* A button in the menu does its thing and closes it. */}
      <div className={open ? 'learn-more open' : 'learn-more'} onClick={(event) => (event.target as Element).closest('button') && setOpen(false)}>
        {children}
      </div>
      <button className="learn-primary learn-new" onClick={onNew} title={t('newTask')}>
        <span className="learn-new-icon" aria-hidden="true">
          ↻
        </span>
        <span className="learn-new-text">{t('newTask')}</span>
      </button>
      <button type="button" className="learn-more-toggle" aria-expanded={open} aria-label={t('more')} title={t('more')} onClick={() => setOpen((was) => !was)}>
        ⋯
      </button>
    </div>
  );
}
