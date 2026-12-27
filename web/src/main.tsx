import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/stix-two-text/400.css";
import "@fontsource/stix-two-text/400-italic.css";
import "@fontsource/stix-two-text/500.css";
import "@fontsource/stix-two-text/600.css";
import "@fontsource/stix-two-text/600-italic.css";
import "@fontsource-variable/source-sans-3/wght.css";
import "@fontsource-variable/source-sans-3/wght-italic.css";
import "./styles/tokens.css";
import "./styles/topics.css";
import "./styles/base.css";
import "./styles/app.css";
import "./read/read.css";
import { App } from "./App";
import { paper } from "./read/paper";

void paper().catch(() => undefined);
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
