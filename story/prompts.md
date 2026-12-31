# Prompts, schemas and templates (load on demand)

## Item formats (what the judge and personas see)

Every candidate is one plain string, so `pairs.py text` can use it as it is.

**Hook** (`hooks.json`, 10 strings):
```
On screen at 0.0 s: <one literal sentence: the subject, what has just happened, camera>
Narrator: "<spoken line>"
Text on screen: <1-4 words, or "none">
```

**Story frame pitch** (`frames.json`, 5-8 strings, 3-4 sentences, no hook wording, no title):
```
<the event, already happened, visible in frame 0>. <who/what it happens to and what is at stake>.
<the obvious fix or common belief, and how it visibly fails>. <the real mechanism, and the end
shot that returns to the first frame>.
```
Keep the full frame record in `frames_full.json` (same order): `{event, subject, stake, naive,
naive_fails_how, mechanism, payoff, bookend, replay, skeleton, category, facts: [ids]}`.

**First 10 seconds** (`openings.json`): the hook item above plus `Then: "<sentence 2> <sentence 3>"`
with a one-line `On screen:` for each. Name the source pair in `openings_map.json`
(`[{"hook": i, "frame": j}]`, same order).

**Full script** (`full.json`): the whole narration, one sentence per line, each line followed by
`  [on screen: ...]`.

## Visual planning

Show what the action makes visible. For example, “The latch lifts, exposing the spring underneath.”
Leave movement, lighting, camera and sound timing to the animator once the voice is ready.

## Diagnosis: 6 personas who only FLAG

One Workflow run, 6 agents. Personas, one each:
1. watches on mute, English is a second language;
2. engineer / domain expert;
3. teenager who swipes in under a second;
4. retiree, not technical;
5. sceptic who hates clickbait and fake drama;
6. 3D animator who has to build every shot (judges `not_filmable`).

Each gets FACTS.md, `hooks.json` and `frames.json` and returns (schema)
`{hooks: [{flags: [...], note: "one line"}], frames: [{flags: [...], note: "one line"}]}`, one entry
per item in order. Flags: `misleading`, `confusing`, `boring`, `no_event`, `not_filmable`, `not_relatable`, `news_like`; empty =
fine. They do not rank and do not say which is best. Count with `flags.py`.

Give them these definitions word for word:

- `misleading`, if any is true:
  1. **Not in the video:** it promises an event, outcome, person or depth the script and shots
     will not show (a "crash" hook for a video with no crash).
  2. **Wrong fact:** a number, date, name or cause that FACTS.md does not support.
  3. **Hedge removed:** it states as certain what FACTS.md marks "about", "assumed", "model" or
     "by some accounts".
  4. **Sole cause:** it credits one thing for what FACTS.md says had several causes.
  5. **Wrong claim attributed:** it puts a belief or words in someone's mouth ("engineers
     thought...") that no source records. "Many people think" needs a source too.
  6. **Picture mismatch:** the first frame suggests something false (an explosion for a pot that
     only sputters; a real-world accident that did not happen).
  7. **Wrong mechanism:** the physics is wrong even if it sounds right (steam "pulls"; air pushes).
     Flag it and say so: FACTS.md may need the fix too.
- `confusing`: you could not say in one sentence what happened or what the question is.
- `boring`: you would swipe before the end of the first sentence.
- `no_event`: frame 0 raises no question I want answered: nothing has happened, nothing looks odd, no race or claim is open; it is a statement, a setting or a lesson.
- `not_relatable`: nothing in it touches my own daily life - I have never been in this situation, used this
  thing, felt this worry or asked this question. For a HOOK also flag it when it does not unsettle me, make me
  curious or catch my interest in the first sentence (a lab demonstration with nothing at stake for anyone).
- `not_filmable`: it needs real footage, a real person's face, a brand, a crowd, fluids or damage
  that a realistic 3D scene of one object in one place cannot show convincingly in our pipeline
  (three.js, physically based materials, no photos or stock).
- `news_like`: a viewer could believe a simulated accident, failure or disaster really happened. This covers:
  - a failure told in news form with people involved, with no demonstration or simulation cue on screen or in the
    spoken line;
  - a real named place or person;
  - visible injury or distress.
  (YouTube YPP "realistic visuals tricking viewers into believing a ... disaster has occurred".)

## Judge workflow (no persona, no topic summary, both orders)

```js
export const meta = { name: 'story-tournament', description: 'Blind A/B judge over candidate openings and scripts', phases: [{ title: 'Judge' }] }
const S = { type: 'object', properties: { votes: { type: 'array', items: { type: 'object',
  properties: { pair: { type: 'integer' }, choice: { type: 'string', enum: ['A', 'B'] } }, required: ['pair', 'choice'] } } }, required: ['votes'] }
const ask = (q) => `Pair ${q.pair}:\n--- A ---\n${args.items[q.a]}\n--- B ---\n${args.items[q.b]}`
const who = `You are a typical viewer scrolling YouTube Shorts on your phone. Each item is a Short ` +
  `(${args.what}). For each pair, which one would you keep watching? `
const out = await parallel(args.batches.map((b, i) => () => agent(
  who + `Judge only what you see; there is no right answer to find. Answer A or B for every pair.\n\n` +
  b.map(ask).join('\n\n'), { label: `judge:${i + 1}`, phase: 'Judge', schema: S })))
return out.filter(Boolean).flatMap(o => o.votes)
```

`args`: `items` and `batches` straight from a `batches.json`, plus `what`:
- hooks: `"what is on screen at the start and what the narrator says first"`;
- frames: `"a short pitch of the story it tells"`;
- openings: `"its first ten seconds: picture and narration"`;
- full scripts: `"its whole narration, with what is on screen"`.

Save the returned list as `votes.json` next to `batches.json`.

## Fresh-eyes review (step 8): one agent that has seen nothing else

Give it only the narration text with the `[on screen: ...]` lines (no FACTS, no candidates, no
report). Ask, and ask for short plain answers:
1. In one sentence: what happens in this video?
2. What question did the first sentence make you want answered? When is it answered (sentence #)?
3. At which sentence would you most likely swipe away, and why?
4. Which sentence did you not understand on first listen (words, order, a number)?
5. Is anything said that the picture already shows (wasted words)?
6. Does the last shot feel like the first one again (would a replay loop feel seamless)?

## Fact-check agent (step 8): separate agent

Give it SCRIPT.md and FACTS.md. For every sentence return `{n, verdict: supported | hedge_missing |
unsupported | wrong, row: <FACTS id>, note}`. "Supported" means the cited row says it, with the
same condition ("about", "in a wide curve", "assumed"). Only words in the row's Claim or Value are a
hedge. Medium confidence is not one: a sourced Medium row is said plainly, and a warning in the notes
of FACTS.md does not change that. `hedge_missing` is only for a condition of the row that is left out
and changes the meaning. What simply happens in the scene (a tank fills, a driver waits), a question, a guess
that the next sentence rules out, and the plain consequence of a row ("without it the fuel keeps flowing") need
no row of their own: `supported`. Judge the spoken sentences only, not `loop` or `visual`. It may open the sources cited in FACTS.md (web) to check them; it may not add new
facts to the script. Any `unsupported` / `wrong` blocks delivery until fixed and re-gated.

## script.json (gate input) and SCRIPT.md

`script.json`: see the docstring of `gate.py`. `replay` is the index of the beat whose
setup is repeated with one change; the last beat must have `replay: 0` (bookend).

SCRIPT.md, in this order:
1. One line: format, words, planned duration at 3.8 w/s (and at 3.5 / 4.1), gate result.
2. The locked narration, one sentence per line (for TTS).
3. Beat sheet table: `# | Role | Narration | Words | Planned start-end (s) | Literal visual (@t marks) | FACTS ids`.
   Give the subject, physical action and reveal in the visual. Mark the replay shot ("REPLAY of
   beat 2: same setup, one change: ...") and the bookend shot ("= frame 0").
4. `term` and `allowed_words`, and any visual choice the user must make (never decided for them).
5. Title direction only: a title must not give away the payoff (the title skill picks it later).

## Report template (`story_panel/report.md`)

- Topic, format, date; order consistency of the judge.
- Removed candidates: item, flag counts, the persona notes that removed it.
- Rankings for hooks, frames, openings, full scripts: rank, strength, wins-losses, order
  consistency, picked-first share. Top-2 within 0.05 strength = tie, say so.
- What changed between the winning opening and the locked script, and why.
- Gate output (pasted), fresh-eyes answers, fact-check verdicts and fixes.
- Caveats: simulated judge; views depend on topic; nothing was tested on
  real viewers yet.

## Log line (`<video folder>/../story_log.jsonl`, one per video)

```json
{"video": "<folder>", "date": "YYYY-MM-DD", "format": "short", "hook": "<spoken line>", "hook_type": "event",
 "frame": "<pitch>", "runner_up_hooks": ["..."], "gate": "open",
 "studio": {"viewed_vs_swiped": null, "avg_view_duration_s": null, "retention_3s": null, "views_48h": null}}
```
