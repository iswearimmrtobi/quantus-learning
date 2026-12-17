import { beforeAll, describe, expect, it } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { loadEngineForTests } from '../test/engine';
import { workedOut } from './worked';

beforeAll(loadEngineForTests);

describe('the working of a station', () => {
  it('writes the formula, the values put in and the result as equations of the quantity', async () => {
    const [line] = await workedOut([{ quantity: 'r', formula: '\\frac{\\sym{u}}{\\sym{i}}', values: { u: '12\\,\\mathrm{V}', i: '0.5\\,\\mathrm{A}' } }], { r: 'R', u: 'U', i: 'I' }, 'en');
    expect(line!.error).toBeUndefined();
    const latex = line!.steps.map((s) => s.latex.replace(/\s/g, ''));
    expect(latex[0]).toBe('{R}=\\frac{{U}}{{I}}');
    expect(line!.steps.map((s) => s.kind)).toContain('substituted');
    expect(latex.at(-1)).toBe('{R}=24\\,\\mathrm{\\Omega}');
    expect(line!.result?.unit).toBe('Ω');
  });

  it('puts a result into the lines after it, and says ≈ where it rounds', async () => {
    const lines = await workedOut(
      [
        { quantity: 'total', formula: '\\sym{a} + \\sym{b}', values: { a: '1\\,\\mathrm{k\\Omega}', b: '2\\,\\mathrm{k\\Omega}' }, names: { total: 'R_{\\mathrm{ges}}' } },
        { quantity: 'i', formula: '\\frac{\\sym{u}}{\\sym{total}}', values: { u: '10\\,\\mathrm{V}' } },
      ],
      { a: 'R_1', b: 'R_2', u: 'U', i: 'I' },
      'de',
    );
    expect(lines.map((l) => l.error)).toEqual([undefined, undefined]);
    expect(lines[1]!.steps[0]!.latex).toContain('{R_{\\mathrm{ges}}}');
    expect(lines[1]!.steps.at(-1)!.latex).toMatch(/^\{I\} \\approx 3\{,\}333\\,\\mathrm\{mA\}$/);
    expect(Number(lines[1]!.result?.value)).toBeCloseTo(1 / 300, 6);
    // No step writes the long decimals of the exact result.
    for (const step of lines[1]!.steps) expect(step.latex, step.latex).not.toMatch(/\d{7}/);
  });

  it('writes no formula for a quantity only converted', async () => {
    const [line] = await workedOut([{ quantity: 'i', formula: '\\sym{i}', values: { i: '0.25\\,\\mathrm{A}' } }], { i: 'I' }, 'en');
    expect(line!.steps.map((s) => s.latex)).toEqual(['{I} = 0.25\\,\\mathrm{A}', '{I} = 250\\,\\mathrm{mA}']);
  });

  it('writes the result in the unit asked, a share in percent and euros to the cent', async () => {
    const [energy, cost] = await workedOut(
      [
        { quantity: 'w', formula: '\\sym{p} \\cdot \\sym{t}', values: { p: '2\\,\\mathrm{kW}', t: '3\\,\\mathrm{h}' }, unit: 'kWh' },
        { quantity: 'cost', formula: '\\frac{\\sym{w}}{1\\,\\mathrm{kWh}} \\cdot \\sym{price}', values: { price: '0.3555' }, unit: '€', names: { cost: { en: '\\text{cost}', de: '\\text{Kosten}' } } },
      ],
      { w: 'W', p: 'P', t: 't' },
      'de',
    );
    expect(energy!.steps.at(-1)!.latex).toBe('{W} = 6\\,\\mathrm{kWh}');
    expect(cost!.steps.at(-1)!.latex).toBe('{\\text{Kosten}} \\approx 2{,}13\\,\\text{€}');
    const [share] = await workedOut([{ quantity: 'eta', formula: '\\frac{\\sym{a}}{\\sym{b}}', values: { a: '9\\,\\Omega', b: '10\\,\\Omega' }, unit: '%' }], { eta: '\\eta' }, 'de');
    expect(share!.steps.at(-1)!.latex).toBe('{\\eta} = 90\\,\\%');
    const [plain] = await workedOut([{ quantity: 'x', formula: '\\frac{\\sym{a}}{\\sym{b}}', values: { a: '12', b: '4' }, unit: 'km/h' }], { x: 'x' }, 'en');
    expect(plain!.steps.at(-1)!.latex).toBe('{x} = 3\\,\\frac{\\mathrm{km}}{\\mathrm{h}}');
    expect(plain!.result!.result).toBe('3\\,\\frac{\\mathrm{km}}{\\mathrm{h}}');
  });

  it('shows a line written as it is, with the names', async () => {
    const [line] = await workedOut([{ line: '\\sym{u} = \\sym{r} \\cdot \\sym{i}' }], { u: 'U_q' }, 'en');
    expect(line!.steps).toEqual([{ kind: 'line', latex: '{U_q} = {r} \\cdot {i}' }]);
  });

  it('says which value is missing, and what the engine could not read', async () => {
    const [missing, unreadable] = await workedOut(
      [
        { quantity: 'p', formula: '\\sym{u} \\cdot \\sym{i}', values: { u: '1\\,\\mathrm{V}' } },
        { quantity: 'q', formula: '\\frac{\\sym{u}}{', values: { u: '1\\,\\mathrm{V}' } },
      ],
      {},
      'en',
    );
    expect(missing!.error).toMatch(/i/);
    expect(unreadable!.error).toBeTruthy();
  });

  it('leaves the learner’s session without its values', async () => {
    await workedOut([{ quantity: 'p', formula: '\\sym{u}', values: { u: '1\\,\\mathrm{V}' } }], {}, 'en');
    await expect(invoke('calc', { request: { latex: '\\xi_{1}', values: [] } })).rejects.toBeTruthy();
  });
});
