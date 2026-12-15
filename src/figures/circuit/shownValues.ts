import { useEffect, useMemo, useState } from 'react';
import { api } from '@quantus/api';
import { IDEAL_FIELDS, type EditorElement } from '@quantus/circuit/model';

/**
 * A part's values as the figure shows them. A lesson writes them exactly, so the engine computes
 * with them (`\frac{12}{7}\Omega`, a fraction in a fraction); the figure shows a number with at
 * most two decimals and its unit instead: `1{,}71\,\mathrm{\Omega}`.
 */

/** The units a prefix is put in front of, so 4126 Ω shows as 4,13 kΩ and 0,02 A as 20 mA. */
const PREFIXED = new Set(['Ω', 'V', 'A', 'W']);
const PREFIXES: [number, string][] = [
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, '\\mu '],
];

/** A number and a unit as typed, plain already: no fraction, product or power, two decimals at most. */
const PLAIN = /^\s*-?\d+(?:(?:\.|,|\{,\})\d{1,2})?\s*(?:\\,|\\;|\s)*(?:\\mathrm\{[^{}]*\}|\\?[A-Za-zµΩ° ]+)*\s*$/;

/** Whether `latex` is shown as it is. */
export const isPlain = (latex: string) => PLAIN.test(latex) && !/\\(frac|cdot|sqrt|times|left)|[/^()]/.test(latex);

/** `x` to two decimals at most, or to two significant digits when that would show it as 0. */
function rounded(x: number): number {
  const fixed = Number(x.toFixed(2));
  return fixed === 0 && x !== 0 ? Number(x.toPrecision(2)) : fixed;
}

/** An evaluated value as the figure shows it: `4{,}13\,\mathrm{k\Omega}`. */
export function shownValue(value: number, unit: string, unitLatex: string, language: string): string {
  let [number, prefix] = [value, ''];
  if (PREFIXED.has(unit) && value !== 0) {
    const [factor, p] = PREFIXES.find(([f]) => Math.abs(value) >= f * 0.9999995) ?? PREFIXES[PREFIXES.length - 1];
    [number, prefix] = [value / factor, p];
  }
  const digits = String(rounded(number));
  const shown = language === 'de' ? digits.replace('.', '{,}') : digits;
  const unitPart = prefix ? `\\mathrm{${prefix}${unit === 'Ω' ? '\\Omega' : unit}}` : unitLatex;
  return unitPart ? `${shown}\\,${unitPart}` : shown;
}

/** What has been worked out already, by language and LaTeX; null when the engine could not read it. */
const cache = new Map<string, string | null>();
const keyOf = (latex: string, language: string) => `${language}|${latex}`;

async function work(latex: string, language: string): Promise<void> {
  const key = keyOf(latex, language);
  if (cache.has(key)) return;
  try {
    const c = await api.evaluate(latex);
    const value = Number(c.value);
    cache.set(key, c.imaginary || !Number.isFinite(value) ? null : shownValue(value, c.unit, c.unitLatex, language));
  } catch {
    cache.set(key, null);
  }
}

/** The fields of a part that hold a value, as LaTeX, by key. */
function valueFields(element: EditorElement): [string, string][] {
  const record = element as unknown as Record<string, unknown>;
  return IDEAL_FIELDS[element.kind].flatMap(({ key }) => {
    const value = record[key];
    return typeof value === 'string' && value.trim() !== '' && !isPlain(value) ? [[key, value.trim()] as [string, string]] : [];
  });
}

/**
 * The elements with their values as the figure shows them. A value still being worked out is
 * left out meanwhile, rather than shown as a fraction; one the engine cannot read stays as written.
 */
export function useShownElements(elements: EditorElement[], language: string, active: boolean): EditorElement[] {
  const pending = useMemo(
    () => (active ? [...new Set(elements.flatMap((e) => valueFields(e).map(([, latex]) => latex)))].filter((l) => !cache.has(keyOf(l, language))) : []),
    [elements, language, active],
  );
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (pending.length === 0) return;
    let current = true;
    void Promise.all(pending.map((l) => work(l, language))).then(() => current && setDone((k) => k + 1));
    return () => {
      current = false;
    };
  }, [pending, language]);

  return useMemo(() => {
    if (!active) return elements;
    return elements.map((element) => {
      const fields = valueFields(element);
      if (fields.length === 0) return element;
      const next = { ...element } as unknown as Record<string, unknown>;
      for (const [key, latex] of fields) {
        const shown = cache.get(keyOf(latex, language));
        next[key] = shown === undefined ? '' : (shown ?? latex);
      }
      return next as unknown as EditorElement;
    });
    // `done` counts the values worked out: the cache has more of them then.
  }, [elements, language, active, done]);
}

/** The elements the figure hands back, with the values it showed rounded put back as written. */
export function withWritten(next: EditorElement[], written: EditorElement[], shown: EditorElement[]): EditorElement[] {
  const byId = (list: EditorElement[]) => new Map(list.map((e) => [e.id, e as unknown as Record<string, unknown>]));
  const [original, display] = [byId(written), byId(shown)];
  return next.map((element) => {
    const [o, d] = [original.get(element.id), display.get(element.id)];
    if (!o || !d) return element;
    const back = { ...element } as unknown as Record<string, unknown>;
    for (const { key } of IDEAL_FIELDS[element.kind]) if (back[key] === d[key] && d[key] !== o[key]) back[key] = o[key];
    return back as unknown as EditorElement;
  });
}
