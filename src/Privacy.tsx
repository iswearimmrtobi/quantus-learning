import { useEffect, useRef } from 'react';
import type { Site } from './packs/loader';
import { useLearnT } from './texts';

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
 * Who runs the site comes from `config.json` (`site`). A copy that names no one says so: the
 * official site's texts are set by its Pages build only (scripts/site-config.mjs).
 */
export function Privacy({ site = {}, onClose }: { site?: Site; onClose(): void }) {
  const t = useLearnT();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  const { host, privacyContact, hostedBy } = site;
  const href = privacyContact && contactHref(privacyContact);

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog">
        <h2 id="privacy-title">{t('privacy.title')}</h2>
        <section>
          <h3>{t('privacy.responsible.title')}</h3>
          <p>{host ? t('privacy.responsible.host', { host }) : t('privacy.responsible.none')}</p>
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
          {hostedBy === 'github-pages' ? (
            <>
              <h3>{t('privacy.hosting.pages.title')}</h3>
              <p>
                {t('privacy.hosting')}{' '}
                <a href={GITHUB_PRIVACY_URL} target="_blank" rel="noreferrer">
                  {t('privacy.hosting.link')}
                </a>
              </p>
            </>
          ) : (
            <>
              <h3>{t('privacy.hosting.host.title')}</h3>
              <p>{host ? t('privacy.hosting.host', { host }) : t('privacy.hosting.none')}</p>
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
