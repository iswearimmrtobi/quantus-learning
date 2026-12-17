import { useLearnT, useLocalized } from '../texts';
import { FORMATS, type PackProblem } from './loader';
import { usePacks } from './store';

/**
 * Under the tabs of the start page: a card for each pack that could not be loaded, saying why; and
 * with the test tools on, the subjects a later pack replaced.
 */
export function PackProblems({ debug }: { debug: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const packs = usePacks();
  if (!packs || (!packs.problems.length && !(debug && packs.overrides.length))) return null;
  const text = (problem: PackProblem) => {
    switch (problem.kind) {
      case 'config':
        return t('packs.problem.config', { detail: problem.detail });
      case 'manifest':
      case 'import':
        return t(`packs.problem.${problem.kind}`, { url: problem.url, detail: problem.detail });
      case 'format':
        return t('packs.problem.format', { name: problem.title ? local(problem.title) : problem.url, url: problem.url, format: String(problem.format), app: FORMATS.join(', ') });
      case 'invalid':
      case 'newer':
        return t(`packs.problem.${problem.kind}`, { name: problem.title ? local(problem.title) : problem.url, url: problem.url, detail: problem.detail });
      case 'mismatch':
        return t('packs.problem.mismatch', { name: problem.title ? local(problem.title) : problem.url, url: problem.url, subject: problem.subject });
    }
  };
  return (
    <div className="learn-pack-problems">
      {packs.problems.map((problem, k) => (
        <div key={k} className="learn-card learn-pack-problem" role="alert">
          <span className="learn-card-title">{t('packs.problem.title')}</span>
          <span className="learn-card-note">{text(problem)}</span>
        </div>
      ))}
      {debug &&
        packs.overrides.map((o) => (
          <p key={o.subject} className="learn-muted learn-pack-override">
            {t('packs.override', o as unknown as Record<string, string>)}
          </p>
        ))}
    </div>
  );
}
