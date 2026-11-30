import type { Answer, Check, ModelOption, OwnAnswer, Verdict, Worksheet } from './model';
import type { StationState } from './state';

/** The answer a station starts with: nothing typed or chosen. */
export function emptyAnswer(check: Check): Answer {
  switch (check.type) {
    case 'value':
    case 'model':
      return '';
    case 'own':
      return { part: '', quantity: 'current', value: '' };
  }
}

/** Whether `answer` is complete enough to be checked. */
export function ready(check: Check, answer: Answer): boolean {
  switch (check.type) {
    case 'value':
    case 'model':
      return typeof answer === 'string' && answer.trim() !== '';
    case 'own': {
      const own = answer as OwnAnswer;
      return own.part !== '' && own.value.trim() !== '';
    }
  }
}

/** A1: the model chosen is the right one, or why not. */
export function checkModel(options: ModelOption[], chosen: string): Verdict {
  const option = options.find((o) => o.id === chosen);
  if (option?.right) return { kind: 'right' };
  return { kind: 'explained', why: option?.why ? [option.why] : [], missing: false };
}

/**
 * What the placeholder frames hold now, by frame id: the right model once the station is done,
 * else the one last checked; nothing before.
 */
export function chosenModels(worksheet: Worksheet, states: Record<string, StationState>): Map<string, ModelOption> {
  const chosen = new Map<string, ModelOption>();
  const stations = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) => [s, ...(s.instead ? [s.instead] : [])]);
  for (const station of stations) {
    if (station.check.type !== 'model') continue;
    const state = states[station.id];
    const done = state?.solved || state?.solutionShown;
    const option = station.check.options.find((o) => (done ? o.right : o.id === state?.answer));
    if (option) chosen.set(station.check.frame, option);
  }
  return chosen;
}
