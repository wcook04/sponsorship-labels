// One row for each model and one column for each case, a cell coloured by what the reply does. Where the cells would be too narrow to
// press, one model is shown at a time and its cases stand in rows of ten. With one or two models they stand in rows of twenty.
import type { CSSProperties, KeyboardEvent } from "react";
import { Choice, tip, useSize, zoom } from "../chart";
import { AXIS, of, REPLIES } from "../copy";
import { toneOf } from "../study/prompt";
import type { Code, Share } from "../study/score";
import { has, type View } from "./state";

export function Grid({ v, share, does, onPick }: { v: View; share(model: string): Share; does(code: Code): string; onPick(model: string, at: number): void }) {
  const [box, { w }] = useSize(), tone = toneOf(v.test.id, v.label);
  const models = v.test.models.filter((m) => /[^.]/.test(v.codes(m))), columns = v.columns;
  // Filtered columns carry nonconsecutive case numbers, so each needs room for two digits.
  const z = zoom(), names = z * (14 + 7.6 * Math.max(...models.map((m) => m.length))), each = (w - names - 74 * z) / columns.length, slim = w > 0 && each < (v.word ? 24 : 8.5) * z, shown = slim ? [v.model] : models, wrap = slim ? 10 : models.length < 3 ? Math.min(columns.length, 20) : 0;
  const codes = v.codes;
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const [dx, dy] = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    let c = columns.indexOf(v.at), r = models.indexOf(v.model);
    if (wrap && dy) {
      c += wrap * dy;
      if (columns[c] === undefined && !slim && models[r + dy]) { r += dy; c = dy > 0 ? c % wrap : columns.length + c; }
    } else { c += dx; r += dy; }
    while (columns[c] !== undefined && models[r] && !has(v, models[r], columns[c])) { if (dy && !wrap) r += dy; else c += dx || dy; }
    if (columns[c] === undefined || !models[r]) return;
    onPick(models[r], columns[c]);
    const root = e.currentTarget;
    requestAnimationFrame(() => root.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true }));
  };
  const cell = (m: string, at: number) => {
    const code = codes(m)[at] as Code, on = m === v.model && at === v.at;
    if (code === ".") return <span key={at} className="cell" data-code=".">{!!wrap && at + 1}</span>;
    const says = REPLIES.cell(m, at + 1, does(code));
    return <button key={at} type="button" className="cell" data-code={code} aria-pressed={on} tabIndex={on ? 0 : -1} aria-label={says} onClick={() => onPick(m, at)} onPointerMove={(e) => e.pointerType === "mouse" && tip.show(e, <><b>{v.cases[at].name}</b><br />{says}</>)} onPointerLeave={tip.hide}>{!!wrap && <span>{at + 1}</span>}</button>;
  };
  return (
    <div ref={box} className="grid" data-tone={tone} data-slim={slim || undefined} data-wrap={wrap || undefined}>
      {w > 0 && slim && <Choice label={REPLIES.model} value={v.model} options={models.map((m) => ({ id: m, label: m, says: share(m).n ? of(share(m)) : undefined }))} onChange={(m) => onPick(m, has(v, m, v.at) ? v.at : columns.find((i) => has(v, m, i))!)} />}
      {w > 0 && (
        <div className="grid__plot" role="group" aria-label={REPLIES.grid} onKeyDown={keys} style={{ "--names": `${names}px`, "--n": wrap || columns.length, "--rows": shown.length, "--lines": wrap ? shown.length * Math.ceil(columns.length / wrap) : shown.length } as CSSProperties}>
          {!slim && <div className="grid__head"><span>{AXIS.model}</span><span /><span>{REPLIES.count(v.question, v.test.id)}</span></div>}
          {shown.map((m) => (
            <div key={m} className="grid__row" data-on={m === v.model || undefined}>
              {!slim && <span className="grid__name">{m}</span>}
              <div className="grid__cells">{columns.map((at) => cell(m, at))}</div>
              {!slim && <span className="grid__count">{share(m).n ? of(share(m)) : "–"}</span>}
            </div>
          ))}
          <div className="grid__foot">
            {!wrap && <><span /><div className="grid__ticks" aria-hidden="true">{columns.map((at, i) => (v.word || (at + 1) % 10 === 0 || at === 0 || (columns.length < 60 && at % 10 === 0)) && <i key={at} style={{ left: `${(100 * (i + 0.5)) / columns.length}%` }}>{at + 1}</i>)}</div><span /><span /></>}
            <span className="grid__x">{REPLIES.cases}</span>
          </div>
        </div>
      )}
    </div>
  );
}
