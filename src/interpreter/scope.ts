import type { Locales } from './locales';
import type { Drawn } from './draw-values';
import type { TextScope } from './texts';
import type { Value } from './values';

/** The texts of a drawn sheet: its values by name, its scenario's texts, keys relative to the lesson. */
export const scopeOf = (drawn: Drawn, locales: Locales, extra: Record<string, Value> = {}): TextScope => ({
  locales,
  namespace: drawn.id,
  lookup: (name) => extra[name] ?? drawn.values[name],
  ...(drawn.scenario ? { scenario: drawn.scenarioTexts ?? `${drawn.id}.scenario.${drawn.scenario.id}` } : {}),
});


