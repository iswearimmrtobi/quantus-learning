import type { Data } from '../format/lesson';
import { useLearnT } from '../texts';
import { blockText, type BookScope } from './scope';

/**
 * An image of the book (spec/book.md § Blocks): an SVG or PNG of the pack, shown through `<img>`
 * from the data the build made safe, its alt text read out, its source and licence under it.
 */
export function BookImage({ spec, scope }: { spec: { file: string; alt: string; source: string; licence: string }; scope: BookScope }) {
  const t = useLearnT();
  const url = scope.book.images[spec.file];
  const source = /^https:\/\/\S+$/.test(spec.source.trim()) ? (
    <a href={spec.source.trim()} target="_blank" rel="noopener noreferrer">
      {spec.source.trim()}
    </a>
  ) : (
    spec.source
  );
  return (
    <figure className="learn-book-image">
      {url ? <img src={url} alt={blockText(scope, spec.alt)} /> : null}
      <figcaption className="learn-muted">
        {t('book.image.source')} {source} · {t('book.image.licence')} {spec.licence}
      </figcaption>
    </figure>
  );
}

export const IMAGE_BLOCKS = {
  image: (fields: Data, scope: BookScope) => <BookImage spec={fields as unknown as Parameters<typeof BookImage>[0]['spec']} scope={scope} />,
};
