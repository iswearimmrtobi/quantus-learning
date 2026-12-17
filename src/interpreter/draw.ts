import type { Drawing } from './lesson';

/**
 * The interpreter (design/platform-v2.md § Loading and security, 3): a lesson of the format 2,
 * a seed and a variant turned into the worksheet the app shows; an exam into its parts.
 */
export const DRAWING: Drawing = {
  lesson: (_pack, id) => {
    throw new Error(`lessons/${id}.yaml: this app cannot draw lessons of the format 2 yet`);
  },
  exam: (_pack, id) => {
    throw new Error(`exams/${id}.yaml: this app cannot draw exams of the format 2 yet`);
  },
};
