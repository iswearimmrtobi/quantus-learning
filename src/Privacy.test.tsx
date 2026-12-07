import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { contactHref, Privacy } from './Privacy';
import type { Site } from './packs/loader';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show(site?: Site) {
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<Privacy site={site} onClose={() => {}} />));
  return host.textContent ?? '';
}

describe('the privacy notice', () => {
  it('names no one when config.json names no host: a copy never passes for the official site', () => {
    const text = show({});
    expect(text).toContain('does not name who runs it');
    expect(text).not.toMatch(/GitHub|Tobias/);
    expect(host.querySelector('a')).toBeNull();
  });

  it('speaks of GitHub Pages for the official site, with its contact', () => {
    const text = show({ host: 'Tobias Schmidt', privacyContact: 'https://github.com/iswearimmrtobi/quantus-learning', hostedBy: 'github-pages' });
    expect(text).toContain('Tobias Schmidt is responsible for this site.');
    expect(text).toContain('Hosting on GitHub Pages');
    expect(host.querySelector('a[href="https://github.com/iswearimmrtobi/quantus-learning"]')).not.toBeNull();
  });

  it('names the host of a copy of the site, and its privacy contact', () => {
    const text = show({ host: 'Hochschule Musterstadt', privacyContact: 'datenschutz@example.org' });
    expect(text).toContain('Hochschule Musterstadt is responsible for this site.');
    expect(text).toContain('The site is served by Hochschule Musterstadt.');
    expect(text).not.toContain('GitHub');
    expect(host.querySelector('a[href="mailto:datenschutz@example.org"]')?.textContent).toBe('datenschutz@example.org');
  });
});

describe('a privacy contact', () => {
  it('leads to an e-mail or a web page, and is text otherwise', () => {
    expect(contactHref('a@b.de')).toBe('mailto:a@b.de');
    expect(contactHref('https://example.org/privacy')).toBe('https://example.org/privacy');
    expect(contactHref('mailto:a@b.de')).toBe('mailto:a@b.de');
    expect(contactHref('Room 1.23, Main building')).toBeUndefined();
  });
});
