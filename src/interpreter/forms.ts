import { VALUE_FORMS } from './draw-values';
import { DERIVED_FORMS, LOGIC_FORMS } from './logic';
import { BIT_FORMS } from './bits';

/**
 * Every form of value the interpreter draws: those of draw-values.ts and the blocks' (logic, …),
 * registered here so that the blocks may read what draw-values.ts gives them.
 */
Object.assign(VALUE_FORMS, LOGIC_FORMS, DERIVED_FORMS, BIT_FORMS);

export { VALUE_FORMS };
