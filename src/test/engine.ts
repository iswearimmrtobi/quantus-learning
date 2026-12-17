/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import init, { initSync } from '../engine/pkg/quantus_learning_engine.js';

const WASM = join(dirname(fileURLToPath(import.meta.url)), '../engine/pkg/quantus_learning_engine_bg.wasm');

/**
 * Loads the engine (`npm run engine`) from disk, as the browser would fetch it; after that
 * `@quantus/api` calls it through `tauri-core.ts` like in the app.
 */
export const loadEngineForTests = () => init({ module_or_path: readFileSync(WASM) });

/**
 * Loads the engine at once, for tests that draw lessons of the format 2 while they are collected:
 * the interpreter works out their values with it.
 */
export const loadEngineNow = () => initSync({ module: readFileSync(WASM) });
