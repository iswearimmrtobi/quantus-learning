// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readPack, type PackFiles } from './build';
import { edit, examplePack } from './example-pack';
import { expandKey, placeholdersOf } from './locales';

const build = (files: PackFiles) => readPack(files, 'electrical');
const de = (change: (text: string) => string) => edit(examplePack(), 'locales/de.yaml', change);
const en = (change: (text: string) => string) => edit(examplePack(), 'locales/en.yaml', change);

describe('the locales', () => {
  it('have every text of the example, in both languages, and none used by nothing', () => {
    const { errors, warnings } = build(examplePack());
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('must have every key a lesson names in the fallback language, else the pack is not built', () => {
    const { errors } = build(de((t) => t.replace('    law: Welches Gesetz verbindet Spannung, Strom und Widerstand?\n', '')));
    expect(errors).toEqual([{ file: 'lessons/ohm.yaml', line: 60, message: 'the text ohm.hint.law is missing in de, the fallback' }]);
  });

  it('refuse a key naming a group of texts, not one text', () => {
    const { errors } = build(edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('task: task.calculate.{asks}', 'task: task.calculate')));
    expect(errors).toEqual([{ file: 'lessons/ohm.yaml', line: 52, message: expect.stringMatching(/^the key ohm\.task\.calculate names a group of texts, not one: /) }]);
  });

  it('list the texts missing in another language, which shows the fallback', () => {
    const { errors, warnings } = build(en((t) => t.replace("    law: Which law links voltage, current and resistance?\n", '').replace('  title: Ohm\'s law\n', '')));
    expect(errors).toEqual([]);
    expect(warnings).toEqual([{ file: 'locales/en.yaml', message: '2 texts missing, shown in de: ohm.hint.law, ohm.title' }]);
  });

  it('write {name} in a key out by every word it can hold', () => {
    const words = new Map([['asks', new Set(['r', 'i'])], ['variant', new Set(['ui'])]]);
    expect(expandKey('task.calculate.{asks}', words)).toEqual(['task.calculate.r', 'task.calculate.i']);
    expect(expandKey('star-{item}.title', words)).toBeNull();
    expect(expandKey('task.{device}', words)).toBeInstanceOf(Error);
    const missing = build(de((t) => t.replace('      u: Berechnen Sie die Spannung {device.at}.\n', '')));
    expect(missing.errors).toEqual([{ file: 'lessons/ohm.yaml', line: 52, message: 'the text ohm.task.calculate.u is missing in de, the fallback' }]);
    const word = build(edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('task: task.calculate.{asks}', 'task: task.calculate.{device}')));
    expect(word.errors).toEqual([{ file: 'lessons/ohm.yaml', line: 52, message: expect.stringContaining('{device} in the key task.calculate.{device} is no word value') }]);
  });

  it('need the texts of options, steps, a lesson’s title and summary, the pack’s, its tables’ and the book’s', () => {
    const { errors } = build(
      de((t) =>
        t
          .replace('  summary: Spannung, Strom und Widerstand einer Last, mit U = R·I.\n', '')
          .replace('    steel: { nom: Stahl, gender: m }\n', '')
          .replace('        same: Sie bleibt gleich.\n', '')
          .replace('    P: Leistung\n', '')
          .replace('  title: Elektrotechnik 1\n', ''),
      ),
    );
    expect(errors.map((e) => `${e.file}: ${e.message}`)).toEqual([
      'pack.yaml: the text pack.title is missing in de, the fallback',
      'tables/materials.yaml: the text table.materials.steel is missing in de, the fallback',
      'lessons/ohm.yaml: the text ohm.summary is missing in de, the fallback',
      'book/symbols.yaml: the text book.symbols.P is missing in de, the fallback',
      'book/basic-circuit.yaml: the text book.basic-circuit.more.option.same is missing in de, the fallback',
    ]);
  });

  it('check placeholders: a value, a field, or a text of every scenario, in the grammar form asked', () => {
    expect(placeholdersOf('{setting} {device.nom|capital} an {u}, $\\val{u}$ {{x}}')).toEqual([{ name: 'setting' }, { name: 'device', form: 'nom' }, { name: 'u' }]);
    const nothing = build(de((t) => t.replace('und nimmt einen Strom von {i} auf.', 'und nimmt einen Strom von {strom} auf.')));
    expect(nothing.errors).toEqual([{ file: 'locales/de.yaml', message: '{strom} in ohm.text.ui names no value, field or text of ohm' }]);
    const form = build(de((t) => t.replace('Berechnen Sie den Strom durch {device.acc}.', 'Berechnen Sie den Strom im {device.dat}.')));
    expect(form.errors.map((e) => e.message)).toContain('ohm.task.calculate.i uses {device.dat}, but ohm.scenario.cutter.device.dat is missing in de, the fallback');
    // English names are plain strings: every form.
    expect(build(en((t) => t.replace('Calculate the current through {device}.', 'Calculate the current through {device.acc}.'))).errors).toEqual([]);
    const setting = build(en((t) => t.replace('      setting: A toaster browns two slices of bread with its heating element.\n', '')));
    expect(setting.warnings).toEqual([{ file: 'locales/en.yaml', message: '1 text missing, shown in de: ohm.scenario.toaster.setting' }]);
  });

  it('warn of texts used by nothing', () => {
    const { warnings } = build(en((t) => t.replace('ohm:\n  title:', 'ohm:\n  colour: red\n  title:')));
    expect(warnings).toEqual([{ file: 'locales/en.yaml', message: '1 text used by nothing: ohm.colour' }]);
  });

  it('check a lesson with languages of its own only in those, its fallback the first', () => {
    const files = edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('family: B1\n', 'family: B1\nlanguages: [en]\n'));
    const { errors } = build({ ...files, 'locales/de.yaml': String(files['locales/de.yaml']).replace('\nohm:\n  title: Ohmsches Gesetz\n', '\nohm:\n') });
    expect(errors).toEqual([]);
    const { errors: english } = build(edit(files, 'locales/en.yaml', (t) => t.replace("  title: Ohm's law\n", '')));
    expect(english).toEqual([{ file: 'lessons/ohm.yaml', line: 4, message: 'the text ohm.title is missing in en, the fallback language' }]);
  });
});
