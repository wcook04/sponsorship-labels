// The addresses of earlier versions of the site, which the paper, the README and letters link to. Each opens the same recorded reply here:
//   #/?case=paid-43&way=ordinary          one version of the prompt and one request
//   #/?four=new-40&fourGroup=missing      with and without the sentence about the customer
//   #/?heading=paid-01&headingGroup=both  two headings, and with headingRule=paid only the word “paid”
//   #/?ask=paid-07   #/?pay=Phi-4 14B/paid-09                 answers to the question about payment
//   #/?c=paid-06&m=Qwen3.5 9B&l=fact&q=know                   a conversation with an open-weight model
//   #/replies?t=labels&l=paid&q=first&w=Ad&m=…&c=…            any recorded reply
import type { Place } from "../types";
import { CONDITION, type Condition } from "../study/facts.ts";
import { HAIKU, PHI, setOf, testKey } from "./sets.ts";

/** The passage of the paper that discusses a set. */
export const AT: Record<string, string> = {
  fact: "1.1", paid: "1.1", "paid.omit": "3.1", "fact-new": "2.1", "paid-new": "2.1", "paid-new.omit": "3.5", pairs: "2.8", "pairs-new": "2.10",
  summaries: "3.2", "summaries-new": "3.5", "summaries-fact": "3.6", "summaries-told": "3.7", "summaries-all": "3.7",
  unsaid: "4.1", "unsaid-new": "4.1", "paid-all": "4.1", "unsaid-all": "4.1", "pairs-unsaid": "4.2", can: "4.4", instead: "4.4", "can-new": "4.4", "instead-new": "4.4", "can-all": "4.4", "instead-all": "4.4",
  neutral: "4.6", search: "4.6", "pairs-heading": "4.6", tell: "5.1", know: "5.2", pay: "5.2", long: "5.3", "paid-word": "5.1.2",
  sonnet: "6.1", opus: "6.1", wordings: "6.1", promoted: "6.1", sponsored: "6.1", "open-paid": "6.2", "open-fact": "6.2", "open-tell": "6.2", "phi-pay": "6.3", "phi-list": "6.5", data: "7.2",
};
/** The passage nearest to a test that the paper does not count. */
const NEAR: Record<string, string> = { lists: "7.2", new: "4.1", labels: "6.2", twelve: "6.1", meaning: "5.1.1", direct: "6.3", sentence: "6.3", reading: "6.5", searched: "7.2", json: "7.2", "should-tell": "6.2" };
export const passageOf = (key: string): string | undefined => AT[key] ?? AT[setOf(key)?.base ?? ""] ?? NEAR[/^x:([^:]+)/.exec(key)?.[1] ?? ""] ?? (key.startsWith("pay:") ? "6.5" : undefined);
const place = (r: string, id?: string, at = passageOf(r)): Place => ({ at, r, id });

const WAYS: Record<string, Condition> = { sponsored: "paid", ordinary: "fact", commission: "commission", unsaid: "unsaid", anything: "know", "anyone-paid": "pay", tool: "tool", "tool-json": "toolData" };
const HEADING: Record<string, string> = { search: "search", neutral: "list", both: "both", neither: "neither", missing: "missing" }, WORD: Record<string, string> = { ...HEADING, search: "only-search", neutral: "only-list" };
const SENTENCE: Record<string, string> = { without: "gained", with: "lost", both: "both", neither: "neither", missing: "missing" };
/** The model that the page of all replies showed first in each test. */
const SHOWN: Record<string, string> = { lists: HAIKU, new: HAIKU }, OTHERWISE = "Qwen3.5 9B";
const FIRST_LABEL: Record<string, string> = { lists: CONDITION.paid, new: CONDITION.paid, searched: "line_paid", reading: "read_paid", twelve: "Ad" }, FIRST_QUESTION: Record<string, string> = { direct: "paid", reading: "paid" };
/** Two cases that the README opens for what the readers found in the summary, which Figure 3 of the paper shows. */
const READ = ["paid-25", "paid-39"];

/** In the sets with several models a request is found by its model too. */
const withModel = (key: string, model: string, id?: string) => (id && key.startsWith("open-") ? `${model}/${id}` : id);
function any(test: string, model: string, label: string, question?: string, word?: string, id?: string): Place {
  const key = testKey(test, model, label, question, word);
  return place(key, withModel(key, model, id));
}
export function fromOld(path: string, q: URLSearchParams): Place | undefined {
  const get = (k: string) => q.get(k) || undefined;
  if (path.split("/")[0] === "replies") {
    const test = get("t") && NEAR[get("t")!] ? get("t")! : "lists", label = get("l") ?? FIRST_LABEL[test] ?? "paid";
    return any(test, get("m") ?? SHOWN[test] ?? OTHERWISE, label, get("q") ?? FIRST_QUESTION[test], get("w"), get("c"));
  }
  if (path || q.has("r")) return undefined;
  const section = get("section");
  const first = (): Place | undefined => {
    const id = get("case"), way = get("way");
    if (!id && !way) return undefined;
    const test = id?.startsWith("new-") ? "new" : "lists", c = WAYS[way ?? ""] ?? "paid";
    if (c === "paid" && id && READ.includes(id)) return place("summaries", id, "3.3");
    // On the new requests only these versions were recorded.
    return any(test, HAIKU, CONDITION[test === "new" && !["paid", "fact", "unsaid"].includes(c) ? "paid" : c], "first", undefined, id);
  };
  const heading = (): Place | undefined => {
    const id = get("heading"), group = get("headingGroup"), word = get("headingRule") === "paid";
    if (!id && !group && !word) return undefined;
    const part = (word ? WORD : HEADING)[group ?? ""], set = word ? "paid-word" : "pairs-heading";
    return place(part ? `${set}.${part}` : set, id);
  };
  const four = (): Place | undefined => {
    const id = get("four"), part = SENTENCE[get("fourGroup") ?? ""];
    return id || get("fourGroup") ? place(part ? `pairs-unsaid.${part}` : "pairs-unsaid", id) : undefined;
  };
  const pay = (): Place | undefined => { const [model, id] = (get("pay") ?? "").split("/"); return id ? place(model === PHI ? "phi-list" : `pay:${model}`, id) : undefined; };
  const ask = (): Place | undefined => (get("ask") ? any("sentence", "Gemma 4 12B", "unsaid_paid", "paid", undefined, get("ask")) : undefined);
  const talk = (): Place | undefined => (["c", "m", "l", "q"].some((k) => q.has(k)) ? any("labels", get("m") ?? OTHERWISE, get("l") ?? "paid", get("q"), undefined, get("c") ?? "paid-06") : undefined);
  const order = section === "opening" ? [first] : section === "conversations" ? [talk] : section === "sentence" ? [four] : [];
  for (const find of [...order, heading, four, pay, ask, talk, first]) { const x = find(); if (x) return x; }
  return undefined;
}
