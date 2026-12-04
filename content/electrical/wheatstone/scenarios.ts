import { scenarios, type Range, type Name } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  /** Its id; the generator draws the bridge's resistors (DRAWS) by it. */
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The sensor, as the text names it; its frame is labelled with the name. */
  sensor: Name;
  /** What changes the sensor, and the word for "rises" in a tendency question. */
  cause: Both;
  /** The bridge's supply voltage. */
  voltage: Range;
}

export default scenarios<Scenario>([
  {
    id: 'strain-gauge',
    setting: {
      en: 'A strain gauge is glued to a crane hook. It sits in a bridge with two fixed resistors of its own size and an adjustable $R_2$; a load stretches it, and its resistance rises a little.',
      de: 'Auf einen Kranhaken ist ein Dehnungsmessstreifen geklebt. Er sitzt mit zwei festen Widerständen seiner Größe und einem einstellbaren $R_2$ in einer Brücke; eine Last dehnt ihn, sein Widerstand steigt ein wenig.',
    },
    sensor: { en: 'the strain gauge', de: { nominative: 'der Dehnungsmessstreifen', accusative: 'den Dehnungsmessstreifen', at: 'am Dehnungsmessstreifen' } },
    cause: { en: 'the load grows', de: 'die Last wächst' },
    voltage: { from: 5, to: 10, step: 1 }, // V
  },
  {
    id: 'pt100',
    setting: {
      en: 'A Pt100 platinum sensor measures the water temperature of a heating system. It sits in a bridge with two fixed resistors of $100\\,\\Omega$ and an adjustable $R_2$; its resistance rises by $0.385\\,\\Omega$ per kelvin.',
      de: 'Ein Platinsensor Pt100 misst die Wassertemperatur einer Heizung. Er sitzt mit zwei festen Widerständen von $100\\,\\Omega$ und einem einstellbaren $R_2$ in einer Brücke; sein Widerstand steigt um $0{,}385\\,\\Omega$ je Kelvin.',
    },
    sensor: { en: 'the Pt100', de: { nominative: 'der Pt100', accusative: 'den Pt100', at: 'am Pt100' } },
    cause: { en: 'the water gets warmer', de: 'das Wasser wärmer wird' },
    voltage: { from: 2, to: 5, step: 1 }, // V
  },
  {
    id: 'ldr',
    setting: {
      en: 'A street lamp switches on at dusk: a light-dependent resistor (LDR) sits in a bridge, whose voltage a comparator watches. In the dark the LDR’s resistance rises; the adjustable $R_2$ sets the light level at which it switches.',
      de: 'Eine Straßenlaterne schaltet in der Dämmerung ein: Ein Fotowiderstand (LDR) sitzt in einer Brücke, deren Spannung ein Komparator überwacht. Im Dunkeln steigt der Widerstand des LDR; mit dem einstellbaren $R_2$ wird die Helligkeit eingestellt, bei der sie schaltet.',
    },
    sensor: { en: 'the LDR', de: { nominative: 'der LDR', accusative: 'den LDR', at: 'am LDR' } },
    cause: { en: 'it gets darker', de: 'es dunkler wird' },
    voltage: { from: 5, to: 12, step: 1 }, // V
  },
  {
    id: 'test',
    setting: {
      en: 'In the lab a resistor is checked in a Wheatstone bridge: two fixed resistors on the left, an adjustable decade resistor and the resistor under test on the right.',
      de: 'Im Labor wird ein Widerstand in einer Wheatstone-Brücke geprüft: links zwei feste Widerstände, rechts ein einstellbarer Dekadenwiderstand und der Prüfling.',
    },
    sensor: { en: 'the resistor under test', de: { nominative: 'der Prüfling', accusative: 'den Prüfling', at: 'am Prüfling' } },
    cause: { en: 'it warms up', de: 'er sich erwärmt' },
    voltage: { from: 5, to: 12, step: 1 }, // V
  },
]);
