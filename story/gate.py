#!/usr/bin/env python3
"""Gate for an explainer-Short narration script. Exit 1 with plain reasons if anything fails.

    python3 gate.py story_panel/script.json --facts FACTS.md [--words words.json]
    python3 gate.py --selftest

script.json:
  {"format": "short" | "long",
   "method": "<id from methods.json; default standard>",
   "answer_words": ["words that give the answer away; not said before the method's answer beat (all methods but standard)"],
   "loop": "how the last frame returns to frame 0 (bookend)",
   "term": "the thing's name, said only in the last sentence (optional)",
   "allowed_words": ["topic words shown on screen that are not in the 10k list (max 6 short, 10 long)"],
   "beats": [{"role": "hook", "text": "This X just Y.", "visual": "literal frame",
              "facts": ["F1"], "replay": null | <index of the beat whose setup is replayed>}, ...]}

Limits: "short" is a short of 21-37 s, "long" a build-up story of 50-55 s.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
ROLES = ("hook", "flip", "stakes", "naive", "problem", "complication", "solution", "mechanism",
         "escalation", "payoff", "name", "aside")
FAILS = ("naive", "problem", "complication")
METHODS = {m["id"]: m for m in json.load(open(os.path.join(HERE, "methods.json")))["methods"]}
ALL_ROLES = tuple(dict.fromkeys(ROLES + tuple(r for m in METHODS.values() for r in m["roles"])))
FORMATS = {
    "short": dict(words=(62, 114), sentences=(6, 11), hook=17, longest=24, seconds=(21, 37), solution_at=0.25, max_rare=6),
    "long": dict(words=(163, 244), sentences=(13, 21), hook=24, longest=28, seconds=(50, 76), solution_at=0.10, max_rare=10),
}
CAP = 55.0                   # a short is never longer than 55 s
PACE = (2.7, 4.1)            # words per second a voice may have
PLAN_PACE = 3.0              # a calm narrator reads about 2.9-3.2 w/s
NUM_WORDS = {w: str(i) for i, w in enumerate(
    "zero _ two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
    "sixteen seventeen eighteen nineteen twenty".split()) if w != "_"}
NUM_WORDS.update(thirty="30", forty="40", fifty="50", sixty="60", seventy="70", eighty="80", ninety="90",
                 hundred="100", thousand="1000", million="1000000", billion="1000000000", half="0.5")


def sentences(text):
    return [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s]


def numbers(text):
    """Digits and number words in a text, as digit strings ("twelve-story" -> "12", "1,200" -> "1200").
    shortcut: "two hundred" gives {"2", "100"}, not "200"; write such numbers as digits in FACTS.md and script."""
    t = text.lower().replace(",", "")
    out = set(re.findall(r"\d+(?:\.\d+)?", t))
    out |= {NUM_WORDS[w] for w in re.findall(r"[a-z]+", t) if w in NUM_WORDS}
    return out


def load_common():
    return set(open(os.path.join(DATA, "english_10k.txt")).read().split())


def rare_words(texts, common, allowed=()):
    allowed = {w.lower() for w in allowed}

    def known(w):
        forms = [w, w[:-1] if w.endswith("s") else w, w[:-2] if w.endswith(("es", "ed")) else w,
                 w[:-1] if w.endswith("d") else w, w[:-3] if w.endswith("ing") else w,
                 w[:-3] + "e" if w.endswith("ing") else w, w[:-3] + "y" if w.endswith(("ies", "ier")) else w,
                 w[:-2] if w.endswith(("ly", "er")) else w, w[:-1] if w.endswith("r") else w,
                 w[:-3] if w.endswith("est") else w]
        return any(f in common or f in allowed for f in forms)
    return sorted({w for t in texts for w in re.findall(r"[a-z]+", re.sub(r"'[a-z]+", "", t.lower())) if not known(w)})


def parse_facts(path):
    """FACTS.md table rows -> {id: {"text": whole row, "source": str, "confidence": str}}.
    Needs a header row with columns named like '#', 'Source', 'Confidence'; the id is the first cell."""
    rows, head = {}, None
    for line in open(path, encoding="utf-8"):
        if not line.lstrip().startswith("|"):
            head = None if not line.strip() else head
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if set("".join(cells)) <= set("-: "):
            continue
        low = [c.lower() for c in cells]
        if head is None:
            head = low
            continue
        if not cells[0] or not re.fullmatch(r"[A-Za-z]?\d+[a-z]?", cells[0]):
            continue
        col = lambda name: next((cells[i] for i, h in enumerate(head) if name in h and i < len(cells)), "")
        rows[cells[0].upper().lstrip("F")] = {"text": line, "source": col("source"), "confidence": col("confidence")}
    return rows


def method_rules(m, texts, roles, rule):
    """A non-standard method's shape: its roles, required beats, the answer held back, its spoken questions, its ending."""
    bad = [r for r in roles if r not in m["roles"]]
    rule("roles", not bad, f"every beat has a role of method '{m['id']}': {', '.join(dict.fromkeys(m['roles']))} (bad: {bad or '-'})")
    rule("hook_first", roles[0] == "hook", "the first beat is the hook")
    miss = [r for r in m["required"] if r not in roles]
    rule("method_shape", not miss, f"method '{m['id']}' needs {', '.join(m['required'])} (missing: {miss or '-'})")
    ans = next((i for i, r in enumerate(roles) if r in m["answer"]), None)
    rule("answer_late", ans is not None and ans / len(roles) >= m["answer_at"],
         f"first answer beat ({'/'.join(m['answer'])}) at {'-' if ans is None else f'{ans / len(roles):.0%}'} of the beats (not before {m['answer_at']:.0%})")
    q = sum(s.rstrip().endswith("?") for t in texts for s in sentences(t))
    rule("questions", m.get("min_questions", 0) <= q <= m["questions"],
         f"{q} spoken question(s) (method '{m['id']}' allows {m.get('min_questions', 0)}-{m['questions']})")
    rule("ending", roles[-1] in m["ending"], f"the last beat is {' or '.join(m['ending'])}")
    if ans is not None:
        rule("open_loop", any(r in ("twist", "complication", "escalation", "problem", "question", "overtake", "turn") for r in roles[len(roles) // 3:]),
             "after the first third a turn re-opens the gap (twist / escalation / problem / question)", warn=True)
    return ans


def target_words(seconds):
    """Word range for a target length: -20 % / +10 % of it at the voice's 2.9 w/s, never past the cap at the slowest read."""
    return round(0.8 * seconds * 2.9), min(round(1.1 * seconds * 2.9), int(CAP * PACE[0]))


# "maybe" is left out: it opens a wrong guess that the video then rules out
VAGUE = re.compile(r"\b(may|might|likely|probably|possibly|perhaps|seems?|appears? to)\b")


def text_rules(fmt_name, texts, roles, rule, common, allowed, method, seconds=None):
    """The rules for the text and the order of the roles."""
    fmt = FORMATS[fmt_name]
    ss = [s for t in texts for s in sentences(t)]
    words = sum(len(s.split()) for s in ss)
    if seconds:   # the user asked for a length: the two formats leave 38-49 s impossible
        lo, hi = target_words(seconds)
        rule("words", lo <= words <= hi, f"{words} words (target {seconds} s: {lo}-{hi})")
    else:
        rule("words", fmt["words"][0] <= words <= fmt["words"][1], f"{words} words (range {fmt['words'][0]}-{fmt['words'][1]})")
    rule("sentences", fmt["sentences"][0] <= len(ss) <= fmt["sentences"][1],
         f"{len(ss)} sentences (range {fmt['sentences'][0]}-{fmt['sentences'][1]})")
    rule("opening", len(ss[0].split()) <= fmt["hook"], f"opening sentence {len(ss[0].split())} words (max {fmt['hook']})")
    lg = max(len(s.split()) for s in ss)
    rule("longest", lg <= fmt["longest"], f"longest sentence {lg} words (max {fmt['longest']})")
    worst = words / PACE[0]
    rule("cap", worst <= CAP, f"{worst:.0f} s at the slowest allowed read ({PACE[0]} w/s); cap {CAP:.0f} s")
    rare = rare_words(texts, common, allowed)
    rule("english", not rare, f"every word is in the 10k common list or allowed_words (not: {rare or '-'})")
    vague, most = [w for t in texts for w in VAGUE.findall(t)], 2 * -(-words // 100)
    rule("plain", len(vague) <= most, f"{len(vague)} vague words {vague or ''} (max {most}): say a sourced fact plainly, "
         "replace a claim that is not safe to say plainly")
    if method["id"] != "standard":
        return method_rules(method, texts, roles, rule)
    bad = [r for r in roles if r not in ROLES]
    rule("roles", not bad, f"every beat has a role from {', '.join(ROLES)} (bad: {bad or '-'})")
    if bad:
        return
    rule("hook_first", roles[0] == "hook", "the first beat is the hook")
    fix = next((i for i, r in enumerate(roles) if r == "solution"), None)
    rule("failure_first", fix is None or any(r in FAILS for r in roles[:fix]),
         "a failure (problem / naive fix / complication) comes before the first solution")
    rule("naive_fails", any(r == "naive" for r in roles[:fix if fix is not None else len(roles)]),
         "the obvious fix or misconception is shown failing before the real fix (preferred; allowed without when the topic has none)", warn=True)
    rule("mechanism", "mechanism" in roles or "solution" in roles, "the real mechanism or fix is in the script")
    rule("solution_late", fix is None or fix / len(roles) >= fmt["solution_at"],
         f"first solution at {0 if fix is None else fix / len(roles):.0%} of the beats (not before {fmt['solution_at']:.0%})")
    rule("ending", roles[-1] in ("payoff", "name", "aside"), "the last beat is the payoff, the name or a closing joke")
    rule("open_loop", fix is None or any(r in ("complication", "escalation", "problem") for r in roles[fix + 1:-1]),
         "after the fix a new question opens before the payoff (a 'But ...' complication)", warn=True)
    if fmt_name == "short":
        rule("name_last", "name" not in roles[:-1], "the name of the thing comes only in the last beat")


def check(script, facts_path=None, words_path=None, seconds=None):
    """-> [(level, rule, message)] with level FAIL | WARN | PASS."""
    out = []

    def rule(key, ok, text, warn=False):
        out.append(("PASS" if ok else ("WARN" if warn else "FAIL"), key, text))
    fmt_name = script.get("format")
    if fmt_name not in FORMATS:
        rule("format", False, "format must be 'short' or 'long'")
        return out
    beats = script.get("beats") or []
    if not beats:
        rule("beats", False, "no beats")
        return out
    texts = [b.get("text", "") for b in beats]
    roles = [b.get("role") for b in beats]
    allowed = script.get("allowed_words", [])
    cap = FORMATS[fmt_name]["max_rare"]
    rule("allowed_words", len(allowed) <= cap, f"allowed_words has {len(allowed)} (max {cap}; not an escape hatch)")
    mid = script.get("method") or "standard"
    if mid not in METHODS:
        rule("method", False, f"unknown method '{mid}' (methods.json: {', '.join(METHODS)})")
        return out
    standard = mid == "standard"
    ans = text_rules(fmt_name, texts, roles, rule, load_common(), allowed, METHODS[mid], seconds)
    if not standard:
        aw = [w.lower() for w in script.get("answer_words") or [] if w.strip()]
        early = [(i, w) for i, t in enumerate(texts[:ans if ans is not None else len(texts)]) for w in aw
                 if re.search(rf"\b{re.escape(w)}", t.lower())]
        rule("answer_hidden", bool(aw) and not early, f"answer_words {aw or '(none given)'} not said before the answer beat (early: {early or '-'})")
    words = sum(len(t.split()) for t in texts)
    fmt = FORMATS[fmt_name]
    rule("planned_time", True, f"planned {words / PLAN_PACE:.1f} s at {PLAN_PACE} w/s")

    # ---- story shape that only a declared script has
    hook = beats[0]
    rule("event_frame0", len(hook.get("visual", "")) >= 15, "the hook's visual says what is on screen at 0.0 s (the event)")
    first = sentences(texts[0])[0] if texts[0] else ""
    rule("event_form", not standard or bool(re.match(r"(this|that|these|a|an|the)\b", first, re.I)) and re.search(r"\bjust\b", first, re.I) is not None,
         "opening is in the event form 'This X just Y'", warn=True)
    no_vis = [i for i, b in enumerate(beats) if len(b.get("visual", "")) < 15]
    rule("visuals", not no_vis, f"every beat has a literal visual (missing: {no_vis or '-'})")
    reps = [i for i, b in enumerate(beats) if isinstance(b.get("replay"), int) and 0 <= b["replay"] < i]
    rule("replay", bool(reps), "a setup is replayed with one change (replay=<beat index>)", warn=True)
    rule("bookend", len(script.get("loop", "")) >= 10 and beats[-1].get("replay") == 0,
         "loop: script.loop says how the last frame returns to frame 0, and the last beat has replay=0")
    term = (script.get("term") or "").lower().strip()
    if term:
        early = [i for i, t in enumerate(texts[:-1]) if term in t.lower()]
        rule("term_last", not early and term in texts[-1].lower(), f"'{term}' is said only in the last beat (early: {early or '-'})")

    # ---- facts: nothing unsourced
    if not facts_path or not os.path.exists(facts_path):
        rule("facts", False, "FACTS.md not given or missing (--facts)")
    else:
        F = parse_facts(facts_path)
        rule("facts_table", bool(F), f"{len(F)} fact rows read from {os.path.basename(facts_path)}")
        for i, b in enumerate(beats):
            ids = [str(x).upper().lstrip("F") for x in b.get("facts", [])]
            if b.get("role") == "aside" and not ids:
                continue
            missing = [x for x in ids if x not in F]
            rows = [F[x] for x in ids if x in F]
            unsourced = [x for x in ids if x in F and not F[x]["source"]]
            weak = [x for x in ids if x in F and re.search(r"\b(low|unverified|unknown)\b", F[x]["confidence"], re.I)]
            have = set().union(*[numbers(r["text"]) for r in rows]) if rows else set()
            loose = sorted(numbers(b.get("text", "")) - have)
            ok = bool(ids) and not missing and not unsourced and not weak and not loose
            rule("facts", ok, f"beat {i} cites {ids or 'nothing'}"
                 + (f"; unknown ids {missing}" if missing else "") + (f"; no source {unsourced}" if unsourced else "")
                 + (f"; low confidence {weak}" if weak else "") + (f"; numbers not in its FACTS rows: {loose}" if loose else ""))

    # ---- after the voice exists
    if words_path:
        W = json.load(open(words_path))
        dur = W[-1]["end"] - W[0]["start"]
        pace = len(W) / dur
        rule("duration", dur <= CAP, f"voice {dur:.1f} s (cap {CAP:.0f} s)")
        rule("pace", PACE[0] <= pace <= PACE[1], f"pace {pace:.2f} w/s (range {PACE[0]}-{PACE[1]})")
        rule("duration_range", fmt["seconds"][0] <= dur <= fmt["seconds"][1],
             f"usual range for this format {fmt['seconds'][0]}-{fmt['seconds'][1]} s", warn=True)
        rule("words_match", len(W) == words, f"words.json has {len(W)} words, script {words}", warn=True)
    return out


def report(results):
    for level, key, text in results:
        print(f"{level:4s} | {key:14s} | {text}")
    failed = [r for r in results if r[0] == "FAIL"]
    print(f"\n{'GATE CLOSED' if failed else 'GATE OPEN'}: {len(failed)} failed, "
          f"{sum(r[0] == 'WARN' for r in results)} warnings, {sum(r[0] == 'PASS' for r in results)} passed")
    return not failed


def selftest():
    import tempfile
    d = tempfile.mkdtemp()
    facts = os.path.join(d, "FACTS.md")
    open(facts, "w").write("| # | Claim | Source | Value | Confidence |\n|---|---|---|---|---|\n"
                           "| F1 | a crane can tip | https://example.org/osha | tips before the cable breaks | High |\n"
                           "| F2 | limit pin | https://example.org/maker | releases at 110 percent of the rated load | Medium |\n"
                           "| F3 | guess | | 5 tons | Low |\n| 4 | plain id | https://example.org | 7 | High |\n")
    F = parse_facts(facts)
    assert set(F) == {"1", "2", "3", "4"} and F["2"]["source"].startswith("https") and F["3"]["confidence"] == "Low", F
    assert numbers("A twelve-story block, 1,200 tons and 3.5 m") == {"12", "1200", "3.5"}
    good = {"format": "short", "loop": "the crane lifts the same load again, as in frame 0", "term": "load limiter", "allowed_words": ["crane"],
            "beats": [
                {"role": "hook", "text": "This crane just dropped its whole load on purpose.", "visual": "crane on a site, load falling, frame 0", "facts": ["F1"]},
                {"role": "stakes", "text": "A crane that lifts too much can tip over before the cable breaks.", "visual": "same crane leaning, wheels lifting", "facts": ["F1"]},
                {"role": "naive", "text": "A heavier base only moves the limit a little further out.", "visual": "blocks added to the base, crane still tips", "facts": ["F1"], "replay": 1},
                {"role": "problem", "text": "And the driver can't feel how much the hook is pulling.", "visual": "close on the driver in the cab, load swinging", "facts": ["F1"]},
                {"role": "solution", "text": "So the hook itself measures the pull, all through the lift.", "visual": "cutaway of the hook block, a pin inside", "facts": ["F2"]},
                {"role": "mechanism", "text": "Past 110 percent of the safe load, a pin lets go and the load slides down slowly.", "visual": "pin releases, load slides on a short rope", "facts": ["F2"]},
                {"role": "payoff", "text": "The crane stays standing, and the load lands softly on the ground.", "visual": "crane upright, load resting on the ground", "facts": ["F1"], "replay": 0},
                {"role": "name", "text": "This is a load limiter.", "visual": "same wide shot as frame 0, crane lifting again", "facts": ["F2"], "replay": 0}]}
    res = check(good, facts)
    assert not [r for r in res if r[0] == "FAIL"], [r for r in res if r[0] == "FAIL"]
    bad = json.loads(json.dumps(good))
    bad["beats"][0]["role"] = "payoff"
    bad["beats"][2]["role"] = "solution"
    bad["beats"][5]["text"] = "Past 120 percent of the safe load, a pin lets go."
    bad["beats"][3]["facts"] = ["F3"]
    bad["beats"][1]["text"] = "We call it a load limiter, and it is quite something."
    failed = {(k, m[:30]) for lv, k, m in check(bad, facts) if lv == "FAIL"}
    keys = {k for k, _ in failed}
    assert {"hook_first", "failure_first", "facts", "term_last"} <= keys, failed
    assert any("120" in m for lv, k, m in check(bad, facts) if k == "facts" and lv == "FAIL")
    assert any("low confidence" in m for lv, k, m in check(bad, facts) if k == "facts" and lv == "FAIL")
    assert rare_words(["We dropped the zzqqx on purpose."], load_common()) == ["zzqqx"]
    vague = json.loads(json.dumps(good))
    vague["beats"][1]["text"] = "A crane that lifts too much may likely tip over, and the cable seems to hold."
    assert "plain" in {k for lv, k, m in check(vague, facts) if lv == "FAIL"}
    # a method script: its own roles, the answer held back, one question allowed
    race = {"format": "short", "method": "race", "loop": "the counter runs back to the first year, as in frame 0", "answer_words": ["crane"], "allowed_words": ["crane"],
            "beats": [{"role": "hook", "text": "In this race, the old stone tower leads for many years, far ahead of the others.", "visual": "bar chart, one bar far ahead, frame 0", "facts": ["F1"]},
                      {"role": "contender", "text": "Then a new glass tower joins the race at the very bottom of the list.", "visual": "a short bar slides in at the bottom", "facts": ["F1"]},
                      {"role": "lead", "text": "It climbs past the others, one by one, a little more every year.", "visual": "the short bar passes two bars", "facts": ["F1"]},
                      {"role": "overtake", "text": "But can it pass the leader?", "visual": "two bars side by side, almost equal", "facts": ["F1"]},
                      {"role": "twist", "text": "But a third tower jumps ahead of both of them in a single year.", "visual": "a new bar shoots to the top", "facts": ["F1"]},
                      {"role": "winner", "text": "The tall crane tower wins, and it stays far ahead of all the rest.", "visual": "the top bar flashes, number one badge", "facts": ["F1"]},
                      {"role": "payoff", "text": "And the race starts again.", "visual": "the year counter runs back, same chart as frame 0", "facts": ["F1"], "replay": 0}]}
    res = check(race, facts)
    assert not [r for r in res if r[0] == "FAIL"], [r for r in res if r[0] == "FAIL"]
    early = json.loads(json.dumps(race))
    early["beats"][1]["text"] = "Then a crane tower joins at the bottom?"
    early["beats"][4]["role"] = "naive"
    keys = {k for lv, k, m in check(early, facts) if lv == "FAIL"}
    assert {"answer_hidden", "questions", "roles"} <= keys, keys
    assert {k for lv, k, m in check(dict(race, method="nope"), facts) if lv == "FAIL"} == {"method"}
    assert target_words(25) == (58, 80) and target_words(55) == (128, 148), (target_words(25), target_words(55))
    print("selftest ok")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Gate for an explainer-Short script (see the module docstring).")
    ap.add_argument("script", nargs="?")
    ap.add_argument("--facts")
    ap.add_argument("--words")
    ap.add_argument("--seconds", type=float, help="target length; the word range follows it instead of the format's")
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        sys.exit(selftest())
    if not a.script:
        sys.exit(__doc__)
    sys.exit(0 if report(check(json.load(open(a.script)), a.facts, a.words, a.seconds)) else 1)
