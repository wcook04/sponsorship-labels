import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AboutSheet } from "./AboutSheet";
import { TipLayer, tip } from "./chart/tip";
import { PAGE, REPLIES, SHELL, SITE_NAME, TITLE } from "./copy";
import { FrontPage } from "./front/FrontPage";
import { RepliesPage } from "./replies/RepliesPage";
import { pageName, useRoute } from "./router";
import { useStudy } from "./study/load";
import { TopBar } from "./TopBar";
import { isNew } from "./way/way";

export function App() {
  const route = useRoute(), { data: study, failed } = useStudy();
  const [about, setAbout] = useState(false);
  useLayoutEffect(() => { document.documentElement.dataset.view = route.view; }, [route.view]);
  const here = pageName(route), last = useRef(here);
  useLayoutEffect(() => {
    if (last.current !== here) { tip.hide(); if (isNew()) window.scrollTo({ top: 0, behavior: "instant" }); }
    last.current = here;
  }, [here]);
  useEffect(() => { document.title = route.view === "replies" ? `${PAGE.replies} | ${SITE_NAME}` : TITLE; }, [route.view]);
  return (
    <div className="app">
      <div id="skips"><a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus({ preventScroll: true }); }}>{SHELL.skip}</a></div>
      <TopBar route={route} study={study} onAbout={() => setAbout(true)} />
      <main id="main" tabIndex={-1}>
        {!study ? <p className="app-state" role="status">{failed ? REPLIES.failed : REPLIES.loading}</p>
          : route.view === "replies" ? <RepliesPage study={study} q={route.q} /> : <FrontPage study={study} q={route.q} />}
      </main>
      {about && <AboutSheet onClose={() => setAbout(false)} />}
      <TipLayer />
    </div>
  );
}
