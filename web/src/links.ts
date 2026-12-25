import { ADDRESS } from "./copy";
import type { Study } from "./study/load";
/** The paper and its supplement: the site's own copy where public/ has one, and the repository's folder until then. */
export const pdf = (study: Study | undefined, which: "paper" | "supplement"): string => (study?.pdf[which] ? `${import.meta.env.BASE_URL}${which}.pdf` : `${ADDRESS.repo}/tree/main/paper`);
