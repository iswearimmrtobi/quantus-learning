import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  /** Its id; the generator draws the divider (DRAWS) and its change (TENDENCIES) by it. */
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The divider's frame label. */
  label: Both;
  /** Where the output must lie for the scenario to make sense: at least, at most. */
  output?: [number, number];
}

export default scenarios<Scenario>([
  {
    id: 'volume',
    setting: {
      en: 'A volume knob is a potentiometer: its wiper splits the track into an upper part $R_1$ and a lower part $R_2$; the output is taken across $R_2$.',
      de: 'Ein Lautstärkeregler ist ein Potentiometer: Sein Schleifer teilt die Bahn in einen oberen Teil $R_1$ und einen unteren Teil $R_2$; abgegriffen wird an $R_2$.',
    },
    label: { en: 'Potentiometer', de: 'Potentiometer' },
  },
  {
    id: 'ntc',
    setting: {
      en: 'A thermometer measures the temperature with an NTC thermistor $R_2$ under a fixed resistor $R_1$; an NTC conducts better the warmer it gets.',
      de: 'Ein Thermometer misst die Temperatur mit einem Heißleiter (NTC) $R_2$ unter einem festen Widerstand $R_1$; ein NTC leitet umso besser, je wärmer er wird.',
    },
    label: { en: 'Sensor', de: 'Sensor' },
  },
  {
    id: 'ldr',
    setting: {
      en: 'A night light switches on in the dark. It senses the light with a photoresistor (LDR) $R_1$ above a fixed resistor $R_2$; an LDR conducts better the brighter it is.',
      de: 'Ein Nachtlicht schaltet sich im Dunkeln ein. Es misst das Licht mit einem Fotowiderstand (LDR) $R_1$ über einem festen Widerstand $R_2$; ein LDR leitet umso besser, je heller es ist.',
    },
    label: { en: 'Sensor', de: 'Sensor' },
  },
  {
    id: 'loaded',
    setting: {
      en: 'A divider of $R_1$ and $R_2$ makes a lower voltage from a $12\\,\\mathrm{V}$ supply. A small device $R_L$ is connected across $R_2$, and part of the current flows through it.',
      de: 'Ein Teiler aus $R_1$ und $R_2$ macht aus einer Versorgung mit $12\\,\\mathrm{V}$ eine kleinere Spannung. Ein kleines Gerät $R_L$ ist an $R_2$ angeschlossen; ein Teil des Stroms fließt durch das Gerät.',
    },
    label: { en: 'Divider', de: 'Spannungsteiler' },
  },
  {
    id: 'level',
    setting: {
      en: 'A $5\\,\\mathrm{V}$ sensor talks to a $3.3\\,\\mathrm{V}$ microcontroller. A divider of $R_1$ and $R_2$ shifts its signal down to a level the input can take.',
      de: 'Ein Sensor mit $5\\,\\mathrm{V}$ spricht mit einem Mikrocontroller für $3{,}3\\,\\mathrm{V}$. Ein Teiler aus $R_1$ und $R_2$ setzt sein Signal auf einen Pegel herab, den der Eingang verträgt.',
    },
    label: { en: 'Level shifter', de: 'Pegelwandler' },
    // High enough to read as a 1, no higher than the input takes.
    output: [2.5, 3.3], // V
  },
]);
