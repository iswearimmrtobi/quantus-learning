import { AIDS_OFF, AIDS_ON, levelAids, type Aids, type Level } from '../settings';
import type { Subject } from '../subjects';
import { useLearnT } from '../texts';

interface Props {
  subject: Subject;
  level: Level;
  /** The aids a link sets; null: the level's own. */
  aids: Aids | null;
  onAids(aids: Aids | null): void;
}

/** The aids a teacher's link sets, as the settings offer them: the level's, or each on or off. Nothing where the subject has none. */
export function AidsChoice({ subject, level, aids, onAids }: Props) {
  const t = useLearnT();
  if (!subject.aids) return null;
  const shown = aids ?? levelAids(level);
  return (
    <details className="learn-custom learn-teacher-aids" open={aids !== null || undefined}>
      <summary>{t('aids.custom')}</summary>
      <p className="learn-muted">
        {t('aids')}: {t('aids.hint')}
      </p>
      {subject.aids.map((aid) => (
        <label key={aid} className="learn-check">
          <input type="checkbox" checked={shown[aid]} onChange={(e) => onAids({ ...shown, [aid]: e.target.checked })} />
          {t(`aids.${aid}`)}
        </label>
      ))}
      <div className="learn-row">
        <button type="button" onClick={() => onAids(AIDS_ON)}>
          {t('aids.all')}
        </button>
        <button type="button" onClick={() => onAids(AIDS_OFF)}>
          {t('aids.none')}
        </button>
        <button type="button" disabled={aids === null} onClick={() => onAids(null)}>
          {t('aids.level')}
        </button>
      </div>
    </details>
  );
}
