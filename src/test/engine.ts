/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import init from '../engine/pkg/quantus_learning_engine.js';

const WASM = join(dirname(fileURLToPath(import.meta.url)), '../engine/pkg/quantus_learning_engine_bg.wasm');

/**
 * Loads the engine (`npm run engine`) from disk, as the browser would fetch it; after that
 * `@quantus/api` calls it through `tauri-core.ts` like in the app.
 */
export const loadEngineForTests = () => init({ module_or_path: readFileSync(WASM) });
