import type { Inputs } from './registry';
import { AssignInput, ChoiceInput, ComponentInput, EquationInput, LinesInput, OrderInput, OwnInput, SketchInput, ValueInput } from './core/inputs';
import { BalanceInput, BuildInput, DrawInput, FaultInput, ModelInput, ReduceInput, SignsInput, TableInput, TendencyInput } from './circuit/inputs';
import { BitRowInput, ExpressionInput, GatesInput, KvBlocksInput, KvFillInput, NumberInput, QmcTableInput, TermsInput, TruthTableInput } from './logic/inputs';

/**
 * The input of every station kind, apart from the kinds themselves so their logic loads without
 * the UI. On the figure, the marks are the answer: those kinds have no input of their own.
 */
export const INPUTS: Inputs = {
  value: ValueInput,
  own: OwnInput,
  choice: ChoiceInput,
  order: OrderInput,
  component: ComponentInput,
  sketch: SketchInput,
  assign: AssignInput,
  given: LinesInput,
  asked: LinesInput,
  equation: EquationInput,
  model: ModelInput,
  draw: DrawInput,
  tendency: TendencyInput,
  arrows: null,
  junctions: null,
  loops: null,
  signs: SignsInput,
  table: TableInput,
  balance: BalanceInput,
  reduce: ReduceInput,
  fault: FaultInput,
  build: BuildInput,
  truthTable: TruthTableInput,
  number: NumberInput,
  kvFill: KvFillInput,
  kvBlocks: KvBlocksInput,
  expression: ExpressionInput,
  terms: TermsInput,
  qmcTable: QmcTableInput,
  gates: GatesInput,
  bitRow: BitRowInput,
};
