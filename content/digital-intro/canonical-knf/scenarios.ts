import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D24 Kanonische KNF und Maxterme: a machine that runs unless one of its stop conditions holds.
 * Each scenario gives the inputs and the rule in words and as an expression of c, b, a (LaTeX).
 */

export interface Scenario {
  id: string;
  rule: Both;
  expression: string;
}

export default scenarios<Scenario>([
  {
    id: 'conveyor',
    rule: {
      en: 'A conveyor belt: $c$: the belt is overloaded, $b$: the speed sensor reports motion, $a$: the end light barrier is free. The belt runs, $r = 1$, except when it is overloaded and the speed sensor reports no motion.',
      de: 'Ein Förderband: $c$: Das Band ist überlastet, $b$: Der Drehzahlsensor meldet Bewegung, $a$: Die Lichtschranke am Ende ist frei. Das Band läuft, $r = 1$, außer wenn es überlastet ist und der Drehzahlsensor keine Bewegung meldet.',
    },
    expression: '\\lnot c \\lor b',
  },
  {
    id: 'mixer',
    rule: {
      en: 'A dough mixer: $c$: the service key is turned, $b$: the lid is closed, $a$: the bowl is in place. It runs, $r = 1$, with the service key, and otherwise only with the lid closed and the bowl in place. It stops in every other case.',
      de: 'Eine Teigknetmaschine: $c$: Der Serviceschlüssel ist gedreht, $b$: Der Deckel ist zu, $a$: Die Schüssel sitzt. Sie läuft, $r = 1$, mit dem Serviceschlüssel, sonst nur bei geschlossenem Deckel und sitzender Schüssel. In jedem anderen Fall steht sie.',
    },
    expression: 'c \\lor b \\land a',
  },
  {
    id: 'drill',
    rule: {
      en: 'A pillar drill: $c$: the guard is down, $b$: the coolant flows, $a$: the spindle turns. It may run, $r = 1$, except when the spindle turns with the guard up.',
      de: 'Eine Ständerbohrmaschine: $c$: Der Schutz ist unten, $b$: Kühlmittel fließt, $a$: Die Spindel dreht. Sie darf laufen, $r = 1$, außer wenn die Spindel bei hochgeklapptem Schutz dreht.',
    },
    expression: 'c \\lor \\lnot a',
  },
]);
