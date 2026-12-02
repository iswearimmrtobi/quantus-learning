import { useState } from 'react';
import { clipUrl, type Clip } from './clips';
import { useLearnT, useLocalized } from './texts';

/** Whether the page shows dark colours: the theme sets `color-scheme` on the root. */
const darkShown = () => document.documentElement.style.colorScheme === 'dark';

/** Whether the learner asked for less motion: then a clip waits for "play". */
const stillWanted = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * "Zeig mir, wie": a button that shows the clips of a station, short muted loops of the gesture,
 * each with a line saying what it shows.
 */
export function ClipPlayer({ clips, language }: { clips: Clip[]; language: string }) {
  const t = useLearnT();
  const local = useLocalized();
  const [open, setOpen] = useState(false);
  if (!clips.length) return null;
  const theme = darkShown() ? 'dark' : 'light';
  const still = stillWanted();
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? t('clip.hide') : t('clip.show')}
      </button>
      {open && (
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
      )}
    </>
  );
}
