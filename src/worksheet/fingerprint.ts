import type { Worksheet } from './model';

/**
 * What a task's wording is made of: free to change without the task changing. Texts in a language
 * (`{ en, de }`) are left out wherever they are; these keys hold only explanation or links to it.
 */
const WORDING = new Set(['hints', 'solution', 'working', 'placeholder', 'cards', 'frameCards', 'clips', 'spotlights', 'learn', 'welcome', 'caption']);

const LANGUAGES = new Set(['en', 'de']);

/** A text given per language, such as a title or a question. */
const isLocalized = (value: object): boolean => {
  const entries = Object.entries(value);
  return entries.length > 0 && entries.every(([key, text]) => LANGUAGES.has(key) && typeof text === 'string');
};

/** `value` as JSON with its keys in order and its wording left out; undefined where it is wording. */
function canonical(value: unknown): string | undefined {
  if (value === undefined || typeof value === 'function') return undefined;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonical(item) ?? 'null').join(',')}]`;
  if (isLocalized(value)) return undefined;
  const fields = Object.keys(value)
    .filter((key) => !WORDING.has(key))
    .sort()
    .flatMap((key) => {
      const field = canonical((value as Record<string, unknown>)[key]);
      return field === undefined ? [] : [`${JSON.stringify(key)}:${field}`];
    });
  return `{${fields.join(',')}}`;
}

/** cyrb53: a quick 53-bit string hash, as 14 hex digits. */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/**
 * A worksheet as its task is hashed: a circuit figure counts as its fields at the top, without its
 * kind, the shape in which the fingerprints were first recorded; so they stay as they are.
 */
function identity(worksheet: Worksheet): object {
  const { figure, ...rest } = worksheet;
  if (figure?.kind !== 'circuit') return worksheet;
  const { kind: _kind, ...fields } = figure;
  return { ...rest, ...fields };
}

/**
 * The task a worksheet sets, as a short hash: its values, circuit, frames, stations and what each
 * checks. Wording (texts, hints, solutions, info cards) is left out, so it can be improved freely;
 * anything else that changes is a different task, and progress saved on the old one no longer fits.
 */
export const fingerprint = (worksheet: Worksheet): string => hash(canonical(identity(worksheet)) ?? '');
