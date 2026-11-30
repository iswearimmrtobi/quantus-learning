import { Katex } from '@quantus/components/Katex';

/** Text with `$…$` LaTeX in it. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$[^$]+\$)/).map((piece, index) =>
        piece.startsWith('$') && piece.endsWith('$') && piece.length > 1 ? <Katex key={index} latex={piece.slice(1, -1)} /> : piece,
      )}
    </>
  );
}
