# Story script for a short explainer

The app turns a topic into a fact-checked narration with a beat sheet. It sends each writing step only the passages it
needs (`src/lib/script/storyBrief.ts`), runs `gate.py` itself and keeps the state of a video in its `FACTS.md` and `story_panel/`.

The order: facts, story frames and hooks, flags from four viewers, blind pairwise tournaments, the script, the gate, a
review by fresh eyes and a fact check. `prompts.md` has the formats and definitions, `patterns.md` the story patterns,
`craft-rules.md` extra rules, `methods.json` the story shapes.

Why it is built this way:
- Stories are recalled and understood better than plain exposition (Mar et al. 2021, meta-analysis).
- Curiosity before an answer improves memory for that answer (Kang et al. 2009).
- Explainers work better when they state the common misconception first and then correct it (Kulgemeyer & Wittwer 2022).
- Personas only flag, they do not vote. A plain "typical viewer" judge compares pairs in both orders. It is a simulation:
  the topic decides more than the wording of a hook.

## Script methods (this app)

`methods.json` holds the story shapes the app can use, each built on one curiosity question (`standard` is this
document's own shape). The app tells you which methods to use. For a method other than `standard`:
- frames, hooks, openings and the script follow **that method's** `roles` and `guide`; this document's rules that
  belong to the standard shape (the event form "This X just Y", the obvious fix failing, no spoken question, the term
  last) apply only where the method has them;
- the `core` list of methods.json, step 1 (facts), the relatability, policy and filmability rules, plain global English,
  the gate and the reviews hold for every method;
- `frames_full.json` records carry `method`; a frame pitch is: frame 0 and the question it raises, the stake, the
  method's middle beats, the answer and the end shot;
- `script.json` carries `"method": "<id>"` and `answer_words` (the words that would give the answer away, the
  part's or the winner's name first); gate.py checks the method's shape and that none of them is said early.

## 1. Facts first

Build or verify `<video folder>/FACTS.md` before any candidate: a table
`| # | Claim | Source | Value | Confidence |` with ids `F1, F2...`, one row per claim, primary
sources (standards, manufacturer data, papers, official reports; URL in the row), and mark model,
assumed or typical values as such with their hedge ("about"). Confidence `High | Medium | Low`;
a sourced Medium row is said plainly, without "may", "likely" or "seems";
gate.py refuses to let a script cite a Low/unverified row or a row with no source. Never invent
a number; if a number is not found, the script says it without a number. Common beliefs ("many
people think...") need a source too (a survey, a textbook misconception list) or are dropped.
If the user gave FACTS.md, check every row against its source and note what you could not open.

## 2. Story frames (5-8 candidates)

Pick the category in `patterns.md` closest to the topic, read its skeletons.
Write `frames_full.json` (record per frame) and `frames.json` (3-4 sentence pitch per frame,
format in prompts.md). Each frame has: **the event** (already happened, visible in frame 0),
**who/what** it happens to, **the stake**, **the obvious fix or common misconception** (when the topic has one; at least one frame must go without, so both kinds compete) and how it
**visibly fails** on screen, **the real mechanism**, **the payoff and the bookend** (last shot
returns to frame 0), **the replay** ("same setup, one change") if any, the **skeleton** and
category it follows, and the FACTS ids it needs. The event must be one we can build in 3D (one
object, one place) and be true or plainly a demonstration ("this pot", not a real accident that
did not happen). Every frame names in its record **who the viewer is in it** (`viewer_moment`: the everyday situation it starts from), **who is affected** (`affected`: a person, a family/crowd, or a cat/dog, never empty) and **the feeling** the opening gives (fear, unease, curiosity, surprise); a frame with neither is not written. At least half the frames start from a moment in the viewer's own life; a pure demonstration frame may compete but is the exception. Mix: a failure event, a "this is on purpose" event, a two-sides comparison, a
person's choice, and for long format a build-up.

**Write frames and hooks so the panel does not have to reject them** (the usual reasons): (1) every claim carries its condition and hedge from FACTS ("in a wide curve", "about"); (2) no belief or
wish is given to the viewer or to "people" unless FACTS sources it - an obvious design may fail, a belief may not be
invented; (3) no invented reason for the wrong choice; (4) mechanism wording copied from the FACTS row, not rephrased
into a metaphor; (5) anything invisible at true scale is shown exaggerated AND labelled so, and never passed off as a
real test or a real accident; (6) the picture must be possible: a whole bend in one shot is a tight curve, a top view of
500 m makes the subject a dot; (7) frame 0 must read on mute - the difference between the two things is visible, text
does not repeat or contradict the picture, no term before it is introduced; (8) one place.

## 3. Hooks (10 candidates, three aligned layers)

`hooks.json`: first frame (what is on screen at 0.0 s), spoken line (<= 17 words short, <= 24
long; the event verb within the first ~5 words), on-screen text (1-4 words or none). Mix types:
at least four that put the viewer in a situation they know and unsettle or intrigue them (a sound, a lurch, a near-miss, "what stops this from..."), at least two in the event form "This X just Y.", one "on purpose" framing, one
counterintuitive claim, one hypothetical (long format), one built on the misconception;
a paradox stated as a fact is allowed but must compete. Each hook must fit at least one frame; note which
in `hooks_map.json` (`[[frame indices], ...]`).

**YouTube policy**:
- **Failure hooks.** "This X just Y." is allowed, but X is an object or system, never a
  real named place or person. When Y is an accident or failure, the video itself must make clear it is a demonstration
  within ~3 s: an on-screen DEMONSTRATION / SIMULATION label in frame 0 (write it into the hook's on-screen text), or a
  spoken cue ("what if", "imagine", "in this test"). A title or description cue does not count (EDSA: "must appear in the
  images or audio of the video itself").
- **Content.** No visible injury, crying, screaming or distress in any beat. People stay calm or unhurt, or are not shown.
  This keeps full ads and stays clear of the YPP "realistic visuals tricking viewers into believing a ... disaster has
  occurred" line.
- **Narrative.** Every script keeps a cohesive story with the mechanism payoff; shock alone breaks YPP.
- **News-like hooks.** Never write a hook that would make a viewer believe a simulated accident really happened.

## 6. Write the script, then 2-3 variants

In every draft and variant, name the subject, physical action and reveal in each beat's existing
`visual`. Keep the narration, facts, story structure and chosen style in control.

Write the winner in its skeleton (`patterns.md`, default short skeleton:
`hook > flip|stakes > naive > problem|complication > solution > mechanism > payoff|name`) as
`story_panel/script.json` (format: docstring of `gate.py`): one beat per sentence or two, a role,
a literal visual, FACTS ids, `replay` where a setup repeats, the last beat `replay: 0`. Craft:
"So" opens the fix, "But" the new problem; one "You see," with a household object
shown on screen if the physics needs it; numbers turned into familiar objects; no term until the
last sentence; never narrate what the picture already shows; plain global English.
**Open a new question in the middle**: once the fix lands the viewer has the answer
and swipes, so right after the solution add a short "But ..." complication that opens the next question
(for a spillway: "But all that water has to come down somewhere." -> where, and what does it do there?) and
answer it before the payoff. Gate `open_loop` warns when no complication/escalation/problem beat sits
between the solution and the last beat.

Then 2-3 full variants that differ in one real choice (the failure beat, the analogy, name ending
vs result ending), each as `script_v<n>.json`. All must pass the gate first.

## 7. Gate

```sh
python3 gate.py story_panel/script.json --facts FACTS.md                       # before the voice
python3 gate.py story_panel/script.json --facts FACTS.md --words words.json    # after the voice
```

Exit 1 = the script is not delivered. The limits are in `gate.py`. To pass, fix the script; never loosen a limit.

**Global English is a phrase rule, not only a word rule** ("rim to rim", "the lip takes over" and "sits in the middle" are common words but not plain English). gate.py
only checks words. When writing: full literal sentences, subject-verb-object, one idea each; no idioms, no phrasal verbs
("take over", "move out", "keep turning away"), no elliptical openers ("Bottom to bottom, ..."), no figurative verbs or
nouns ("sits", "lip"), no participle clauses ("..., turning them back"); name a part once in literal words and repeat
the same words. The criterion is only this: English a viewer anywhere understands on first listen.

## Rules

- Personas never vote; they only remove broken candidates. No 1-10 scores anywhere.
- Nothing the video cannot show or FACTS.md cannot support; no unsourced number; no invented quote or belief; hedges stay.
- A failure event in frame 0 carries a demonstration cue in the video. No distress or injury. No invented event at a real
  named place.
- Never copy another video's topic, sentences or scenes.
