import type { Point } from '@quantus/schematic/geometry';
import { kindOf } from '../kinds/index';
import { pointKey } from './draw';
import type { Station, Worksheet } from './model';

/** `station` with every part its check, slider and replacement refer to named by `to`. */
export function renamedStation(station: Station, to: (id: string) => string, at: (p: Point) => Point = (p) => p): Station {
  const check = kindOf(station.check.type).rename?.(station.check, to, at) ?? station.check;
  return {
    ...station,
    check,
    ...(station.slider ? { slider: { ...station.slider, part: to(station.slider.part), ...(station.slider.also ? { also: station.slider.also.map(to) } : {}) } } : {}),
    ...(station.instead ? { instead: renamedStation(station.instead, to, at) } : {}),
  };
}

/**
 * The worksheet with its parts renamed as `parts` says (its id → the learner's, from A27's verdict)
 * and the points its checks name moved as `points` says (by `pointKey`): every check refers to the
 * learner's parts, so the sheet goes on in their drawing.
 */
export function renameParts(worksheet: Worksheet, parts: Record<string, string>, points: Record<string, Point> = {}): Worksheet {
  const to = (id: string) => parts[id] ?? id;
  const at = (p: Point) => points[pointKey(p)] ?? p;
  return {
    ...worksheet,
    parts: worksheet.parts.map((part) => ({ ...part, stations: part.stations.map((s) => renamedStation(s, to, at)) })),
    further: worksheet.further.map((s) => renamedStation(s, to, at)),
  };
}
