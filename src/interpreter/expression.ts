import { invoke } from '../engine/pkg/quantus_learning_engine.js';
import { number, toJson, word, type Value } from './values';

/**
 * Expressions of the lessons' dialect (spec/lesson.md § Expressions), worked out by the engine
 * (`expression`, M21.3) while a sheet is drawn. The app draws a sheet only once the engine is
 * loaded, so this calls it directly, without waiting.
 */

/** What the engine gives back for a value. */
type Answer = { kind: 'number'; number: string; exact?: string; latex?: string } | { kind: 'word'; word: string } | { kind: 'list'; items: Answer[] };

/** Why an expression could not be worked out: its text and the engine's message. */
export class ExpressionError extends Error {}

const ask = (request: Record<string, unknown>): { names: string[]; words: { name: string; word: string }[]; value?: Answer } => {
  let answer: string;
  try {
    answer = invoke('expression', JSON.stringify({ request }));
  } catch (failure) {
    let message = String(failure);
    try {
      const parsed = JSON.parse(message) as { message?: string; error?: string };
      message = parsed.message ?? parsed.error ?? message;
    } catch {
      // A failure that is no ApiError is shown as it is.
    }
    throw new ExpressionError(`${String(request.expression)}: ${message}`);
  }
  return JSON.parse(answer);
};

/** An answer of the engine as a value: a number exactly where it is rational. */
function valueOf(answer: Answer): Value {
  switch (answer.kind) {
    case 'number':
      return number(Number(answer.number), answer.exact !== undefined ? { exact: answer.exact } : {});
    case 'word':
      return word(answer.word);
    case 'list':
      return { kind: 'list', items: answer.items.map(valueOf) };
  }
}

/** The values an expression may read, as the engine takes them. */
export const engineValues = (values: Record<string, Value>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [name, toJson(value)]));

/** What `expression` comes to over `values`. A number written as one (`12`) needs no engine. */
export function evaluate(expression: string | number | boolean, values: Record<string, Value>): Value {
  if (typeof expression === 'number') return number(expression, { exact: String(expression) });
  if (typeof expression === 'boolean') return number(expression ? 1 : 0, { exact: expression ? '1' : '0' });
  const { value } = ask({ expression, values: engineValues(values) });
  if (!value) throw new ExpressionError(`${expression}: no value`);
  return valueOf(value);
}

/** Whether a condition holds: a number other than 0. */
export function holds(expression: string | number | boolean, values: Record<string, Value>): boolean {
  const value = evaluate(expression, values);
  if (value.kind !== 'number') throw new ExpressionError(`${String(expression)}: not a condition`);
  return value.value !== 0;
}

/** The names an expression reads, each once, in order (`u`, `material.rho`). */
export const namesIn = (expression: string, words: string[] = []): string[] => ask({ expression, words }).names;

/** The exact value of `expression` over `values` as LaTeX Quantus reads, where it is rational (`\frac{12}{7}`). */
export function exactLatex(expression: string, values: Record<string, Value>): string | undefined {
  const { value } = ask({ expression, values: engineValues(values) });
  return value?.kind === 'number' ? value.latex : undefined;
}
