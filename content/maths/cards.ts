import type { InfoCard } from '@sdk/model';

/** The info cards of the maths lessons. */

export const SETUP: InfoCard = {
  id: 'setup',
  title: { en: 'From words to an equation', de: 'Vom Text zur Gleichung' },
  body: [
    {
      en: 'Name what you are looking for: $x$ stands for it. Then write down the same amount twice, once as the text builds it up from $x$ and once as the text gives it, and set the two equal.',
      de: 'Benenne, was du suchst: $x$ steht dafür. Dann schreibe dieselbe Größe zweimal auf, einmal so, wie der Text sie aus $x$ zusammensetzt, und einmal so, wie der Text sie angibt, und setze beide gleich.',
    },
    {
      en: 'A price per minute is paid for every minute: price times $x$. A fixed fee is paid once: it is added on its own.',
      de: 'Ein Preis pro Minute wird für jede Minute bezahlt: Preis mal $x$. Eine feste Gebühr wird einmal bezahlt: Sie kommt allein dazu.',
    },
  ],
  formula: '9 + 0{,}09 \\cdot x = 18{,}45',
};

export const LINEAR: InfoCard = {
  id: 'linear',
  title: { en: 'Solving a linear equation', de: 'Lineare Gleichungen lösen' },
  body: [
    {
      en: 'An equation stays true if you do the same to both sides: add, subtract, multiply, or divide by a number that is not zero.',
      de: 'Eine Gleichung bleibt wahr, wenn du auf beiden Seiten dasselbe tust: addieren, subtrahieren, multiplizieren oder durch eine Zahl teilen, die nicht null ist.',
    },
    {
      en: 'Gather the terms with $x$ on one side and the numbers on the other, then divide by the number in front of $x$.',
      de: 'Bringe die Terme mit $x$ auf eine Seite und die Zahlen auf die andere, dann teile durch die Zahl vor dem $x$.',
    },
  ],
  formula: 'a + b x = c \\quad\\Rightarrow\\quad x = \\frac{c - a}{b}',
};

export const PROBE: InfoCard = {
  id: 'probe',
  title: { en: 'The check', de: 'Die Probe' },
  body: [
    {
      en: 'Put the solution into the equation you set up, on both sides. If both sides give the same number, the solution is right.',
      de: 'Setze die Lösung in die aufgestellte Gleichung ein, auf beiden Seiten. Ergeben beide Seiten dieselbe Zahl, stimmt die Lösung.',
    },
    {
      en: 'Better still, check it against the text: does the solution give what the text says?',
      de: 'Noch besser prüfst du sie am Text: Ergibt die Lösung, was der Text sagt?',
    },
  ],
};

export const REARRANGE: InfoCard = {
  id: 'rearrange',
  title: { en: 'Rearranging a formula', de: 'Formeln umstellen' },
  body: [
    {
      en: 'A formula is an equation: you may do the same to both sides. To get a quantity alone, undo what is done to it, in reverse order.',
      de: 'Eine Formel ist eine Gleichung: Du darfst auf beiden Seiten dasselbe tun. Um eine Größe allein zu bekommen, machst du rückgängig, was mit ihr geschieht, in umgekehrter Reihenfolge.',
    },
    {
      en: 'A quantity multiplied: divide both sides by its factor. A quantity in the denominator: multiply both sides by it first.',
      de: 'Eine Größe wird multipliziert: Teile beide Seiten durch ihren Faktor. Eine Größe steht im Nenner: Multipliziere zuerst beide Seiten mit ihr.',
    },
  ],
  formula: 'a = \\frac{b}{c} \\;\\Leftrightarrow\\; b = a \\cdot c \\;\\Leftrightarrow\\; c = \\frac{b}{a}',
};

/** Every card, in the order the Formelsammlung lists them within a chapter. */
export const CARDS: InfoCard[] = [
  SETUP,
  LINEAR,
  PROBE,
  REARRANGE,
];
