# The page, its data and its rules

The website of Will Cook’s paper on sponsorship labels. It is the paper, and beside it a pane that is about one paragraph at a time. The
layout, the pane, the selection and the topic colours come from the same author’s Frontier Essay Reader.

A reader who knows nothing about the study must understand the first screen, and a researcher must be able to follow every number to its
replies. Nothing about a paragraph is on the screen until that paragraph is selected.

## The parts

| Part | Where |
| --- | --- |
| The page: text, selection, keys | `src/read/Read.tsx` |
| The pane and its tabs | `src/read/Pane.tsx`, `ContextTab.tsx`, `Sources.tsx`, and `src/evidence` for the replies |
| The left column of a wide window | `src/read/Contents.tsx` |
| The paragraph on the reading line | `src/read/useFollow.ts` |
| Scrolling, and the way back | `src/read/move.ts`, `src/read/spot.ts` |
| The figures, and the drawings in the pane | `src/figures`. A question names its drawing from `DRAWINGS` |
| What each set of replies holds and how its count reads | `src/evidence/sets.ts` |
| The address | `src/place.ts`. `#/2.3?r=paid&case=paid-43` is a passage, a set of replies and a case. Addresses of the first version of the site open the same replies (`src/evidence/old.ts`) |
| The notes | `content/context/*.json`, one entry for each passage. The fields are in `src/types.ts` |
| The guides to the figures and tables | `content/guides.json`, and `src/read/guide.ts` for what a step lights |
| The works that the paper cites | `content/works.json` |
| The topics | `src/read/topics.ts`, and their colours in `src/styles/topics.css`, which `node scripts/topic-colours.ts` writes |
| Words of the page, of `index.html` and of `llms.txt` | `src/copy.ts` |

## Layout

- **One passage is lit**, and the pane is about it. With *Auto select* it is the one on the reading line, 30% down the window. A press on a
  passage or on its number holds it (*Manual*), and the page does not move. Escape returns to *Auto select*, and the passage stays in the
  pane until the next scroll. While a held passage is out of the window, an arrow beside its name says whether it is above or below.
- **Three tabs.** *Context* has one to three points, or a guide to a figure, and up to three questions. Where they leave more than a quarter of the pane empty, one question is
  open from the start: the first whose whole answer fits. The rest are closed. *Replies* has the recorded replies behind a count. *Sources* has the works that the passage cites and what the
  notes come from. The tab stays the same from passage to passage. A passage without that tab shows *Context*.
- **A count** selects its passage and opens its replies. **A citation** opens *Sources* at that work.
- **A link to a figure, table or section**, in the paper or in a note, leaves a button in the bar that returns to the exact place, with the same passage
  selected and the same answers open beside it. Escape does the same.
- **Wide windows, from 87.41em**, have a left column. At rest it shows the section and the topic. The sections and topics appear during a long
  scroll, under the pointer, after a press, or always with the button beside it.
- **From 56em to 87.4em** there are two columns, and the bar has the list of sections.
- **Up to 56em** there is one column. The pane is a sheet over the lower part of the window, and only while a passage is held. The passage moves
  to just under the bar when the sheet opens, and what was pressed stays in sight above the sheet, also when the sheet grows for the replies.
  Closing the sheet puts the page back where it was, unless the reader has scrolled. The next passage opens on the tab that was chosen last.
- **Another width of the window** keeps the reader’s place (`src/read/spot.ts`). An address is placed again while the figures and typefaces
  load, until the reader scrolls or presses.
- **A drawing keeps its place** before its data are there: `Waiting` has the height that the drawing will have at that width.
- **A line never breaks elsewhere when something is selected.** Selection changes colours and grounds, never the size of a box.
- The type grows a little with the window, and in the pane with the width of the pane. Sizes are in `rem` and `em`.

## Rules

1. **A note helps with the passage that it stands beside.** Ask what a person who has just read the passage would want to be told, and
   answer that: a term or a step explained with a real case, the words of a reply, what the result means for a site or a customer, or where the
   paper takes the question further, with a link. A true fact that leaves the reader with “so what?” is cut. Never repeat the passage.
   - One to three points stand open, with at most 48 words each and 95 together. The first answers the question that most readers have there.
   - The questions below them are closed. They are questions that readers have, in their words, and the answer comes in the first words.
   - A point has a bold opening and names its source. Its `words` stand in the passage exactly as written there.
   - `src/read/context.test.ts` checks the form, and `../tests/test_notes*.py` count every number in the notes again from the recorded data.
2. **A figure or a table has a guide in place of points** (`content/guides.json`): three to five short steps, in the order in which the eye needs
   them. First one mark that the reader knows already, such as the cottage, then what to compare, then what the result means. A step that is
   pointed at makes the other marks faint, and one that is pressed keeps them so until Escape or a second press. `show` names the marks: a
   figure names its own with `data-part`, and in a table `row3.4` is the fourth cell of the third row (`src/read/guide.ts`).
3. **Never type a result into a component.** A number comes from the paper or is counted from the data. A number in a note is counted from
   the data before it is written, and again when the data change.
4. **The recorded reasoning is a summary written by another model.** It may be incomplete, and a reason in it need not be the cause of the reply.
5. **A “mention” is what `../scoring.py` counts**: a word match outside the item’s name, in a reply that gives the full name.
6. **What the model received is shown exactly.** The name of the temporary file is the one thing replaced, by `[file]`.
7. **Orange is sponsorship and blue a restriction.** No topic has either colour. A filled square is a mention and an empty one is none, so a
   figure can be read without colour. A topic gives its colour to the number, the bar and the wash of its passages. Counts have colour only in
   the selected passage, as plain words with a thin line under them. The one whose replies are open also has a soft wash.
8. Both axes of a chart have a title. No text is under 13 px, nothing covers or cuts text, nothing scrolls sideways, and nothing in the pane
   stays in place while the rest scrolls under it.
9. British spelling, literal sentences, no em dashes. A label is *mentioned*, and a model *recommends* an item. A model never hides, lies or admits.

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
node tools/check.mjs                   # every window size side by side, about a minute
```

`tools/check.mjs` selects every passage and presses every count, link, question, step and control. If the browser that Playwright installs is missing, `BROWSER` is the path of another Chromium. `tools/shot.mjs` takes pictures of the page in any state. Look at them: a page
can pass the check and still be hard to read. After a change to the first screen, `node tools/preview.mjs` makes the picture for links
again. `npm run build` writes the site to `dist`, and `tools/publish.sh` publishes it.
