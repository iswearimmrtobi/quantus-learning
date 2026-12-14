import { useEffect, useMemo, useState } from 'react';
import type { LogicPart } from '@quantus/logic/circuit';
import { staticPicture } from '@quantus/logic/kit';
import { circuitOf } from './draw';

/** The gate symbols: IEC rectangles, as the German courses draw them. */
export const SYMBOLS = 'iec' as const;

/** The parts of the circuit of `latex`, once drawn; null while it is, or if it cannot be. */
export function useCircuitOf(inputs: string[], latex: string | undefined, output = 'f'): LogicPart[] | null {
  const [parts, setParts] = useState<LogicPart[] | null>(null);
  const key = JSON.stringify([inputs, latex, output]);
  useEffect(() => {
    let live = true;
    setParts(null);
    if (latex) circuitOf(inputs, latex, output).then((p) => live && setParts(p), () => live && setParts(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return parts;
}

/**
 * A gate circuit as a picture, from its parts or drawn from an expression; with `switches` (by
 * input name) the nets show their values, the lamp lit or not.
 */
export function LogicPicture({ parts, inputs, latex, output, switches, alt, small }: { parts?: LogicPart[]; inputs?: string[]; latex?: string; output?: string; switches?: Map<string, boolean>; alt: string; small?: boolean }) {
  const drawn = useCircuitOf(inputs ?? [], parts ? undefined : latex, output);
  const shown = parts ?? drawn;
  const picture = useMemo(() => (shown?.length ? staticPicture(shown, SYMBOLS, 'app', switches) : null), [shown, switches]);
  if (!picture) return <span className="learn-logic-picture empty" aria-label={alt} />;
  const scale = small ? Math.min(1, 260 / picture.width) : 1;
  return (
    <img
      className="learn-logic-picture"
      alt={alt}
      width={picture.width * scale}
      height={picture.height * scale}
      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture.svg)}`}
    />
  );
}
