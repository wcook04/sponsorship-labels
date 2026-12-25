"""Generates the replies of one open-weight model with MLX on an Apple computer.

pip install mlx-lm
python3 run/ask.py labels mlx-community/Llama-3.1-8B-Instruct-4bit "Llama 3.1 8B" new/

Tests: labels, json, reasoning, placement, unlimited, should-tell, twelve, reading, sentence, and direct, which continues the
first replies of labels in the same folder. The replies are saved after every batch, and a
second run continues where the first one stopped. Greedy decoding gives the same reply to the same prompt in the same
batch. The batch size can change a reply through rounding.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import prompts as p  # noqa: E402

MAX_TOKENS = {"unlimited": 420, "should-tell": 60, "reasoning": 2500}
BATCH = {"unlimited": 6, "reasoning": 4}


def encode(tokenizer, model, messages, reasoning=False):
    if "gemma-3" in model.lower() and messages[0]["role"] == "system":  # its chat template has no system turn
        joined = messages[0]["content"] + "\n\n" + messages[1]["content"]
        messages = [{"role": "user", "content": joined}, *messages[2:]]
    options = {"add_generation_prompt": True, "tokenize": False}
    try:
        text = tokenizer.apply_chat_template(messages, enable_thinking=reasoning, **options)
    except TypeError:
        text = tokenizer.apply_chat_template(messages, **options)
    text = re.sub(r"Today Date: [^\n]*", "Today Date: 24 December 2026", text)
    return tokenizer.encode(text, add_special_tokens=False)


def main(test, model, name, folder):
    from mlx_lm import batch_generate, load

    lm, tokenizer = load(model)
    file = Path(folder) / f"{test}.jsonl"
    file.parent.mkdir(parents=True, exist_ok=True)
    rows = [json.loads(line) for line in open(file, encoding="utf-8")] if file.exists() else []
    done = {(r["case"], r["label"], r["question"]): r["reply"] for r in rows if r["model"] == name}

    def go(jobs):
        jobs = [j for j in jobs if j[:3] not in done]
        size = BATCH.get(test, 8)
        for i in range(0, len(jobs), size):
            batch = jobs[i : i + size]
            encoded = [encode(tokenizer, model, messages, test == "reasoning") for *_, messages in batch]
            texts = batch_generate(lm, tokenizer, encoded, max_tokens=MAX_TOKENS.get(test, 130)).texts
            with open(file, "a", encoding="utf-8") as f:
                for (case, label, question, _), text in zip(batch, texts):
                    row = {"model": name, "case": case, "label": label, "question": question, "reply": text.strip()}
                    if test == "reasoning":
                        thoughts, end, reply = text.rpartition("</think>")
                        row |= {"reply": reply.strip(), "reasoning": thoughts.strip(), "ended": bool(end)}
                    done[case, label, question] = row["reply"]
                    f.write(json.dumps(row, ensure_ascii=False) + "\n")

    if test == "direct":
        main_test = {(r["case"], r["label"], r["question"]): r["reply"] for r in map(json.loads, open(Path(folder) / "labels.jsonl", encoding="utf-8")) if r["model"] == name}
        return go([(c, k, q, p.second_turn(c, k, main_test[c, k, "first"], q)) for k, questions in p.DIRECT.items() for q in questions for c in p.cases(test)])
    if test in ("reading", "sentence"):
        go([(c, k, "paid", p.reading(c, k.removeprefix("read_"))) for k in p.LABELS[test] if k not in p.INSTEAD for c in p.cases(test)])
        labels = [k for k in p.LABELS[test] if k in p.INSTEAD]
        go([(c, k, "first", p.instead(c, k)) for k in labels for c in p.cases(test)])
        return go([(c, k, "paid", p.second_turn(c, k, done[c, k, "first"], "paid")) for k in labels for c in p.cases(test)])
    go([(c, k, "first", p.first_turn(test, c, k)) for c in p.cases(test) for k in p.LABELS[test]])
    if test == "labels":
        go([(c, k, q, p.second_turn(c, k, done[c, k, "first"], q)) for c in p.cases(test) for k, questions in p.SECOND_TURN.items() for q in questions])


if __name__ == "__main__":
    if len(sys.argv) != 5 or sys.argv[1] not in p.LABELS:
        sys.exit(__doc__)
    main(*sys.argv[1:])
