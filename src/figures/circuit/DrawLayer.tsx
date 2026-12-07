import { useRef, useState, type PointerEvent } from 'react';
import type { Point } from '@quantus/circuit/model';
import { head } from '@quantus/components/KirchhoffOverlay';
import type { Tool } from '../../worksheet/gestures';

/** How near a point must come to what it means, in screen pixels: a finger needs more. */
const RADIUS = { touch: 22, pointer: 8 };
/** Far enough round the drawing to catch every press on the canvas. */
const REACH = 100000;

interface Props {
  tool: Tool;
  /** A stroke drawn, in drawing units, with the radius a point counts within. */
  onStroke(stroke: Point[], radius: number): void;
}

/**
 * Part of the figure's overlay while a tool is chosen: it takes the pointer over the whole
 * drawing, follows a stroke with a line in the tool's colour, and hands it on when let go.
 */
export function DrawLayer({ tool, onStroke }: Props) {
  const area = useRef<SVGRectElement>(null);
  const stroke = useRef<Point[] | null>(null);
  const radius = useRef(RADIUS.pointer);
  const [shown, setShown] = useState<Point[] | null>(null);

  const toDrawing = (event: PointerEvent): Point | null => {
    const matrix = area.current?.getScreenCTM();
    if (!matrix) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: p.x, y: p.y };
  };
  const add = (event: PointerEvent) => {
    const p = toDrawing(event);
    if (!stroke.current || !p) return;
    stroke.current = [...stroke.current, p];
    setShown(stroke.current);
  };
  const end = () => {
    stroke.current = null;
    setShown(null);
  };

  return (
    <g className={`learn-draw learn-draw-${tool}`}>
      <rect
        ref={area}
        x={-REACH}
        y={-REACH}
        width={2 * REACH}
        height={2 * REACH}
        fill="transparent"
        pointerEvents="all"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          // The canvas behind must not take the press as its own.
          event.stopPropagation();
          const p = toDrawing(event);
          const zoom = area.current?.getScreenCTM()?.a || 1;
          if (!p) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          radius.current = RADIUS[event.pointerType === 'touch' ? 'touch' : 'pointer'] / zoom;
          stroke.current = [p];
          setShown(stroke.current);
        }}
        onPointerMove={add}
        onPointerUp={(event) => {
          add(event);
          const drawn = stroke.current;
          end();
          if (drawn) onStroke(drawn, radius.current);
        }}
        onPointerCancel={end}
      />
      {shown && <Stroke points={shown} arrow={tool === 'current' || tool === 'voltage'} />}
    </g>
  );
}

/** The stroke so far; an arrow's ends in a head the way it goes. */
function Stroke({ points, arrow }: { points: Point[]; arrow: boolean }) {
  const tip = points[points.length - 1];
  const from = points[0];
  const length = Math.hypot(tip.x - from.x, tip.y - from.y);
  return (
    <g className="learn-stroke">
      <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} />
      {arrow && length > 4 && <polygon points={head(tip, { x: (tip.x - from.x) / length, y: (tip.y - from.y) / length })} />}
    </g>
  );
}
