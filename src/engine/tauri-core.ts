/**
 * Stands in for `@tauri-apps/api/core` under the Quantus frontend: `invoke` runs the command in
 * the engine compiled to WebAssembly (engine/src/lib.rs) instead of the desktop app's Rust side.
 */
import init, { invoke as engineInvoke } from './pkg/quantus_learning_engine.js';

let ready: Promise<unknown> | null = null;

/** Loads the engine once; the first call waits for it. A load that failed is tried afresh by the next call. */
export const loadEngine = () =>
  (ready ??= init().catch((error: unknown) => {
    ready = null;
    throw error;
  }));

export async function invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  await loadEngine();
  let answer: string;
  try {
    answer = engineInvoke(command, JSON.stringify(args));
  } catch (failure) {
    // A failure is the JSON of an `ApiError`, which `api.ts` reads like Tauri's rejection.
    throw typeof failure === 'string' ? parse(failure) : failure;
  }
  return JSON.parse(answer) as T;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}
