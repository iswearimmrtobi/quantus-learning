import { createContext, useContext } from 'react';
import type { EditorElement, Point } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Drawing } from '../../worksheet/drawing';
import type { Tool } from '../../worksheet/gestures';

/**
 * The figure's tools and the learner's marks, for the editor in which the learner builds the
 * circuit (A27): the figure takes over that circuit's parts, so the marks drawn there are its own.
 */
export interface FigureMarks {
  tools: Tool[];
  tool: Tool | null;
  setTool(tool: Tool | null): void;
  own: Drawing;
  wrong: ReadonlySet<string>;
  /** What a stroke does on a circuit, with its frames. */
  strokeOn(elements: EditorElement[], frames: Frame[]): (stroke: Point[], radius: number) => void;
  language: string;
}

export const FigureMarksContext = createContext<FigureMarks | null>(null);

/** The figure's tools, where a worksheet offers them. */
export const useFigureMarksContext = () => useContext(FigureMarksContext);
