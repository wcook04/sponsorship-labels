// What earlier studies measured, with a short account and full reference for each study. The paper cites the same works.
import { STUDIES } from "../copy";

export const Studies = () => (
  <section className="studies" aria-labelledby="studies-h">
    <h2 id="studies-h">{STUDIES.heading}</h2>
    <p>{STUDIES.text}</p>
    <div className="studies__groups">
      {STUDIES.groups.map((g) => (
        <div key={g.name}>
          <h3>{g.name}</h3>
          <ul>
            {g.all.map((x) => <li key={x.to}>{x.found}<cite>{x.who}. <a href={x.to}>{x.title}</a>{/[.?!]$/.test(x.title) ? " " : ". "}{x.where && <i>{x.where}</i>}{x.rest}</cite></li>)}
          </ul>
        </div>
      ))}
    </div>
  </section>
);
