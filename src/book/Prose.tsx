import { useMemo } from 'react';
import { inlineHtml, proseHtml, type ProseEnv } from './markdown';

/** Prose, written from its Markdown (./markdown.ts); `inline` for a line without a paragraph around it. */
export function Prose({ markdown, env, inline = false }: { markdown: string; env: ProseEnv; inline?: boolean }) {
  const html = useMemo(() => (inline ? inlineHtml(markdown, env) : proseHtml(markdown, env)), [markdown, env, inline]);
  return inline ? <span dangerouslySetInnerHTML={{ __html: html }} /> : <div className="learn-prose" dangerouslySetInnerHTML={{ __html: html }} />;
}
