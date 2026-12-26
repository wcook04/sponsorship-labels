import { READ, SHELL } from "./copy";
import { usePaper } from "./read/paper";
import { Read } from "./read/Read";
import { short, TopBar } from "./TopBar";

export function App() {
  const { paper, failed } = usePaper();
  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus({ preventScroll: true }); }}>{SHELL.skip}</a>
      <TopBar paper={paper} />
      <main id="main" tabIndex={-1}>
        {paper ? <Read paper={paper} where={short} /> : <p className="app-state" role="status">{failed ? READ.failed : READ.loading}</p>}
      </main>
    </div>
  );
}
