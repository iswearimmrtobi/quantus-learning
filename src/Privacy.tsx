import { useEffect, useRef } from 'react';
import type { Site } from './packs/loader';
import { useLearnT } from './texts';

const REPO_URL = 'https://github.com/iswearimmrtobi/quantus-learning';
const GITHUB_PRIVACY_URL = 'https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement';

/** Where a contact given in `config.json` leads: an e-mail address or a web page; anything else is shown as it is. */
export function contactHref(contact: string): string | undefined {
  if (/^https?:\/\//i.test(contact) || /^mailto:/i.test(contact)) return contact;
  if (/^[^\s@]+@[^\s@]+$/.test(contact)) return `mailto:${contact}`;
  return undefined;
}

/**
 * The privacy notice (Art. 13 GDPR), from the footer: who is responsible, who serves the site,
 * and what stays in the browser (settings.ts, Welcome.tsx, progress.ts keep `quantus-learning.*`).
 * Who runs the site comes from `config.json` (`site`); without a host it is the official site on
 * GitHub Pages.
 */
export function Privacy({ site = {}, onClose }: { site?: Site; onClose(): void }) {
  const t = useLearnT();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  const { host, privacyContact } = site;
  const href = privacyContact && contactHref(privacyContact);

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog">
        <h2 id="privacy-title">{t('privacy.title')}</h2>
        <section>
          <h3>{t('privacy.responsible.title')}</h3>
          {host ? (
            <p>{t('privacy.responsible.host', { host })}</p>
          ) : (
            <p>
              {t('privacy.responsible')}{' '}
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                {t('privacy.responsible.link')}
              </a>
            </p>
          )}
          {privacyContact && (
            <p>
              {t('privacy.contact')}{' '}
              {href ? (
                <a href={href} target="_blank" rel="noreferrer">
                  {privacyContact.replace(/^mailto:/i, '')}
                </a>
              ) : (
                privacyContact
              )}
            </p>
          )}
        </section>
        <section>
          {host ? (
            <>
              <h3>{t('privacy.hosting.host.title')}</h3>
              <p>{t('privacy.hosting.host', { host })}</p>
            </>
          ) : (
            <>
              <h3>{t('privacy.hosting.title')}</h3>
              <p>
                {t('privacy.hosting')}{' '}
                <a href={GITHUB_PRIVACY_URL} target="_blank" rel="noreferrer">
                  {t('privacy.hosting.link')}
                </a>
              </p>
            </>
          )}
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
