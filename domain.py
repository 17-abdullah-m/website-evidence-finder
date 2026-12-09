"""Search supplied page excerpts and return sentences with their source paths."""


def decide(d):
    import re
    terms = set(re.findall(r"\w+", d["query"].casefold()))
    hits = []
    for path, body in d["pages"].items():
        for sentence in re.split(r"(?<=[.!?])\s+", body):
            overlap = terms.intersection(re.findall(r"\w+", sentence.casefold()))
            if overlap:
                hits.append((len(overlap), path, sentence))
    return [{"source": p, "quote": s} for _, p, s in sorted(hits, reverse=True)[:3]]
