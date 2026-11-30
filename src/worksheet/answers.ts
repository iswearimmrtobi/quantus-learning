import type { Answer, Check, OwnAnswer } from './model';

/** The answer a station starts with: nothing typed or chosen. */
export function emptyAnswer(check: Check): Answer {
  switch (check.type) {
    case 'value':
      return '';
    case 'own':
      return { part: '', quantity: 'current', value: '' };
  }
}

/** Whether `answer` is complete enough to be checked. */
export function ready(check: Check, answer: Answer): boolean {
  switch (check.type) {
    case 'value':
      return typeof answer === 'string' && answer.trim() !== '';
    case 'own': {
      const own = answer as OwnAnswer;
      return own.part !== '' && own.value.trim() !== '';
    }
  }
}
