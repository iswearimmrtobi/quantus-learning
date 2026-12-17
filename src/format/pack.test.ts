// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildPack, FORMAT } from './build';
import { edit, examplePack } from './example-pack';
import { isValid } from './schema';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

/** The example with an image block showing `file` in the topic power. */
const withImage = (file: string) =>
  edit(examplePack(), 'book/basic-circuit.yaml', (t) => t + `      photo: { image: { file: ${file}, alt: photo, source: Own work, licence: CC-BY-4.0 } }\n`);
const placed = (files: ReturnType<typeof examplePack>) => {
  for (const language of ['de', 'en']) {
    files[`book/${language}/basic-circuit.md`] = String(files[`book/${language}/basic-circuit.md`]) + '\n{{photo}}\n';
    files[`locales/${language}.yaml`] = String(files[`locales/${language}.yaml`]).replace('  basic-circuit:\n', '  basic-circuit:\n    photo: Foto\n');
  }
  return files;
};

describe('pack.json', () => {
  it('holds every file of the pack as data, its format and what it uses', () => {
    const { pack, errors } = buildPack(examplePack(), 'electrical');
    expect(errors).toEqual([]);
    expect(pack!.format).toBe(FORMAT);
    expect(pack!.uses).toEqual({
      kinds: ['arrows', 'asked', 'given', 'junctions', 'loops', 'milliamperes', 'own', 'signs', 'tendency', 'value'],
      blocks: ['circuit', 'derivation', 'formula', 'plot', 'quick', 'side-by-side', 'symbols', 'pitfall'].sort(),
    });
    expect(Object.keys(pack!.lessons)).toEqual(['ohm']);
    expect(pack!.book!.chapters).toEqual(['basics', 'basic-circuit']);
    expect(Object.keys(pack!.book!.chapter['basic-circuit'].markdown)).toEqual(['de', 'en']);
    // The app checks each part against the same schemas again.
    expect(isValid('pack', pack!.pack)).toBe(true);
    expect(isValid('lesson', pack!.lessons.ohm)).toBe(true);
    expect(isValid('locale', pack!.locales.de)).toBe(true);
    // Plain data: it survives JSON as it is.
    expect(JSON.parse(JSON.stringify(pack))).toEqual(pack);
  });

  it('is not built where there is an error', () => {
    const { pack, errors } = buildPack(edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('cards: [quantities, ohm, units]', 'cards: [nothing]')), 'electrical');
    expect(errors).toHaveLength(1);
    expect(pack).toBeUndefined();
  });

  it('holds the book’s images, SVG or PNG, as data URLs', () => {
    const svg = placed({ ...withImage('images/lamp.svg'), 'book/images/lamp.svg': '<svg xmlns="http://www.w3.org/2000/svg"></svg>' });
    expect(buildPack(svg, 'electrical').pack!.book!.images['images/lamp.svg']).toMatch(/^data:image\/svg\+xml;base64,/);
    const png = placed({ ...withImage('images/lamp.png'), 'book/images/lamp.png': PNG });
    expect(buildPack(png, 'electrical').pack!.book!.images['images/lamp.png']).toMatch(/^data:image\/png;base64,iVBORw0KGgo/);
  });

  it('refuses an image that is missing or not what it says, and lists one no block shows', () => {
    expect(buildPack(placed(withImage('images/lamp.svg')), 'electrical').errors).toEqual([{ file: 'book/basic-circuit.yaml', line: 43, message: 'the image book/images/lamp.svg is missing' }]);
    const fake = placed({ ...withImage('images/lamp.png'), 'book/images/lamp.png': '<svg></svg>' });
    expect(buildPack(fake, 'electrical').errors).toEqual([{ file: 'book/images/lamp.png', message: 'not a PNG image' }]);
    const unused = { ...examplePack(), 'book/images/old.png': PNG };
    expect(buildPack(unused, 'electrical').warnings).toEqual([{ file: 'book/images/old.png', message: 'no image block shows it' }]);
  });

  it('takes out of an SVG what could run or reach out, and says what', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><a href="https://evil.example"><use href="#lamp"/></a><style>@import url(https://x.example/a.css); rect { fill: url(#g) }</style></svg>';
    const built = buildPack(placed({ ...withImage('images/lamp.svg'), 'book/images/lamp.svg': svg }), 'electrical');
    const served = atob(built.pack!.book!.images['images/lamp.svg'].split(',')[1]);
    expect(served).toBe('<svg xmlns="http://www.w3.org/2000/svg"><a><use href="#lamp"/></a><style> rect { fill: url(#g) }</style></svg>');
    expect(built.warnings).toEqual([{ file: 'book/images/lamp.svg', message: 'removed from the image, as the app shows none of it: scripts, event handlers, links outside the image, style imports' }]);
  });
});
