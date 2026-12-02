import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLearnT } from './texts';

/**
 * Where an editor opened from a station takes the figure's place (design/layout.md § Wide,
 * editing in place): the element it is shown in, and the switch that hides the figure meanwhile.
 */
export interface FigureSlot {
  host: HTMLElement | null;
  onOpen(open: boolean): void;
}

export const FigureSlotContext = createContext<FigureSlot | null>(null);

interface Props {
  /** The heading's id and text. */
  id: string;
  title: string;
  onClose(): void;
  children: ReactNode;
}

/**
 * An editor in the figure's place while it is open, with its heading and "Done" above it; the
 * task and the station's question stay in view. Without a figure to take, a dialog. In a portal
 * either way: inside the station's form, Enter in any of the editor's fields would check it.
 */
export function InFigure({ id, title, onClose, children }: Props) {
  const t = useLearnT();
  const slot = useContext(FigureSlotContext);
  useEffect(() => {
    slot?.onOpen(true);
    return () => slot?.onOpen(false);
  }, [slot]);
  const body = (
    <>
      <header className="learn-row learn-editor-bar">
        <h2 id={id}>{title}</h2>
        <button type="button" className="learn-primary" onClick={onClose}>
          {t('build.done')}
        </button>
      </header>
      {children}
    </>
  );
  if (slot?.host)
    return createPortal(
      <section className="learn-in-figure learn-build" aria-labelledby={id} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        {body}
      </section>,
      slot.host,
    );
  return createPortal(
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog learn-build">{body}</div>
    </div>,
    document.body,
  );
}
