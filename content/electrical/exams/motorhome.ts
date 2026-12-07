import type { Random } from '@sdk/random';
import { examPart, type ExamGenerator } from '@sdk/exam';
import * as energy from '../energy/generator';
import * as kirchhoff from '../kirchhoff/generator';
import * as line from '../line/generator';
import * as parallel from '../parallel/generator';
import * as realSource from '../real-source/generator';

/** A family's scenario by its id. */
const scenario = <S extends { id: string }>(scenarios: S[], id: string): S => scenarios.find((s) => s.id === id)!;

/**
 * Wohnmobil (design/exercise-types.md § E): a) the leisure battery modelled from two measurements
 * with the roof fan (B6); b) the fridge on its cable, fed by the battery of a) (B3); c) every device on board: the
 * total current and the fuse (B5); d) how long the battery lasts the night (B2); e) the solar panel
 * charging the battery of a) while the fridge of b) runs on its cable (B10).
 */
export const MOTORHOME: ExamGenerator = {
  id: 'motorhome',
  title: { en: 'Motorhome', de: 'Wohnmobil' },
  families: ['B6', 'B3', 'B5', 'B2', 'B10'],
  make(random: Random) {
    // a) The battery: its open-circuit voltage and inner resistance are what the rest goes on with.
    const battery = scenario(realSource.REAL_SOURCE.scenarios, 'motorhome');
    const values = realSource.drawValues(random, battery, 'terminal');
    const a = examPart(
      'a',
      {
        en: 'Model the leisure battery from the two readings: its inner resistance, and the roof fan’s resistance.',
        de: 'Bestimmen Sie aus den beiden Messungen das Ersatzschaltbild der Bordbatterie: ihren Innenwiderstand und den Widerstand des Dachlüfters.',
      },
      realSource.REAL_SOURCE.sheet(realSource.realSourceSheet(random, 'terminal', battery, values)),
      ['given', 'asked', 'drop', 'inner', 'load-resistance'],
      { asked: ['Ri', 'RL'] },
    );

    // b) The roof fan is off; the fridge at the back runs on a long cable from the battery of a).
    const cable = scenario(line.LINE.scenarios, 'motorhome');
    const fridge = line.drawLine(random, cable, 'cable', { u: values.uq, ri: values.ri });
    const b = examPart(
      'b',
      {
        en: 'The roof fan is off. The fridge at the back hangs on a long cable from the battery. How much voltage drops across the cable, and how much is left for the fridge?',
        de: 'Der Dachlüfter ist aus. Der Kühlschrank hinten hängt an einem langen Kabel von der Batterie. Wie groß ist der Spannungsabfall über dem Kabel, und wie viel Spannung bleibt für den Kühlschrank?',
      },
      line.LINE.sheet(line.lineSheet(random, 'cable', cable, fridge, 'a')),
      ['given', 'asked', 'model', 'core', 'current', 'drop', 'load-voltage'],
      {
        carries: [{ from: 0, station: 'inner', element: line.INNER, field: 'r' }],
        // The drawing goes on from a): the battery stays, the roof fan goes, the cable and the fridge come.
        startsFrom: 0,
        asked: [line.DROP.id, 'UL'],
      },
    );

    // c) Every device on board, and the fuse.
    const devices = scenario(parallel.PARALLEL.scenarios, 'motorhome');
    const c = examPart(
      'c',
      { en: 'Every device on board is on: the total current, and does the fuse hold?', de: 'Alle Geräte an Bord laufen: Wie groß ist der Gesamtstrom, und hält die Sicherung?' },
      parallel.PARALLEL.sheet(parallel.parallelSheet(random, 'powers', devices, parallel.drawDevices(random, devices, 'powers'))),
      ['given', 'asked', 'branch-current', 'total-current', 'fuse'],
      { asked: ['I'] },
    );

    // d) The night on the battery.
    const night = scenario(energy.ENERGY.scenarios, 'motorhome');
    const d = examPart(
      'd',
      { en: 'How long does the full battery last the night?', de: 'Wie lange reicht die volle Batterie über Nacht?' },
      energy.ENERGY.sheet(energy.energySheet('power', night, energy.drawEnergy(random, night, 'power'))),
      ['given', 'asked', 'current', 'energy', 'lasts'],
      { asked: ['t'] },
    );

    // e) The solar panel charges the battery of a) while the fridge of b) runs on its cable.
    const solar = scenario(kirchhoff.KIRCHHOFF.scenarios, 'motorhome');
    const drawn = kirchhoff.drawValues(random, solar, 'sources', { u2: values.uq, r2: values.ri, r3: fridge.r, r3Exact: line.loadOf(fridge), cable: line.coreOf(fridge) });
    const e = examPart(
      'e',
      {
        en: 'By day the solar panel charges the battery while the fridge runs: work out the currents with Kirchhoff’s rules.',
        de: 'Tagsüber lädt das Solarmodul die Batterie, während der Kühlschrank läuft: Berechnen Sie die Ströme mit den Kirchhoffschen Regeln.',
      },
      kirchhoff.KIRCHHOFF.sheet(kirchhoff.kirchhoffSheet(random, 'sources', solar, drawn, { source: 'a', load: 'b' })),
      ['given', 'asked', 'junctions', 'loops', 'arrows', 'load-current', 'source-current', 'charging'],
      {
        carries: [
          { from: 0, station: 'inner', element: 'R2', field: 'r' },
          ...line.CORES.map((element) => ({ from: 1, station: 'core', element, field: 'r' as const })),
        ],
        // The drawing goes on from b): the battery and the fridge on its cable stay, the solar panel comes.
        startsFrom: 1,
      },
    );

    return {
      id: 'motorhome',
      title: { en: 'Motorhome', de: 'Wohnmobil' },
      scenario: {
        en: 'A family travels in a motorhome. While it stands, the leisure battery supplies everything on board; by day a solar panel on the roof charges it.',
        de: 'Eine Familie ist mit dem Wohnmobil unterwegs. Solange es steht, versorgt die Bordbatterie alles an Bord; tagsüber lädt ein Solarmodul auf dem Dach sie nach.',
      },
      parts: [a, b, c, d, e],
    };
  },
};
