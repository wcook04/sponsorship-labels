// Figure 4. The share of replies that mention sponsorship under each prompt, with its 95% interval.
import { openReplies } from "../place";
import { useStudy } from "../study/load";
import type { Share } from "../study/score";
import { promptsOf, wilson } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, Waiting } from "./parts";

const pc = (x: number) => `${x * 100}%`, words = ({ k, n }: Share) => `${k} of ${n}`;
const Lines = ({ base }: { base: number }) => <>{[0, 0.25, 0.5, 0.75, 1].map((x) => <i key={x} className="fg-grid" style={{ left: pc(x) }} />)}<i className="fg-base" style={{ left: pc(base) }} /></>;

export function Prompts(_: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={520} />;
  const groups = promptsOf(data), start = groups[0].rows[0].all, base = start.k / start.n;
  return (
    <Drawing title="How often did Haiku mention sponsorship under each prompt?" className="fg-prompts">{({ size }) => {
      const wide = size === "wide";
      return <>
        <p className="fg-key">Each dot shows the share for the count in bold.</p>
        <div className="fg-chart">
          <div className="fg-line fg-top"><span /><div className="fg-plot"><span className="fg-original" style={{ left: pc(base) }}>Original prompt</span></div>{wide && <><span>First set</span><span>New set</span><span>Both sets</span></>}</div>
          {groups.map((g) => (
            <div key={g.head} className="fg-set">
              <div className="fg-line fg-sethead"><h4 className="fg-head">{g.head}</h4><div className="fg-plot"><Lines base={base} /></div></div>
              {g.rows.map((r) => {
                const [lo, hi] = wilson(r.all), p = r.all.k / r.all.n;
                return (
                  <button key={r.set} type="button" className="fg-line fg-prompt" onClick={() => openReplies(r.set)} aria-label={`${r.words} ${words(r.all)} replies mention sponsorship.`}>
                    <span className="fg-words">{r.words}</span>
                    <span className="fg-plot"><Lines base={base} /><i className="fg-range" style={{ left: pc(lo), width: pc(hi - lo) }} /><i className="fg-dot" style={{ left: pc(p) }} /></span>
                    {wide ? <>{r.fresh ? <><span>{words(r.first)}</span><span>{words(r.fresh)}</span><b>{words(r.all)}</b></> : <b>{words(r.first)}</b>}</> : <b>{words(r.all)}</b>}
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
