#!/usr/bin/env python3
"""Rank candidates from pairwise votes (Bradley-Terry), and report how much order swayed the judge.

    python3 rank.py batches.json votes.json [--out ranking.json]

votes.json: [{"pair": k, "choice": "A" | "B"}, ...] (any order; missing pairs are skipped).
A vote for "A" means the item shown first/left won. If batches.json has "truth" (known
answers, to test the judge) it prints the judge's accuracy instead of a ranking. Each pair was asked in both orders, so a judge
that mostly answers "A" (or "B") regardless of content shows up as low order-consistency.
"""
import argparse
import json


def bradley_terry(n, wins, iters=500):
    """wins[i][j] = times i beat j. Returns strengths (sum 1), MM algorithm with a tiny prior."""
    p = [1.0 / n] * n
    for _ in range(iters):
        new = []
        for i in range(n):
            w = sum(wins[i]) + 0.1
            # prior only on pairs that actually met (calibration sets pair each item with one other)
            den = sum((wins[i][j] + wins[j][i] + 0.2) / (p[i] + p[j]) for j in range(n)
                      if j != i and wins[i][j] + wins[j][i] > 0)
            new.append(w / den if den else p[i])
        s = sum(new)
        p = [max(1e-12, x / s) for x in new]
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("batches")
    ap.add_argument("votes")
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    B = json.load(open(a.batches))
    items, qs = B["items"], {q["pair"]: q for b in B["batches"] for q in b}
    n = len(items)
    wins = [[0] * n for _ in range(n)]
    got, first, by_pair = 0, 0, {}
    votes = json.load(open(a.votes))
    for v in votes:
        v["pair"] = int(v.get("pair", -1))   # agents sometimes return "12"
    for v in votes:
        q = qs.get(v["pair"])
        c = str(v.get("choice", "")).strip().upper()[:1]
        if not q or c not in "AB":
            continue
        got += 1
        first += c == "A"
        w, l = (q["a"], q["b"]) if c == "A" else (q["b"], q["a"])
        wins[w][l] += 1
        by_pair.setdefault(tuple(sorted((q["a"], q["b"]))), []).append(w)
    p = bradley_terry(n, wins)
    order = sorted(range(n), key=lambda i: -p[i])
    agree = [len(set(ws)) == 1 for ws in by_pair.values() if len(ws) >= 2]
    rep = {
        "ranking": [{"item": items[i], "index": i, "strength": round(p[i], 4),
                     "wins": sum(wins[i]), "losses": sum(wins[j][i] for j in range(n))} for i in order],
        "votes": got, "expected": n * (n - 1),
        "picked_first_shown": round(first / got, 3) if got else None,
        "order_consistency": round(sum(agree) / len(agree), 3) if agree else None,
    }
    if "truth" in B:   # calibration set: share of votes for the higher-viewed one, and of pairs right in both orders
        T = B["truth"]
        vs = [v for v in votes if str(v["pair"]) in T and v["pair"] in qs]
        right = [str(v.get("choice", "")).strip().upper()[:1] == T[str(v["pair"])] for v in vs]
        both = {}
        for v, r in zip(vs, right):
            q = qs[v["pair"]]
            both.setdefault(tuple(sorted((q["a"], q["b"]))), []).append(r)
        rep["calibration"] = {"votes": len(vs), "accuracy": round(sum(right) / len(right), 3) if right else None,
                              "pairs_right_both_orders": round(sum(all(x) for x in both.values() if len(x) == 2) /
                                                               max(1, sum(len(x) == 2 for x in both.values())), 3)}
        rep.pop("ranking")
        rep["expected"] = len(T)   # calibration asks each pair twice, not every item against every item
    js = json.dumps(rep, indent=1, ensure_ascii=False)
    if a.out:
        open(a.out, "w").write(js)
    print(js)
    assert abs(sum(p) - 1) < 1e-6


if __name__ == "__main__":
    main()
