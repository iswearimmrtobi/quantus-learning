import { useEffect, useRef, useState } from 'react';
import { clipUrl, type Clip } from './clips';
import { useLearnT, useLocalized } from './texts';

/** Whether the page shows dark colours: the theme sets `color-scheme` on the root. */
const darkShown = () => document.documentElement.style.colorScheme === 'dark';

/** Whether the learner asked for less motion: then a clip waits for "play". */
const stillWanted = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * "Zeig mir, wie": a button that shows the clips of a station, short muted loops of the gesture,
 * each with a line saying what it shows. Clips of the station itself open under the button; those
 * of the whole figure, the editor or the page (`wide`) open in a popup, large enough to read.
 */
export function ClipPlayer({ clips, language }: { clips: Clip[]; language: string }) {
  const t = useLearnT();
  const [open, setOpen] = useState(false);
  if (!clips.length) return null;
  const popup = clips.some((clip) => clip.wide);
  return (
    <>
      <button type="button" aria-expanded={open} aria-haspopup={popup ? 'dialog' : undefined} onClick={() => setOpen((o) => !o)}>
        {open && !popup ? t('clip.hide') : t('clip.show')}
      </button>
      {open && (popup ? <ClipPopup clips={clips} language={language} onClose={() => setOpen(false)} /> : <Clips clips={clips} language={language} />)}
    </>
  );
}

/** The clips in a popup, closed by its button, Escape or a click beside it. */
function ClipPopup({ clips, language, onClose }: { clips: Clip[]; language: string; onClose(): void }) {
  const t = useLearnT();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div
      className="learn-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clip-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="learn-dialog learn-clip-dialog">
        <h2 id="clip-title">{t('clip.show')}</h2>
        <Clips clips={clips} language={language} />
        <div className="learn-dialog-actions">
          <button ref={button} className="learn-primary" onClick={onClose}>
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}

function Clips({ clips, language }: { clips: Clip[]; language: string }) {
  const local = useLocalized();
  const theme = darkShown() ? 'dark' : 'light';
  const still = stillWanted();
  return (
    <div className="learn-clips">
      {clips.map((clip) => (
        <figure key={clip.id} className="learn-clip">
          <video
            src={clipUrl(clip, language, theme, import.meta.env.BASE_URL)}
            muted
            loop
            playsInline
            autoPlay={!still}
            controls={still}
            aria-describedby={`clip-${clip.id}`}
          />
          <figcaption id={`clip-${clip.id}`}>{local(clip.caption)}</figcaption>
        </figure>
      ))}
    </div>
  );
}
