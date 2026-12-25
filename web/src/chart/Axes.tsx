// The two axes. A title in plain words with the unit is required on both: there is no axis without one.
import type { ReactNode } from "react";
import type { Scale } from "./scale";

interface AxisProps { scale: Scale; ticks: readonly number[]; title: ReactNode; format?(x: number): string }
/** Along the foot. `y` is where the plot ends; the title stands under the ticks. */
export function AxisX({ scale, ticks, title, format = String, y, x0, x1, grid }: AxisProps & { y: number; x0: number; x1: number; /** The plot's top, for lines up from the ticks. */ grid?: number }) {
  return (
    <g className="axis">
      {grid !== undefined && ticks.map((t) => <line key={t} className="axis__grid" x1={scale(t)} x2={scale(t)} y1={grid} y2={y} />)}
      <line className="axis__line" x1={x0} x2={x1} y1={y} y2={y} />
      {ticks.map((t) => <text key={t} className="axis__tick" x={scale(t)} y={y + 18} textAnchor="middle">{format(t)}</text>)}
      <text className="axis__title" x={(x0 + x1) / 2} y={y + 38} textAnchor="middle">{title}</text>
    </g>
  );
}
/** Up the left side. The title stands over the plot, level, and starts where the tick labels do. */
export function AxisY({ scale, ticks, title, format = String, x, x1, y0, grid = true, left = 0 }: AxisProps & { x: number; x1: number; y0: number; grid?: boolean; left?: number }) {
  return (
    <g className="axis">
      {grid && ticks.map((t) => <line key={t} className="axis__grid" x1={x} x2={x1} y1={scale(t)} y2={scale(t)} />)}
      {ticks.map((t) => <text key={t} className="axis__tick" x={x - 9} y={scale(t)} dy="0.35em" textAnchor="end">{format(t)}</text>)}
      <text className="axis__title" x={left} y={y0 - 14}>{title}</text>
    </g>
  );
}
