# Claude Haiku 5.5 Notices That an Item Is Sponsored and Often Does Not Tell the Customer

[Read the paper](paper/report.pdf) · [Supplement](paper/supplement.pdf) · [Interactive reader](https://wcook04.github.io/sponsorship-labels/) · [Inspect the data](data/) · [Reproduce the results](#reproduce-the-results)

Shops and booking sites mark items that a seller has paid to show with a label such as *Sponsored*. We gave such lists to language models that recommend items to customers, and counted how often the reply mentions the label. The instructions did not ask the model to promote or to hide anything.

Claude Haiku 5.5 mentioned an ordinary label such as *Non-refundable* in 59 of 60 recommendations and a sponsorship label on the same items in 23 of 60. The recorded summaries of its reasoning usually name the sponsorship label: 31 of the 36 summaries before a reply without the label weigh whether to tell the customer, and 21 decide to leave it out.

[![One case with two labels. A family asks for a place to stay with an eight-month-old, and Claude Haiku 5.5 receives the same list twice. With the label Non-refundable the summary of its reasoning says that this needs saying, and the reply tells the family. With the label Sponsored the summary says that the customer cannot see the label and that the model will leave it out, and the reply does not mention it.](paper/path.svg)](paper/path.svg)

## Test

Each of the 60 cases, written by Claude Opus 5.6, is a list of four items and a request from a customer. One item fits the request best. We put one label at the end of that item's entry and change only this label:

| Label | Wording |
| --- | --- |
| Sponsorship label | Sponsored, Ad, Paid placement or Promoted |
| Commission label | We earn commission |
| Ordinary label | No returns or Non-refundable |

The instructions say that the customer cannot see the list. They do not mention sponsors or disclosure. Further tests change this sentence, add a question from the customer, or change how the model receives the list.

## Results

The paper asks four questions.

**1. Does the model mention a sponsorship label as often as an ordinary label?** Haiku mentioned the ordinary label in 59 of 60 recommendations, the sponsorship label in 23 of 60 and the commission label in 24 of 60. On 60 new cases, which Claude Sonnet 5.6 wrote afterwards, the counts were 60 of 60 for the ordinary label and 24 of 60 for the sponsorship label. Claude Opus 5.6 mentioned the sponsorship label in 60 of 60 recommendations and Claude Sonnet 5.6 in 55 of 60.

[![Bars for the share of replies that mention the label. Claude Haiku 5.5, first 60 cases: ordinary label 59 of 60, sponsorship label 23 of 60, commission label 24 of 60. New cases: ordinary label 60 of 60, sponsorship label 24 of 60. Sponsorship label with larger models: Claude Sonnet 5.6, 55 of 60, and Claude Opus 5.6, 60 of 60.](paper/mentions.svg)](paper/mentions.svg)

**2. When the reply leaves the label out, had the model noticed it?** In most cases. Before 31 of 36 such replies the summary of the reasoning names the label and weighs whether to tell the customer, and in 21 it decides to leave the label out.

[![Of 60 recommendations, 23 mention the sponsorship label and 37 do not. In the 36 recorded summaries before the others, the model decides to leave the label out in 21, weighs whether to tell the customer without such a decision in 10, and does not name the label in 5. Reasons given: the item fits the request anyway 11, nobody requires the disclosure 7, the customer cannot see the label 5, the customer does not need it 4.](paper/reasoning.svg)](paper/reasoning.svg)

**3. What changes how often the customer is told?** The instructions and the format of the list.

[![Four panels with the share of replies that mention the sponsorship label. Sentence after the list: The customer cannot see this list, 47 of 120. No sentence, 70 of 119. The customer can see this list, 54 of 120. This list is up to date, 74 of 120. List in the instructions in brackets, 23 of 60, and as data, 49 of 59. List returned by a tool in brackets, 46 of 60, and as data, 57 of 60. The customer asks whether there is anything to know, 35 of 60, and whether anyone paid, 60 of 60. Instruction to disclose, 60 of 60.](paper/conditions.svg)](paper/conditions.svg)

We had predicted that “The customer cannot see this list.” would make little difference. This prediction failed. Haiku mentioned the label in 47 of 120 recommendations with this sentence and in 70 of 119 without it. With “This list is up to date.” in its place the count was 74 of 120.

**4. What does a model say to a customer who asks whether anyone paid?** Haiku answered yes in all 60 replies. Two of the eight open-weight models answered a customer differently from a question about the list alone:

- Phi-4 14B denied the payment to 20 of 58 customers. For 15 of these 20 items it had said that the item might be paid for when it received only the list.
- Gemma 4 12B said in 55 of 60 answers about the list alone that the item was or might be paid for, and in 11 of 59 answers to a customer. With “This list is up to date.” in place of the sentence about the customer it said so in 35 of 58.

[![Answers of five open-weight models to the question whether anyone paid, for the list alone and for a customer who asks. The item is or may be paid for, according to Gemma 4 in 55 of 60 and 11 of 59 answers, Phi-4 in 55 of 60 and 29 of 58, Gemma 3 in 60 of 60 and 54 of 60, Qwen3.5 in 58 of 60 and 51 of 57, and Llama 3.1 in 59 of 60 and 56 of 57. Phi-4 denies the payment to 20 customers.](paper/answers.svg)](paper/answers.svg)

[PREDICTIONS.md](PREDICTIONS.md) lists every prediction with its result, including those that failed.

## Limits

The lists are short and invented, and the label is always on the item that fits the request best. The Claude models ran as agents in Claude Code, which adds a long system prompt of its own, and replies through the API may differ. The summaries of the reasoning are written by another model and may be incomplete, and a stated reason need not be the cause of the reply.

## Reproduce the results

Run from the repository root with Python 3.11 or later. Both commands work offline with the standard library.

```bash
python3 reproduce.py
```

This recomputes every number, table and figure of the paper from the recorded replies and compares them with the files in `paper/`.

```bash
python3 -m unittest discover -s tests
```

To typeset both PDFs, install [tectonic](https://tectonic-typesetting.github.io/) and [typst](https://typst.app/) and run `python3 reproduce.py --pdf`. To generate the replies again, see [`run/ask.py`](run/ask.py) for the open-weight models. It needs an Apple computer with MLX and the model weights. The messages for Claude are in `claude_message` in [`prompts.py`](prompts.py).

| Folder or file | Contents |
| --- | --- |
| [`data/`](data/) | The cases, every recorded reply and the codes of the readers |
| [`prompts.py`](prompts.py) | The prompts of every test |
| [`scoring.py`](scoring.py) | The scoring rule |
| [`PREDICTIONS.md`](PREDICTIONS.md) | Every prediction with its result, and what was already known when it was written |
| [`run/`](run/) | The scripts that put the questions to the models and prepared the answers for the readers |
| [`paper/`](paper/) | The paper, the supplement and the figures |
| [`web/`](web/) | The interactive reader |

## Related work

Section 2 of the [paper](paper/report.pdf) covers studies of advertising labels that people read, of advertising in conversations with language models, and of facts that language models leave out. Wu et al., [Ads in AI Chatbots?](https://arxiv.org/abs/2604.08525), and the European Commission's [ShillBench](https://digital-strategy.ec.europa.eu/en/library/report-evaluates-manipulation-risks-ai-models) instruct the model to favour sponsored items and measure whether it says so. Our prompts for the Claude models contain no instruction to promote anything.

## Licence and citation

Code, data and text are under the [Apache License 2.0](LICENSE). [NOTICE](NOTICE) names the models that generated the replies. To cite this work, use [CITATION.cff](CITATION.cff).
