import type { ComponentType } from 'react';
import { INPUTS } from './kinds/inputs';
import type { InputProps } from './kinds/registry';

/** The inputs of a station, as its kind asks (src/kinds/inputs.tsx). */
export function StationInput(props: InputProps) {
  const Input = INPUTS[props.check.type] as ComponentType<InputProps> | null;
  return Input ? <Input {...props} /> : null;
}
