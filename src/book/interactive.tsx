import { useId, useMemo, useState, type ReactNode } from 'react';
import { Katex } from '@quantus/components/Katex';
import { parseRange, rangeValues } from '../format/ranges';
import { valueTex } from '../interpreter/format';
import { number } from '../interpreter/values';
import { paramValues, type Params } from './evaluate';
import type { BookScope } from './scope';

/**
 * Sliders (spec/book.md § Interactive, but fixed): a param of a figure moved by the reader, and
 * the figure follows.
 */

/** The values a slider of `param` stops at: its range's, or a hundred steps across it. */
export function stopsOf(param: Params[string]): number[] {
  if (!param.range) return [param.value];
  const range = parseRange(param.range);
  const values = rangeValues(range);
  if (values.length >= 2 && values.length <= 1001) return values;
  return Array.from({ length: 101 }, (_, k) => range.from + ((range.to - range.from) * k) / 100);
}

/** The stop nearest `value`. */
const nearest = (stops: number[], value: number) => stops.reduce((best, s, k) => (Math.abs(s - value) < Math.abs(stops[best] - value) ? k : best), 0);

/** A figure with sliders for those of its params that have one; `children` draws it at the values set. */
export function WithSliders({ params, scope, children }: { params: Params | undefined; scope: BookScope; children(values: Record<string, number>): ReactNode }) {
  const [values, setValues] = useState(() => paramValues(params));
  const sliders = Object.entries(params ?? {}).filter(([, p]) => p.slider && p.range);
  const stops = useMemo(() => Object.fromEntries(sliders.map(([name, p]) => [name, stopsOf(p)])), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const id = useId();
  return (
    <>
      {children(values)}
      {sliders.length > 0 && (
        <div className="learn-book-sliders">
          {sliders.map(([name, p]) => {
            const value = values[name];
            const shown = `${name} = ${valueTex(number(value, p.unit ? { unit: p.unit } : {}), scope.language)}`;
            return (
              <label key={name} className="learn-book-slider">
                <Katex latex={shown} />
                <input
                  id={`${id}-${name}`}
                  type="range"
                  min={0}
                  max={stops[name].length - 1}
                  step={1}
                  value={nearest(stops[name], value)}
                  aria-valuetext={shown.replace(/\\,/g, ' ').replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/\{,\}/g, ',')}
                  onChange={(e) => setValues((v) => ({ ...v, [name]: stops[name][Number(e.target.value)] }))}
                />
              </label>
            );
          })}
        </div>
      )}
    </>
  );
}
