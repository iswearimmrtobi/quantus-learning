import { VALUE_FORMS } from './draw-values';
import { LOGIC_FORMS } from './logic';

/**
 * Every form of value the interpreter draws: those of draw-values.ts and the blocks' (logic, …),
 * registered here so that the blocks may read what draw-values.ts gives them.
 */
Object.assign(VALUE_FORMS, LOGIC_FORMS);

export { VALUE_FORMS };
