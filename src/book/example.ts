import { buildPack } from '../format/build';
import { examplePack } from '../format/example-pack';
import { DRAWING } from '../interpreter/draw';
import { checkPack, subjectOf } from '../interpreter/pack';

/** For the tests: the spec's electrical example as the app gets it, built, checked, made a subject with its book, its lessons drawn. */
export function exampleSubject() {
  const built = buildPack(examplePack(), 'electrical');
  if (!built.pack) throw new Error(built.errors.map((e) => e.message).join('; '));
  return subjectOf(checkPack(JSON.parse(JSON.stringify(built.pack))), DRAWING);
}
