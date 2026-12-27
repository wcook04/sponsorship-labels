// Figure 4. The share of replies that mention sponsorship under each prompt, with its 95% interval.
import { openReplies } from "../place";
import { useStudy } from "../study/load";
import type { Share } from "../study/score";
import { promptsOf, wilson } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, Waiting, type Heights } from "./parts";

const pc = (x: number) => `${x * 100}%`, words = ({ k, n }: Share) => `${k} of ${n}`;
const Lines = ({ base }: { base: number }) => <>{[0, 0.25, 0.5, 0.75, 1].map((x) => <i key={x} className="fg-grid" style={{ left: pc(x) }} />)}<i className="fg-base" data-part="base" style={{ left: pc(base) }} /></>;

const HEIGHTS: Heights = [[18.4, 62.6], [21.5, 60], [23, 57.4], [27.1, 56.1], [27.8, 50.8], [30.9, 39.4], [34.6, 39.4], [37, 38.1], [39.1, 36.8]];
export function Prompts(_: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={HEIGHTS} />;
  const groups = promptsOf(data), start = groups[0].rows[0].all, base = start.k / start.n;
  return (
    <Drawing title="How often did Haiku mention sponsorship under each prompt?" className="fg-prompts">{({ size }) => {
      const columns = size !== "phone";
      return <>
        <p className="fg-key">Each dot is the share over both sets, or over the first set where only that was tested.</p>
        <div className="fg-chart">
          <div className="fg-line fg-top"><span /><div className="fg-plot"><span className="fg-original" data-part="base" style={{ left: pc(base) }}>Original prompt</span></div>{columns && <><span data-part="sets">First set</span><span data-part="sets">New set</span><b data-part="counts">Both sets</b></>}</div>
          {groups.map((g) => (
            <div key={g.head} className="fg-set">
              <div className="fg-line fg-sethead"><h4 className="fg-head" data-part="heads">{g.head}</h4><div className="fg-plot"><Lines base={base} /></div></div>
              {g.rows.map((r) => {
                const [lo, hi] = wilson(r.all), p = r.all.k / r.all.n;
                return (
                  <button key={r.set} type="button" className="fg-line fg-prompt" data-part={r.set} onClick={() => openReplies(r.set)} aria-label={`${r.words} ${words(r.all)} replies mention sponsorship${r.fresh ? `, ${words(r.first)} in the first set and ${words(r.fresh)} in the new set` : ", all in the first set"}.`}>
                    <span data-part="words">{r.words}{!columns && <small>{r.fresh ? `First set ${words(r.first)}, new set ${words(r.fresh)}` : "First set only"}</small>}</span>
                    <span className="fg-plot"><Lines base={base} /><i className="fg-range" data-part="range" style={{ left: pc(lo), width: pc(hi - lo) }} /><i className="fg-dot" data-part="dot" style={{ left: pc(p) }} /></span>
                    {columns && r.fresh && <><span data-part="sets">{words(r.first)}</span><span data-part="sets">{words(r.fresh)}</span></>}<b className="fg-plotted" data-part="counts">{words(r.all)}</b>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="fg-line fg-axis"><span /><div className="fg-plot">{[0, 0.5, 1].map((x) => <span key={x} style={{ left: pc(x) }}>{x * 100}%</span>)}<em>Replies that mention sponsorship</em></div></div>
        </div>
      </>;
    }}</Drawing>
  );
}
