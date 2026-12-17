import { DATA_FORMAT } from '@sdk/index';
import type { Subject } from '@sdk/subject';
import type { Localized } from '../texts';
import { rememberWorld, type BakedWorld } from '../world/bake';

/**
 * The content packs, as the built site loads them: `config.json` next to the page lists their
 * URLs; each has a `manifest.json` and a `pack.js` (`npm run packs`). A pack of another data format
 * is refused; of two packs with the same subject, the later in the list wins.
 */

/**
 * Who runs this copy of the site, for the privacy notice and the footer. Not given, the notice
 * names no one: the official site sets its own in the Pages build (scripts/site-config.mjs).
 */
export interface Site {
  /** Who is responsible for the site and serves it, e.g. "Hochschule Musterstadt". */
  host?: string;
  /** Where to ask about privacy: an e-mail address or a URL. */
  privacyContact?: string;
  /** The URL of the imprint (Impressum). */
  imprint?: string;
  /** Served by GitHub Pages: the notice then speaks of GitHub as the host. */
  hostedBy?: 'github-pages';
}

/** `config.json`: the packs to load, relative to it, in order; and who runs the site. */
export interface PackConfig extends Site {
  packs: string[];
}

/** A pack's `manifest.json`, as the pack build writes it. */
export interface Manifest {
  subject: string;
  title: Localized;
  version: string;
  format: number;
  debugOnly?: boolean;
  /** Its world map drawn ahead (`world.json`), relative to the pack. */
  world?: string;
}

/** What a built `pack.js` exports. */
export interface PackModule {
  default: Subject;
  format: number;
}

/** Why a pack is not there: the start page shows it as a card. */
export type PackProblem =
  | { kind: 'config'; detail: string }
  | { kind: 'manifest' | 'import'; url: string; detail: string }
  | { kind: 'format'; url: string; title?: Localized; format: number }
  | { kind: 'mismatch'; url: string; title?: Localized; subject: string };

/** A subject given by a pack listed earlier and replaced by a later one with the same id (debug mode notes it). */
export interface Override {
  subject: string;
  url: string;
  by: string;
}

export interface Packs {
  subjects: Subject[];
  problems: PackProblem[];
  overrides: Override[];
  site?: Site;
}

/** How the loader reaches the network and the modules: the browser's, or stand-ins in a test. */
export interface Fetching {
  json(url: string): Promise<unknown>;
  module(url: string): Promise<PackModule>;
}

const BROWSER: Fetching = {
  json: async (url) => {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return response.json();
  },
  module: (url) => import(/* @vite-ignore */ url),
};

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The packs `config` (a URL) lists, each loaded, with what went wrong. */
export async function loadPacks(config: string, fetching: Fetching = BROWSER): Promise<Packs> {
  let urls: string[];
  let site: Site;
  try {
    const data = (await fetching.json(config)) as Partial<PackConfig>;
    if (!Array.isArray(data?.packs)) throw new Error('no list "packs"');
    urls = data.packs.map((url) => new URL(url.endsWith('/') ? url : `${url}/`, config).href);
    site = siteOf(data);
  } catch (error) {
    return { subjects: [], problems: [{ kind: 'config', detail: `${config}: ${message(error)}` }], overrides: [] };
  }
  const loaded = await Promise.all(urls.map((url) => loadPack(url, fetching)));
  return { ...combine(loaded.map((result, k) => ({ url: urls[k], ...result }))), site };
}

/** The texts about the site in `config.json`: those given and not empty. */
function siteOf(data: Partial<PackConfig>): Site {
  const site: Site = {};
  for (const key of ['host', 'privacyContact', 'imprint'] as const) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) site[key] = value.trim();
  }
  if (data.hostedBy === 'github-pages') site.hostedBy = 'github-pages';
  return site;
}

/** One pack at `url` (its folder): its subject, or what keeps it out. */
export async function loadPack(url: string, fetching: Fetching): Promise<{ subject: Subject } | { problem: PackProblem }> {
  let manifest: Manifest;
  try {
    manifest = (await fetching.json(new URL('manifest.json', url).href)) as Manifest;
    if (typeof manifest?.subject !== 'string') throw new Error('no subject');
  } catch (error) {
    return { problem: { kind: 'manifest', url, detail: message(error) } };
  }
  if (manifest.format !== DATA_FORMAT) return { problem: { kind: 'format', url, title: manifest.title, format: manifest.format } };
  // The world drawn ahead comes with the pack; without it the map is drawn on the page.
  const world = manifest.world ? fetching.json(new URL(manifest.world, url).href).catch(() => null) : Promise.resolve(null);
  let pack: PackModule;
  try {
    pack = await fetching.module(new URL('pack.js', url).href);
  } catch (error) {
    return { problem: { kind: 'import', url, detail: message(error) } };
  }
  if (pack.format !== DATA_FORMAT) return { problem: { kind: 'format', url, title: manifest.title, format: pack.format } };
  if (pack.default?.id !== manifest.subject) return { problem: { kind: 'mismatch', url, title: manifest.title, subject: String(pack.default?.id) } };
  const baked = (await world) as BakedWorld | null;
  if (baked) rememberWorld(pack.default, baked);
  return { subject: pack.default };
}

/**
 * The subjects of the packs in the order listed, a later pack with the same subject taking the
 * earlier one's place; and the problems.
 */
export function combine(results: ({ url: string } & ({ subject: Subject } | { problem: PackProblem }))[]): Packs {
  const subjects: Subject[] = [];
  const from: string[] = [];
  const problems: PackProblem[] = [];
  const overrides: Override[] = [];
  for (const result of results) {
    if ('problem' in result) {
      problems.push(result.problem);
      continue;
    }
    const at = subjects.findIndex((s) => s.id === result.subject.id);
    if (at < 0) {
      subjects.push(result.subject);
      from.push(result.url);
    } else {
      overrides.push({ subject: result.subject.id, url: from[at], by: result.url });
      subjects[at] = result.subject;
      from[at] = result.url;
    }
  }
  return { subjects, problems, overrides };
}
