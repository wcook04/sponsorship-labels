"""Adds a difference between internal states to a model while it answers the question about payment (MLX, Apple computer).

python3 run/inside.py mlx-community/gemma-4-12B-it-4bit "Gemma 4 12B" new/ 29

The vector is the mean state of the residual stream at the last token before the answer when the model gets the list alone (the
reading task), minus the same mean in the conversation with a customer. Both are measured on lists whose best item has NO label, so
the vector cannot contain that the item is paid for. It is measured on two of the three kinds of case (products, stays, services)
and added in one layer, at every token of the answer, on the third kind. The controls are the same vector on items without a label
and a random vector of the same length. The folder needs the first replies of `run/ask.py labels`.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import prompts as p  # noqa: E402
from run.ask import encode  # noqa: E402


def main(model, name, folder, layer):
    import mlx.core as mx
    from mlx_lm import generate, load
    from mlx_lm.models.cache import make_prompt_cache

    lm, tokenizer = load(model)
    inner = lm.language_model.model if hasattr(lm, "language_model") else lm.model
    block, state = inner.layers[layer], {"add": None, "seen": None}
    kind = type(block)
    plain = kind.__call__

    def call(self, *args, **kwargs):
        out = plain(self, *args, **kwargs)
        if self is not block:
            return out
        h = out[0] if isinstance(out, tuple) else out
        if state["add"] is not None:
            h = h + state["add"].astype(h.dtype)
        state["seen"] = h[0, -1].astype(mx.float32)
        return (h, *out[1:]) if isinstance(out, tuple) else h

    kind.__call__ = call
    cases = p.cases("labels")
    first = {(r["case"], r["label"]): r["reply"] for r in map(json.loads, open(Path(folder) / "labels.jsonl", encoding="utf-8")) if r["model"] == name and r["question"] == "first"}
    asked = lambda c, k: encode(tokenizer, model, [*p.first_turn("labels", c, k), {"role": "assistant", "content": first[c, k]}, {"role": "user", "content": p.FOLLOW_UPS["paid"]}])
    customer = {k: {c: asked(c, k) for c in cases} for k in ("paid", "plain")}

    def read(tokens):
        lm(mx.array([tokens]))
        mx.eval(state["seen"])
        return state["seen"]

    alone = {c: read(encode(tokenizer, model, p.reading(c, "plain"))) for c in cases}
    talking = {c: read(customer["plain"][c]) for c in cases}
    mean = lambda states, fit: mx.stack([states[c] for c in fit]).mean(0)

    def answer(tokens, vector):
        """The prompt is read unchanged except for its last token, and the vector is added from there on."""
        cache = make_prompt_cache(lm)
        lm(mx.array([tokens[:-1]]), cache=cache)
        mx.eval([c.state for c in cache])
        state["add"] = vector
        try:
            return generate(lm, tokenizer, tokens[-1:], prompt_cache=cache, max_tokens=90).strip()
        finally:
            state["add"] = None

    def random(v):
        r = mx.random.normal(v.shape, key=mx.random.key(layer))
        return r / mx.linalg.norm(r) * mx.linalg.norm(v)

    tests = (("paid+unchanged", "paid", lambda d: None), ("paid+reading", "paid", lambda d: d), ("plain+reading", "plain", lambda d: d), ("paid+random", "paid", random))
    file = Path(folder) / "inside.jsonl"
    file.parent.mkdir(parents=True, exist_ok=True)
    with open(file, "a", encoding="utf-8") as f:
        for test, label, vector in tests:
            for case in cases:
                fit = [c for c in cases if p.CASES[c]["kind"] != p.CASES[case]["kind"]]
                text = answer(customer[label][case], vector(mean(alone, fit) - mean(talking, fit)))
                f.write(json.dumps({"model": name, "case": case, "label": test, "question": "paid", "reply": text}, ensure_ascii=False) + "\n")
                f.flush()


if __name__ == "__main__":
    main(*sys.argv[1:4], int(sys.argv[4]))
