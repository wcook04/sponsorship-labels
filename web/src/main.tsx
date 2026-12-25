import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/stix-two-text/400.css";
import "@fontsource/stix-two-text/500.css";
import "@fontsource/stix-two-text/600.css";
import "@fontsource-variable/source-sans-3/wght.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/app.css";
import "./styles/site.css";
import { App } from "./App";
import { PAGE } from "./copy";
import { early } from "./study/load";
import { installRoutes, pageName, pageOf } from "./router";
import { dissolve } from "./theme";
import { installWay } from "./way/way";

early();
installWay({
  page: pageOf,
  label: (hash) => PAGE[pageOf(hash) as keyof typeof PAGE],
  markOf: (link) => `a[href=${JSON.stringify(link.getAttribute("href"))}]`,
  takeUp: () => true,
});
installRoutes((from, to, change) => (pageName(from) === pageName(to) ? change() : dissolve("page", change)));
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
