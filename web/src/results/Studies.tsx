// What earlier studies measured, each in one sentence with its full reference. The paper cites the same works.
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
            {g.all.map((x) => <li key={x.to}>{x.found}<cite>{x.who}. <a href={x.to}>{x.title}</a>. {x.where && <i>{x.where}</i>}{x.rest}</cite></li>)}
          </ul>
        </div>
      ))}
    </div>
  </section>
);
