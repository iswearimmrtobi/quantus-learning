import { invoke } from '../engine/tauri-core';
import { valueTex } from '../interpreter/format';
import { plain, textAt } from '../interpreter/locales';
import { number } from '../interpreter/values';
import type { LinkedTopic } from './linked';
import { blockKind } from './model';

/** A quick check of a topic a sheet links, answered: for the answer key. */
export interface QuickAnswer {
  /** The topic's title and the question, in the language asked for. */
  topic: string;
  question: string;
  /** The value expected, LaTeX; or the right options' texts. */
  value?: string;
  options?: string[];
}

/** The text of `key` under the topic's chapter in `language`, else the fallback's. */
const text = (topic: LinkedTopic, key: string, language: string) => plain(textAt(topic.book.locales, `book.${topic.topic.chapter}.${key}`, language)) ?? key;

/**
 * The answers of the quick checks of `topics` (spec/book.md § quick), in `language`: a value
 * worked out by the engine with its unit, or the right options.
 */
export async function quickAnswers(topics: LinkedTopic[], language: string): Promise<QuickAnswer[]> {
  const answers: QuickAnswer[] = [];
  const seen = new Set<string>();
  for (const linked of topics) {
    const key = `${linked.book.pack}:${linked.topic.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const title = linked.title[language as 'en'] ?? Object.values(linked.title)[0] ?? linked.topic.id;
    for (const [id, block] of Object.entries(linked.topic.blocks)) {
      if (blockKind(block) !== 'quick') continue;
      const question = text(linked, block.question as string, language);
      if (block.quick === 'choice') {
        const right = ((block.options ?? []) as { id: string; right: boolean }[]).filter((o) => o.right);
        answers.push({ topic: title, question, options: right.map((o) => text(linked, `${id}.option.${o.id}`, language)) });
      } else {
        const answer = await invoke<{ value?: { kind: string; number?: string } }>('expression', { request: { expression: String(block.expect), values: {} } });
        const value = answer.value?.kind === 'number' ? Number(answer.value.number) : NaN;
        answers.push({ topic: title, question, ...(Number.isFinite(value) ? { value: valueTex(number(value, typeof block.unit === 'string' ? { unit: block.unit } : {}), language) } : {}) });
      }
    }
  }
  return answers;
}
