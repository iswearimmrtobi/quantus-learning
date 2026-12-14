import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D28 Minimale KNF im KV-Diagramm: a function given by the rows where it is 1 and the situation it
 * comes from, or (with `random`) drawn at random with that many inputs.
 */

export interface Scenario {
  id: string;
  inputs: string[];
  output: string;
  ones?: number[];
  text?: Both;
}

export default scenarios<Scenario>([
  {
    id: 'greenhouse',
    inputs: ['c', 'b', 'a'],
    output: 'h',
    ones: [0, 1, 2],
    text: {
      en: 'A greenhouse heater: $c$: it is warm enough, $b$: a roof vent is open, $a$: it is night. The heater runs, $h = 1$, when it is not warm enough, but not at night with a vent open.',
      de: 'Eine Gewächshausheizung: $c$: Es ist warm genug, $b$: Eine Dachklappe ist offen, $a$: Es ist Nacht. Die Heizung läuft, $h = 1$, wenn es nicht warm genug ist, aber nicht nachts bei offener Klappe.',
    },
  },
  {
    id: 'greenhouse-mist',
    inputs: ['d', 'c', 'b', 'a'],
    output: 'm',
    ones: [0, 1, 2, 4, 5],
    text: {
      en: 'A greenhouse mister: $d$: the air is humid, $c$: the plants are freshly watered, $b$: it rains, $a$: the vents are open. It sprays, $m = 1$, unless the air is humid, unless the plants are freshly watered and it rains, and unless it rains with the vents open.',
      de: 'Eine Gewächshausbenebelung: $d$: Die Luft ist feucht, $c$: Die Pflanzen sind frisch gegossen, $b$: Es regnet, $a$: Die Klappen sind offen. Sie sprüht, $m = 1$, außer die Luft ist feucht, außer die Pflanzen sind frisch gegossen und es regnet, und außer es regnet bei offenen Klappen.',
    },
  },
  { id: 'random-three', inputs: ['c', 'b', 'a'], output: 'f' },
  { id: 'random-four', inputs: ['d', 'c', 'b', 'a'], output: 'f' },
]);
