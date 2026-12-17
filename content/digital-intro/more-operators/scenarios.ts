import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D3 XOR, XNOR, NAND, NOR und Implikation: a device whose output is one of these five, said in
 * words. Each scenario names its inputs b, a, the output and the operator its rule is.
 */

export type Operator = 'xor' | 'xnor' | 'nand' | 'nor' | 'implies';

export interface Scenario {
  id: string;
  /** The device, its inputs $b$ and $a$, its output and the rule, in words. */
  text: Both;
  output: string;
  operator: Operator;
}

export default scenarios<Scenario>([
  {
    id: 'staircase',
    text: {
      en: 'A staircase light has a switch downstairs and one upstairs; either of them changes the light. $b$: the switch downstairs is up. $a$: the switch upstairs is up. $l$: the light is on. When both are down, the light is off.',
      de: 'Ein Treppenhauslicht hat unten einen Schalter und oben einen; jeder davon ändert das Licht. $b$: Der Schalter unten ist oben. $a$: Der Schalter oben ist oben. $l$: Das Licht ist an. Sind beide unten, ist das Licht aus.',
    },
    output: 'l',
    operator: 'xor',
  },
  {
    id: 'staircase-wired',
    text: {
      en: 'Another staircase light is wired the other way round: when both switches are down, the light is on, and either switch still changes it. $b$: the switch downstairs is up. $a$: the switch upstairs is up. $l$: the light is on.',
      de: 'Ein anderes Treppenhauslicht ist andersherum verdrahtet: Sind beide Schalter unten, ist das Licht an, und jeder Schalter ändert es trotzdem. $b$: Der Schalter unten ist oben. $a$: Der Schalter oben ist oben. $l$: Das Licht ist an.',
    },
    output: 'l',
    operator: 'xnor',
  },
  {
    id: 'coffee-tank',
    text: {
      en: 'A coffee machine must never pump with an empty water tank. $b$: the pump runs. $a$: the tank has water. $s$: the machine is safe, that is: if the pump runs, then the tank has water.',
      de: 'Eine Kaffeemaschine darf nie mit leerem Wassertank pumpen. $b$: Die Pumpe läuft. $a$: Der Tank hat Wasser. $s$: Die Maschine ist sicher, das heißt: Wenn die Pumpe läuft, dann hat der Tank Wasser.',
    },
    output: 's',
    operator: 'implies',
  },
  {
    id: 'coffee-ready',
    text: {
      en: 'The coffee machine shows “ready” unless it must be descaled and its drip tray is full at the same time. $b$: descaling is due. $a$: the drip tray is full. $r$: “ready” is shown.',
      de: 'Die Kaffeemaschine zeigt „bereit“, außer sie muss entkalkt werden und ihre Tropfschale ist zugleich voll. $b$: Entkalken ist fällig. $a$: Die Tropfschale ist voll. $r$: „Bereit“ wird angezeigt.',
    },
    output: 'r',
    operator: 'nand',
  },
  {
    id: 'coffee-fine',
    text: {
      en: 'A green lamp on the coffee machine lights when neither the water tank is empty nor the bean container. $b$: the water tank is empty. $a$: the bean container is empty. $g$: the green lamp lights.',
      de: 'Eine grüne Lampe an der Kaffeemaschine leuchtet, wenn weder der Wassertank leer ist noch der Bohnenbehälter. $b$: Der Wassertank ist leer. $a$: Der Bohnenbehälter ist leer. $g$: Die grüne Lampe leuchtet.',
    },
    output: 'g',
    operator: 'nor',
  },
]);
