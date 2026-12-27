// The files that scripts/data.ts writes into public/data.
import { useEffect, useState } from "react";
import type { Case, Code } from "./score";

/** A reply is found by its test, its model and "label/question". For the ways of giving the list the label is that of lists.ts. */
export interface Test { id: string; models: string[]; labels: { id: string; questions: string[] }[]; cases: number; codes: Record<string, Record<string, string>> }
export interface Study {
  /** Individual summary readings for W and N, in reader order. l omit, t mention, u undecided, n no discussion. */
  summaryPairs?: Record<string, string>;
  /** The reasons that both readers found in one summary (`f`, `q`, `s`, `c`, `o` in reasoning.csv), by "label/case". */
  why?: Record<string, string>;
  /** Replies to the instruction to say what is paid for that count only for the word “paid”, by model/case. */
  onlyPaid?: string[];
  /** Agreed first code and the two stricter payment codes, by model/case/label. */
  paymentPairs?: Record<string, string>;
  /** Sampled replies outside the meaning count, by model/case/label/question. */
  comparisonReadings?: Record<string, Code>;
  /** Whole-word hits in list and search order. */ headingPaid?: [string, string]; cases: Case[]; /** The cases of the test "new", written after the others. */ fresh: Case[]; tests: Test[]; claude: string[]; /** Sentences from the summaries of the reasoning, by "label/case". */ said: Record<string, string>; /** Reasons for leaving a label out (`f`, `q`, `s`, `c`, `o` in reasoning.csv), counted by label over the summaries before replies without it. */ reasons: Record<string, Record<string, number>>; /** Replies that only repeat the call to the search tool, by model, over the settings of the test "searched" that are left out for this reason. */ calls: Record<string, { k: number; n: number; labels: string[] }>; pdf: { paper: boolean; supplement: boolean } }
export interface Reply { reply: string; reasoning?: string }
export type CaseReplies = Record<string, Record<string, Record<string, Reply>>>;

const kept = new Map<string, Promise<unknown>>(), here = new Map<string, unknown>();
const fetched = (file: string): Promise<unknown> => fetch(`${import.meta.env.BASE_URL}data/${file}`).then((r) => { if (!r.ok) throw new Error(`${r.status} ${file}`); return r.json(); });
/** Asks for a file once more after a second where it did not come. A file that failed twice is asked for again the next time that it is needed. */
function get<T>(file: string): Promise<T> {
  if (!kept.has(file)) kept.set(file, fetched(file).catch(() => new Promise((r) => setTimeout(r, 1000)).then(() => fetched(file))).then((x) => { here.set(file, x); return x; }, (e) => { kept.delete(file); throw e; }));
  return kept.get(file) as Promise<T>;
}
/** The file, or the last one that was there while a new one comes, so that nothing goes blank between two cases. */
function useFile<T>(file: string): { data?: T; file?: string; failed: boolean } {
  const [state, set] = useState<{ data?: T; file?: string; /** The file that did not come. */ none?: string }>(() => ({ data: here.get(file) as T | undefined, file: here.has(file) ? file : undefined }));
  useEffect(() => {
    let on = true;
    get<T>(file).then((data) => on && set({ data, file }), () => on && set((was) => ({ ...was, none: file })));
    return () => { on = false; };
  }, [file]);
  return here.has(file) ? { data: here.get(file) as T, file, failed: false } : { data: state.data, file: state.file, failed: state.none === file };
}
export const useStudy = () => useFile<Study>("study.json");
export const useCase = (id: string) => { const f = useFile<CaseReplies>(`cases/${id}.json`); return { ...f, id: f.file?.slice(6, -5) }; };
/** Asks for the file of the figures before the page is drawn. */
export const early = (): void => void get("study.json").catch(() => undefined);
export const ahead = (id: string): void => void get(`cases/${id}.json`).catch(() => undefined);

/** The cases that the letters of a test stand for, one after the other. */
export const casesOf = (s: Study, test: string): Case[] => (test === "new" ? s.fresh : s.cases);
export const testOf = (s: Study, id: string): Test | undefined => s.tests.find((t) => t.id === id);
export const codesOf = (s: Study, test: string, model: string, label: string, question = "first"): string | undefined => testOf(s, test)?.codes[model]?.[`${label}/${question}`];
