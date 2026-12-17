/**
 * An SVG image of the book made safe to serve (spec/book.md § Blocks, `image`): what could run or
 * reach out is removed: scripts, event handlers, embedded HTML (`foreignObject`), links and
 * references outside the image, style imports, the document type with its entities. The app shows
 * images only through `<img>`, where none of it would run anyway; this keeps the files clean too.
 */

/** The SVG without what is not safe, and what was removed. */
export function sanitizeSvg(svg: string): { svg: string; removed: string[] } {
  const removed = new Set<string>();
  const strip = (text: string, pattern: RegExp, what: string) =>
    text.replace(pattern, () => {
      removed.add(what);
      return '';
    });
  let out = svg;
  out = strip(out, /<!DOCTYPE[^[>]*(\[[^\]]*\])?\s*>/gi, 'a document type');
  out = strip(out, /<script[\s>][^]*?<\/script\s*>|<script[^>]*\/>/gi, 'scripts');
  out = strip(out, /<foreignObject[\s>][^]*?<\/foreignObject\s*>|<foreignObject[^>]*\/>/gi, 'embedded HTML');
  out = strip(out, /<(iframe|embed|object|audio|video)[\s>][^]*?<\/\1\s*>|<(iframe|embed|object|audio|video)[^>]*\/>/gi, 'embedded content');
  out = strip(out, /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, 'event handlers');
  // Links and references: within the image (`#id`) or an embedded image only.
  out = out.replace(/\s+((?:xlink:)?href)\s*=\s*("([^"]*)"|'([^']*)')/gi, (match, _name: string, _quoted: string, double?: string, single?: string) => {
    const target = (double ?? single ?? '').trim();
    if (target.startsWith('#') || /^data:image\/(png|jpeg|gif|webp);base64,/i.test(target)) return match;
    removed.add('links outside the image');
    return '';
  });
  out = strip(out, /@import[^;]*;?/gi, 'style imports');
  out = out.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (match, _q: string, target: string) => {
    if (target.trim().startsWith('#')) return match;
    removed.add('references outside the image');
    return 'none';
  });
  return { svg: out, removed: [...removed] };
}
