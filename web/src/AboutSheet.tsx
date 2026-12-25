// What the site is and what stands behind it.
import { useEffect, useRef } from "react";
import { ABOUT, ADDRESS, END, SHELL } from "./copy";
import { stayInside } from "./keys";
import { pdf } from "./links";
import { useStudy } from "./study/load";
import { useLayer } from "./way/layers";

export function AboutSheet({ onClose }: { onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null), { data: study } = useStudy();
  useEffect(() => dialog.current?.showModal(), []);
  useLayer(true, onClose, { modal: true });
  return (
    <dialog ref={dialog} className="sheet about" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} onKeyDown={(e) => stayInside(e, dialog.current)} aria-labelledby="about-title">
      <div className="sheet__top">
        <h2 id="about-title" className="sheet__title">{ABOUT.heading}</h2>
        <button type="button" className="control sheet__close" onClick={onClose}>{ABOUT.close}</button>
      </div>
      {study && ABOUT.text(study).map((p) => <p key={p}>{p}</p>)}
      <p className="about__links"><a href={pdf(study, "paper")}>{END.paper.name}</a> <a href={pdf(study, "supplement")}>{END.supplement.name}</a> <a href={ADDRESS.repo}>{END.repo.name}</a> <a href={ADDRESS.home}>{SHELL.projects}</a></p>
    </dialog>
  );
}
