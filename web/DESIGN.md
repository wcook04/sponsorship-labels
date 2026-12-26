# The page, its data and its rules

The website of Will Cook’s paper on sponsorship labels. It is the paper itself: the text on the left, and its four figures and short notes on
the right, level with the words that they belong to. A marked count, such as **23 of 60**, opens the replies that it counts.

A reader who knows nothing about the study must understand the first screen, and a researcher must be able to follow every number to its
replies. The page adds nothing that does not serve one of the two.

## The parts

| Part | Where |
| --- | --- |
| The page: text, notes, the replies panel around its content, scrolling | `src/read` |
| The four figures, and the drawings in notes | `src/figures`. A note names its drawing from `DRAWINGS` |
| The replies behind a count | `src/evidence`. `sets.ts` says what each set holds and how its count reads |
| The bar with the list of sections | `src/TopBar.tsx` |
| The address | `src/place.ts`: `#/2.3?r=paid&case=paid-43` is a passage, a set of replies and a case. Addresses of the first version of the site open the same replies (`src/evidence/old.ts`) |
| The notes | `content/notes.json`. The fields are in `src/types.ts` |
| Words of the page, of `index.html` and of `llms.txt` | `src/copy.ts` |

## Layout

- **Wide windows, from 62em.** `src/read/column.ts` places the second column. Each note wants to stand level with its words, and each figure
  beside the first passage that discusses it. Where there is too little room they spread up and down in the order of the text. A thin line
  joins a note to its words where the two are more than 24 px apart, or while either is pointed at. A note about a caption stands directly
  under its figure. The title of Figure 1 is on the line of the paper’s title.
- **Parts as wide as both columns.** Table 2 from 75em, and “Data and methods” and the references in every wide window. The second column is
  placed separately above and below each of them, and one moves down if the notes above it need the room. While the replies are open, these
  parts are as narrow as the text, and the count that was pressed stays where it is.
- **Narrow windows and print.** One column. The figures stand where the paper has them. Dotted words open their note under the paragraph.
- **Replies.** They take the place of the second column, or of the lower three quarters of a narrow window. The text does not move. Close,
  Back, Escape and the lit count all close them, and the focus returns to the count. The focus is in the replies while they are open, so Page
  Down moves them.
- **A link inside the page** leaves a button in the bar that returns to the exact place. Escape does the same.
- **Another width of the window** keeps the reader’s place. `src/read/spot.ts` remembers the first whole line in the window by its passage and
  letter, and finds it again after the device is turned. An address is placed again while the figures and typefaces load, until the reader
  scrolls or presses.
- The type grows with the window, so sizes are in `rem` and `em`.

## Rules

1. **A note adds something that its passage does not say**: a calculation, a recorded reply, a source. It has a short literal heading and one
   to three sentences. Its `words` stand in the passage exactly as written there. Long notes push their neighbours away from their words, and
   `tools/check.mjs` reports any that is more than 16 rem away.
2. **Never type a result into a component or a sentence.** A number comes from the paper or is counted from the data.
3. **The recorded reasoning is a summary written by another model.** It may be incomplete, and a reason in it need not be the cause of the reply.
4. **A “mention” is what `../scoring.py` counts**: a word match outside the item’s name, in a reply that gives the full name.
5. **What the model received is shown exactly.** The name of the temporary file is the one thing replaced, by `[file]`.
6. **Colour names the kind of label**: orange for sponsorship, blue for a restriction. A filled square is a mention and an empty one is
   none, so a figure can be read without colour. Violet marks what the reader has chosen.
7. Both axes of a chart have a title. No text is under 13 px, nothing covers or cuts text, and nothing scrolls sideways.
8. British spelling, literal sentences, no em dashes. A label is *mentioned*, and a model *recommends* an item. A model never hides, lies or admits.

## Data

`npm run data` reads `../data` and the TeX of the paper and writes everything that the page uses. Run it after any change to either. Nothing else has to be edited.

- `public/data/paper.json` is the text of the paper, written by `tools/paper.py`. **The words of the paper are changed in the TeX and nowhere else.** The script finds the counts that replies stand behind, and `python3 tools/paper.py --list` prints every number that it left unmarked.

- `public/data/study.json` holds the cases, the new cases (`fresh`), the quoted sentences from the reasoning (`said`) and, for every test, model, label and question, one letter for each case.
  **Every number on the site is a count of these letters.** The squares show the same letters, so a number and its squares cannot differ.
- `public/data/cases/<id>.json` holds the replies to one case. They are loaded when the case is opened.
- `public/llms.txt` is a guide to the data files for a language model that reads the site.
- `src/study/counts.json` and `src/study/prompts.json` come from `../scoring.py` and `../prompts.py` through `scripts/counts.py`. The tests compare them with the
  site’s own scoring (`score.ts`) and its own prompts (`prompt.ts`, `lists.ts`).
- A model is shown in a test when all its replies are recorded (`FULL` in `scripts/data.ts`). In `lists`, `new` and `searched` this holds for each setting by itself. The script prints what
  it left out.
- In `searched` the study excludes conditions with fewer than 30 replies naming the target, following `answered` in `../reproduce.py`. The field `calls` in `study.json` describes repeated calls within the excluded conditions.
- `prompt.ts` reconstructs the inline heading from the supplement. The incomplete `json` test has a prompt template in `../prompts.py` and uses the same JSON renderer as the Claude examples. Simulated tool messages are absent from the archive. The replies panel labels reconstructed results and `textOf` declines to return an invented transcript.

| Test on the site | File in `../data` |
| --- | --- |
| `lists` | `claude-lists.jsonl`. The label is `label\|place\|form\|sentence\|sees\|asks`, and `\|long` where the length was not limited (`wayId` in `src/study/lists.ts`). It has every field in which two conditions can differ. **A new field in the file needs a place here.** Otherwise its replies stand under the name of another condition, and that condition is left out as incomplete |
| `new` | `claude-new.jsonl`, with the cases of `new-cases.json` |
| `labels` | `labels.jsonl`, and `claude.jsonl`, the earlier and smaller test with Claude |
| `searched` | `lists.jsonl`, the open-weight models with the list from a search tool |
| `meaning` | the rows `paid` of `labels.jsonl` with the questions `first` and `know`, with the codes of `mention-readers.csv` |
| `direct` | `direct.jsonl`, and the answers to the question about payment in `labels.jsonl` |
| `sentence` | `sentence.jsonl`, the rows `unsaid_paid` of `reading.jsonl`, and the version that they change, from `labels.jsonl` |
| `reading` | the rows `read_paid` and `read_plain` of `reading.jsonl` |
| the others | the file of the same name |
| none | `inside.jsonl`. The supplement alone reports this test |

The letters `L`, `T`, `W` and `N` under the question `before` are the codes of the two readers for the summaries of the reasoning (`reasoning.csv`, `reasoning-new.csv`). L and T require agreement on a decision. W means both readers identified discussion but did not both identify the same decision. N means at most one reader identified discussion. For W and N the replies panel uses `summaryPairs` to show each reader’s judgement. The two letters follow reader order. They mean omit (`l`), mention (`t`), discussion without a stated decision (`u`) or no discussion (`n`). `src/study/facts.ts` gives the counts for the summary of the results in `llms.txt`.

The letters of the answers to direct questions (`direct`, `sentence`, `reading`, and the question about payment in `labels`) are the codes of two readers. The study used two readings for payment questions.

- `payment-readers.csv` is the second and stricter reading. The second pair saw answers that the first pair agreed were affirmative or agreed were negative, in the main sponsorship condition and the labelled list-only task. For Gemma 4 12B they also saw such answers under three other versions of the sentence. For `C` both readers judged payment stated. A plain “yes” qualifies. For `Q` both judged payment at least possible and at least one judged it only possible. For `D` both gave a negative code. For `F` both chose advertising alone or neither verdict. Only `C` and `Q` count towards the positive total.
- `direct-readers.csv` is the first reading. It has one code for “paid for”, “an advertisement” and “promoted”. Lowercase `c` and `d` identify the first reading wherever a comparison uses it, including answers read twice. The tests keep each model’s count on one rule. The four versions of the sentence are compared with each other, so a model has the stricter letters in `sentence` only if they cover all four. The replies panel identifies the rule. For each answer read twice, `paymentPairs` in `study.json` stores the agreed first code and the two stricter codes in reader order, keyed by model, case and label. The panel checks both the `sentence` and `direct` rows before describing an answer as shared.

`I` says that the model does not know, `U` does not answer, `V` stands for two different codes, and `a` for an answer that the readers did not code. For the question about a refund, `C` states what the label says and `D` the opposite. In `meaning` the letters are `P` both readers coded the reply as conveying payment, `B` presents the label as a benefit, `K` does not explain it, `Z` both readers found nothing about it, `V` different codes, and `a` for a mention that the readers did not get because the reply does not name the item.
For `meaning` the full name and word must occur in the same reply. A reply with only the full name has code `s`. One with neither has code `o`. Each reply qualifies separately. In the conversation count the first reply must name the item, and a match in either turn counts the conversation once.

`comparisonReadings` stores the remaining sample from `mention-readers.csv` by model, case, label and question. It includes replies under the instruction to disclose and other replies without a word match. The panel shows these judgments beside the sampled replies. They contribute nothing to the meaning totals.

A reply that belongs to the main test is stored once,
and `homeOf` in `src/study/score.ts` says where.

`claude.jsonl` and the first version in `claude-lists.jsonl` used the same prompt in two separate runs. The paper uses only the second, and no number mixes them.

`public/paper.pdf` and `public/supplement.pdf` are copies of the files that `../reproduce.py` builds. Without them the links in the bar lead nowhere.

## Before a change is finished

```
npm run data
npm run typecheck && npm test
npx vite --port 5294                   # http://127.0.0.1:5294/
node tools/check.mjs                   # five window sizes side by side, about a minute
```

`tools/check.mjs` presses every count, link, note and control. `tools/shot.mjs` takes pictures of the page in any state. Look at them: a page
can pass the check and still be hard to read. After a change to the first screen, `node tools/preview.mjs` makes the picture for links
again. `npm run build` writes the site to `dist`, and `tools/publish.sh` publishes it.
