// Builds the Quantus engine (engine/) to WebAssembly and generates its JS glue in src/engine/pkg.
// Needs the wasm32-unknown-unknown target and wasm-bindgen-cli of the version in engine/Cargo.toml.
import { execFileSync } from 'node:child_process';

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });

run('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown'], 'engine');
run('wasm-bindgen', [
  '--target', 'web',
  '--out-dir', 'src/engine/pkg',
  'engine/target/wasm32-unknown-unknown/release/quantus_learning_engine.wasm',
]);
