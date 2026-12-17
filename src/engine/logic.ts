/**
 * The engine's logic scene and Basis-N for a first course, with the tasks the desktop app does not
 * send (`api.ts` of Quantus knows only its own): Tison, the checks of a learner's expression, terms
 * and Quine–McCluskey table, and numbers in any base and representation.
 */
import type { KvBlock, LogicRequest, LogicResponse, LogicScene, LogicTaskResult, Netlist } from '@quantus/api';
import type { ExpressionForm, LogicFunction, NumberFormat } from '@sdk/checks';
import { invoke } from './tauri-core';

/** A term of a form or set: LaTeX, pattern (`1-0`) and its rows. */
export interface TermResult {
  latex: string;
  pattern: string;
  rows: number[];
}

export interface ExprCost {
  gates: number;
  gateInputs: number;
  inverters: number;
  levels: number;
  levelsWithInverters: number;
}

export type TermFault = 'notTerm' | 'notImplicant' | 'notPrime' | 'notEssential' | 'duplicate';

/** What the engine answers to the tasks of the learning app. */
export interface TaskResult extends LogicTaskResult {
  terms: TermResult[];
  formOk: boolean | null;
  formNote: string | null;
  cost: ExprCost | null;
  termChecks: { pattern: string | null; latex: string | null; fault: TermFault | null }[];
  rounds: { missing: string[]; extra: string[]; ticks: string[]; groups: string[] }[];
}

/** A term of a learner's Quine–McCluskey table. */
export interface TableTerm {
  pattern: string;
  group?: number;
  combined: boolean;
}

export type LearnTask =
  | { kind: 'tison'; output: string }
  | { kind: 'drawExpression'; output: string }
  | { kind: 'draw'; form: 'nand' | 'nor'; output: string; fromExpression: boolean }
  | { kind: 'checkExpression'; output: string; latex: string; form: ExpressionForm }
  | { kind: 'checkTerms'; output: string; form: 'dnf' | 'knf'; asked: 'implicants' | 'primes' | 'essentials' | 'cover'; terms: string[] }
  | { kind: 'checkTable'; output: string; rounds: TableTerm[][] }
  | { kind: 'checkBlocks'; output: string; form: 'dnf' | 'knf'; blocks: KvBlock[] }
  | { kind: 'equivalent'; first: { kind: 'output'; name: string } | { kind: 'circuit'; output: string }; second: { kind: 'output'; name: string } | { kind: 'circuit'; output: string } };

/** The output name of a function. */
export const outputName = (f: LogicFunction) => f.name ?? 'f';

/** The scene of one function given as its table, and a circuit if there is one. */
export function sceneOf(f: LogicFunction, circuit?: Netlist | null): LogicScene {
  return { inputs: f.inputs, outputs: [{ name: outputName(f), source: { kind: 'table', values: f.values } }], circuit: circuit ?? null };
}

/** The logic scene worked out, with the learning app's task. */
export async function logic(scene: LogicScene, task?: LearnTask): Promise<Omit<LogicResponse, 'task'> & { task: TaskResult | null }> {
  const request = { scene, task: task ?? null } as unknown as LogicRequest;
  return invoke('logic', { request });
}

/** The task's answer; its error thrown. */
export async function logicTask(scene: LogicScene, task: LearnTask): Promise<TaskResult> {
  const response = await logic(scene, task);
  if (!response.task) throw new Error('no task answer');
  if (response.task.error) throw new Error(response.task.error);
  return response.task;
}

/** Basis-N for a first course: what the engine answers. */
export interface NumberResult {
  digits: string;
  latex: string;
  value: string;
  bits: string;
  min: string | null;
  max: string | null;
  zeros: string[];
  carries: string | null;
  carry: boolean | null;
  overflow: boolean | null;
  worked: { steps: { latex: string; explanation?: string }[]; alignBlock: string };
}

export type NumberTask =
  | { kind: 'write'; value: string; format: NumberFormat }
  | { kind: 'read'; digits: string; format: NumberFormat }
  | { kind: 'convert'; digits: string; from: NumberFormat; to: NumberFormat }
  | { kind: 'range'; format: NumberFormat }
  | { kind: 'arithmetic'; a: string; b: string; operation: 'add' | 'subtract'; format: NumberFormat };

/** A number task answered; a failure (a digit the base has not) is thrown as `{ error }`. */
export const baseN = (task: NumberTask): Promise<NumberResult> => invoke('base_n_task', { request: { task } });

/** The message of a failure thrown by the engine. */
export const failureOf = (failure: unknown): string =>
  failure && typeof failure === 'object' && 'error' in failure ? String((failure as { error: unknown }).error) : failure instanceof Error ? failure.message : String(failure);
