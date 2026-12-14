import { fromGenerated, newPart, type LogicPart } from '@quantus/logic/circuit';
import { GRID } from '@quantus/schematic/geometry';
import { logicTask } from '../../engine/logic';

/**
 * The circuit of `latex` over `inputs`, drawn by the logic mode gate by gate as it is written,
 * as parts of the logic editor; its lamp named `output`. With `gates`, in NAND or NOR gates only.
 */
export async function circuitOf(inputs: string[], latex: string, output = 'f', gates?: 'nand' | 'nor'): Promise<LogicPart[]> {
  const scene = { inputs, outputs: [{ name: output, source: { kind: 'expression' as const, latex } }] };
  // Only NANDs (NORs): the expression rewritten in them, so a bar over a product is a NAND.
  const result = await logicTask(scene, gates ? { kind: 'draw', form: gates, output, fromExpression: true } : { kind: 'drawExpression', output });
  if (!result.circuit) throw new Error('no circuit');
  return fromGenerated(result.circuit);
}

/** An empty drawing to build in: a switch for each input on the left, the lamp on the right. */
export function startParts(inputs: string[], output: string): LogicPart[] {
  const parts: LogicPart[] = [];
  inputs.forEach((name, k) => parts.push({ ...newPart(parts, 'input', { x: 0, y: k * 4 * GRID }), name }));
  parts.push({ ...newPart(parts, 'output', { x: 24 * GRID, y: Math.floor((inputs.length - 1) * 2) * GRID }), name: output });
  return parts;
}
