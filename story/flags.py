#!/usr/bin/env python3
"""Count persona flags in code and drop candidates by threshold (personas never vote).

    python3 flags.py diagnosis.json hooks  hooks.json  hooks_kept.json  --drop misleading=2 not_filmable=2
    python3 flags.py diagnosis.json frames frames.json frames_kept.json --drop misleading=2 not_filmable=2 no_event=3 not_relatable=3
    python3 flags.py --selftest

diagnosis.json: the persona agents' outputs, a list of {"<key>": [{"flags": [...], "note": "..."}, ...]}
(one entry per item, in item order). Writes the kept items (same order) to the output file and
prints, per item, the flag counts, kept/removed and why. Notes are kept for the report.
"""
import argparse
import json
import sys

FLAGS = ("misleading", "confusing", "boring", "no_event", "not_filmable", "not_relatable", "news_like")


def count(diagnosis, key, n):
    counts = [{f: 0 for f in FLAGS} for _ in range(n)]
    notes = [[] for _ in range(n)]
    for persona in diagnosis:
        entries = (persona or {}).get(key) or []
        for i, e in enumerate(entries[:n]):
            for f in set(e.get("flags") or []):   # one persona counts once per flag
                if f in counts[i]:
                    counts[i][f] += 1
            if e.get("note"):
                notes[i].append(e["note"])
    return counts, notes


def decide(counts, drop):
    return [[f"{f} x{c[f]}" for f, k in drop.items() if c[f] >= k] for c in counts]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("diagnosis", nargs="?")
    ap.add_argument("key", nargs="?")
    ap.add_argument("items", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--drop", nargs="*", default=["misleading=2", "not_filmable=2", "news_like=2"])
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        D = [{"hooks": [{"flags": ["misleading", "misleading"]}, {"flags": ["boring"]}]},
             {"hooks": [{"flags": ["misleading"], "note": "says 'exploded', it only cracked"}, {"flags": []}]},
             {"hooks": [{"flags": []}]}, None]
        c, notes = count(D, "hooks", 2)
        assert c[0]["misleading"] == 2 and c[1]["boring"] == 1 and notes[0] == ["says 'exploded', it only cracked"]
        assert decide(c, {"misleading": 2}) == [["misleading x2"], []]
        return print("selftest ok")
    if not a.out:
        sys.exit(__doc__)
    drop = {k: int(v) for k, v in (x.split("=") for x in a.drop)}
    assert set(drop) <= set(FLAGS), f"unknown flag in --drop: {set(drop) - set(FLAGS)}"
    items = json.load(open(a.items))
    diagnosis = json.load(open(a.diagnosis))
    short = [len((p or {}).get(a.key) or []) for p in diagnosis]
    if any(s != len(items) for s in short):
        print(f"WARNING: persona answers have {short} entries for {len(items)} items; missing ones count as no flag")
    counts, notes = count(diagnosis, a.key, len(items))
    why = decide(counts, drop)
    kept = [it for it, w in zip(items, why) if not w]
    json.dump(kept, open(a.out, "w"), indent=1, ensure_ascii=False)
    for i, (it, c, w, nt) in enumerate(zip(items, counts, why, notes)):
        label = it if isinstance(it, str) else json.dumps(it, ensure_ascii=False)
        print(f"{i:2d} {'REMOVED (' + ', '.join(w) + ')' if w else 'kept'} | "
              f"{' '.join(f'{f}={c[f]}' for f in FLAGS if c[f]) or 'no flags'} | {label[:70]}")
        for n in nt:
            print(f"     - {n}")
    print(f"{len(kept)}/{len(items)} kept -> {a.out}")


if __name__ == "__main__":
    main()
