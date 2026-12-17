import type { Locales } from './locales';
import type { Drawn } from './draw-values';
import type { TextScope } from './texts';
import type { Value } from './values';

/** The texts of a drawn sheet: its values by name, its scenario's texts, keys relative to the lesson. */
export const scopeOf = (drawn: Drawn, locales: Locales, extra: Record<string, Value> = {}): TextScope => ({
  locales,
  namespace: drawn.id,
  lookup: (name) => extra[name] ?? drawn.values[name],
  ...(drawn.scenario ? { scenario: `${drawn.id}.scenario.${drawn.scenario.id}` } : {}),
});

/** A key as a lesson writes it where a scenario's text may stand: `scenario.source` is the drawn scenario's. */
export const scenarioKey = (drawn: Drawn, key: string): string => (key.startsWith('scenario.') && drawn.scenario ? `scenario.${drawn.scenario.id}.${key.slice('scenario.'.length)}` : key);
