import { useRef } from 'react';
import { useCopy } from '../ShareLink';
import { useLearnT } from '../texts';
import type { LinkForm, SavedLink } from './saved';

interface Props {
  list: SavedLink[];
  /** The subjects loaded here: a link of another one cannot go back into the form. */
  subjects: string[];
  onLoad(form: LinkForm): void;
  onRemove(saved: number): void;
}

/** The links the teacher saved, newest first: each copied, opened, put back into the form, or deleted. */
export function SavedLinks({ list, subjects, onLoad, onRemove }: Props) {
  const t = useLearnT();
  if (!list.length) return null;
  return (
    <section className="learn-teacher-saved">
      <h2>{t('teacher.saved')}</h2>
      <ul>
        {list.map((link) => (
          <SavedRow key={link.saved} link={link} loadable={subjects.includes(link.form.subject)} onLoad={onLoad} onRemove={onRemove} />
        ))}
      </ul>
      <p className="learn-muted">{t('teacher.saved.note')}</p>
    </section>
  );
}

function SavedRow({ link, loadable, onLoad, onRemove }: { link: SavedLink; loadable: boolean } & Pick<Props, 'onLoad' | 'onRemove'>) {
  const t = useLearnT();
  const [copied, copy] = useCopy(useRef<HTMLInputElement>(null));
  const first = link.links.split('\n')[0].replace(/^[A-Z]+: /, '');
  const groups = link.links.split('\n').length;
  return (
    <li>
      <span className="learn-teacher-saved-name">
        <b>{link.name}</b>
        <span className="learn-muted">
          {' '}
          · {link.title} · {new Date(link.saved).toLocaleDateString()}
          {groups > 1 && <> · {t('teacher.saved.groups', { n: String(groups) })}</>}
        </span>
      </span>
      <span className="learn-row">
        <button type="button" onClick={() => void copy(link.links)}>
          {copied ? t('protocol.copied') : groups > 1 ? t('teacher.classSet.copyAll') : t('share.copy')}
        </button>
        <a href={first} target="_blank" rel="noreferrer">
          {t('teacher.open')}
        </a>
        <button type="button" disabled={!loadable} onClick={() => onLoad(link.form)} title={loadable ? undefined : t('teacher.saved.unknown')}>
          {t('teacher.saved.load')}
        </button>
        <button type="button" onClick={() => onRemove(link.saved)} aria-label={t('teacher.saved.remove', { name: link.name })}>
          ✕
        </button>
      </span>
    </li>
  );
}
