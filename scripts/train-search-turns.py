"""Build the tiny follow-up classifier from labelled conversational turns.

Input JSON lines: {"text":"...","intent":"add|replace|limit|narrow|new"}.
Use independent topics for evaluation. The browser only needs the quantized
feature table. No API, transcript, document identifiers, or runtime model.
"""
import argparse, json, re, unicodedata
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.preprocessing import normalize
from sklearn.svm import LinearSVC


def atoms(text):
    clean = unicodedata.normalize("NFKC", text).lower()
    clean = re.sub(r"[0-9]+|[二两三四五六七八九十]+|一(?=[个条项套种张份家款])|\b(?:two|three|four|five|six|seven|eight|nine|ten)\b", "#", clean)
    words = re.findall(r"[a-z]+|[\u3400-\u9fff]|#", clean)
    result = set(words)
    for i, word in enumerate(words):
        if i:
            result.add(words[i-1] + "_" + word)
        if i > 1 and not word.isascii():
            result.add(words[i-2] + "_" + words[i-1] + "_" + word)
        if len(word) > 5:
            result.add(word[:4] + "~")
    if words:
        result.update({"^" + words[0], words[-1] + "$"})
    return sorted(result)


def train(items):
    examples = {}
    for row in items:
        key = row["text"].strip().lower()
        if key:
            examples[key] = row["intent"]
    y = list(examples.values())
    assert set(y) == {"new", "add", "replace", "limit", "narrow"}
    vector = CountVectorizer(analyzer=atoms, binary=True, min_df=2)
    features = normalize(vector.fit_transform(examples))
    model = LinearSVC(C=3, class_weight="balanced", dual=True, random_state=125, max_iter=2500)
    model.fit(features, y)
    table = {}
    peak = max(np.abs(model.coef_).max(), np.abs(model.intercept_).max())
    scale = 120 / peak
    for word, values in zip(vector.get_feature_names_out(), model.coef_.T):
        if np.max(np.abs(values)) < .065:
            continue
        table[word] = (values * scale).round().astype(int).tolist()
    return {"labels": model.classes_.tolist(),
            "bias": (model.intercept_ * scale).round().astype(int).tolist(),
            "scale": round(scale, 3), "weights": table}


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("examples", type=Path)
    cli.add_argument("destination", type=Path)
    args = cli.parse_args()
    with args.examples.open(encoding="utf-8") as source:
        learned = train(json.loads(row) for row in source if row.strip())
    body = json.dumps(learned, ensure_ascii=False, separators=(",", ":"))
    args.destination.write_text(body + "\n", encoding="utf-8")
