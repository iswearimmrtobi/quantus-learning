import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { api, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { ladder, part, series } from '@sdk/circuit';
import { loadEngineForTests } from '../../test/engine';
import { AIDS_OFF } from '../../settings';
import { EMPTY_DRAWING, type Drawing } from '../../worksheet/drawing';
import type { Station, Worksheet } from '../../worksheet/model';
import { useFigureMarks, type Advice } from './useFigureMarks';

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await loadEngineForTests();
});

let host: HTMLElement;
afterEach(() => host?.remove());

const { elements } = ladder([
  series([part({ id: 'V1', kind: 'voltageSource', u: '12V' }), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })]),
  part({ id: 'R3', kind: 'resistor', r: '2k\\Omega' }),
  series([part({ id: 'V2', kind: 'voltageSource', u: '9V' }), part({ id: 'R2', kind: 'resistor', r: '2k\\Omega' })]),
]);

/** Two current arrows of one branch against each other. */
const against: Drawing = { ...EMPTY_DRAWING, currents: [{ id: 'R1', forward: true }, { id: 'V1', forward: false }] };

const arrowsStation = { id: 'arrows', kind: 'A2', check: { type: 'arrows', currents: true, voltages: false, system: 'consumer' } } as unknown as Station;

/** The advice the figure gives for `initial` on a sheet whose level offers `stations`, once it has settled. */
async function adviceFor(initial: Drawing, stations: Station[]): Promise<Advice> {
  const solution: Kirchhoff = await api.solveKirchhoff(toKirchhoffRequest(elements));
  const worksheet = { id: 'test', parts: [{ stations }], further: [] } as unknown as Worksheet;
  let advice: Advice | null = null;
  function Probe() {
    advice = useFigureMarks({ worksheet, stations, active: undefined, aids: AIDS_OFF, solution, elements, frames: [], initial }).advice;
    return null;
  }
  host = document.body.appendChild(document.createElement('div'));
  await act(async () => createRoot(host).render(<Probe />));
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
  return advice!;
}

describe('the figure’s tips on marks', () => {
  it('names wrong marks of a kind no station asks for as they are drawn', async () => {
    const advice = await adviceFor(against, []);
    expect(advice.problems.map((p) => p.key)).toEqual(['conflict']);
    expect([...advice.wrong]).toEqual(['current:V1']);
  });

  it('leaves the marks a station asks for to that station', async () => {
    const advice = await adviceFor(against, [arrowsStation]);
    expect(advice.problems).toEqual([]);
  });
});
