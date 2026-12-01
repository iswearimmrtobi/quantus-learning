import { useEffect, useRef } from 'react';
import { useLearnT } from './texts';

const REPO_URL = 'https://github.com/iswearimmrtobi/quantus-learning';
const GITHUB_PRIVACY_URL = 'https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement';

/**
 * The privacy notice (Art. 13 GDPR), from the footer: who is responsible, GitHub Pages as the host,
 * and what stays in the browser (settings.ts, Welcome.tsx, progress.ts keep `quantus-learning.*`).
 */
export function Privacy({ onClose }: { onClose(): void }) {
  const t = useLearnT();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog">
        <h2 id="privacy-title">{t('privacy.title')}</h2>
        <section>
          <h3>{t('privacy.responsible.title')}</h3>
          <p>
            {t('privacy.responsible')}{' '}
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              {t('privacy.responsible.link')}
            </a>
          </p>
        </section>
        <section>
          <h3>{t('privacy.hosting.title')}</h3>
          <p>
            {t('privacy.hosting')}{' '}
            <a href={GITHUB_PRIVACY_URL} target="_blank" rel="noreferrer">
              {t('privacy.hosting.link')}
            </a>
          </p>
        </section>
        <section>
          <h3>{t('privacy.browser.title')}</h3>
          <p>{t('privacy.browser')}</p>
        </section>
        <div className="learn-dialog-actions">
          <button ref={button} className="learn-primary" onClick={onClose}>
            {t('privacy.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
