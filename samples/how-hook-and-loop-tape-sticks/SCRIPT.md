# SCRIPT - How hook and loop tape sticks

Format: short, 78 words, 8 sentences. Planned 26.0 s at the gate's 3.0 w/s, about 26.9 s with the coaster voice (2.9 w/s). For reference: 20.5 s at 3.8 w/s, 22.3 s at 3.5, 19.0 s at 4.1. Gate: **OPEN** (0 failed, 1 warning: no obvious fix shown failing). Target was 25 s, so this runs about 1-2 s long.

## Locked narration (for TTS)

This jacket strap just opened by itself.
Between its hooks, the strap is packed with lint.
The soft loops do not touch the hooks.
So you clean the hooks with a small brush.
Now the hooks can catch the soft loops again.
But in the washing machine, an open strap can fill with lint again.
So you close the strap before you wash the jacket.
Then less lint gets in, and the soft loops can reach the hooks.

## Beat sheet (times at 3.0 w/s; re-time from words.json after voice)

| # | Role | Narration | Words | Planned start-end (s) | Literal visual | FACTS ids |
|---|---|---|---|---|---|---|
| 0 | hook | This jacket strap just opened by itself. | 7 | 0.0-2.3 | @0.0 frame 0: a jacket sleeve on a chair, camera close on the cuff; the cuff strap slowly lifts open by itself, its hook side grey with lint. Text: WHY? | F11 |
| 1 | problem | Between its hooks, the strap is packed with lint. | 9 | 2.3-5.3 | A microscope circle opens on the hook side: grey lint fibres packed in the spaces between the hooks | F11 |
| 2 | problem | The soft loops do not touch the hooks. | 8 | 5.3-8.0 | Inside the circle, the soft loop side presses down and stops on top of the lint; no loop touches a hook | F3, F11 |
| 3 | solution | So you clean the hooks with a small brush. | 9 | 8.0-11.0 | A small brush moves along the hook side of the cuff; in the circle the lint comes away and the hooks stand free | F11 |
| 4 | mechanism | Now the hooks can catch the soft loops again. | 9 | 11.0-14.0 | **REPLAY of beat 2:** the same microscope circle, the loop side presses down; one change: no lint, so the hooks go into the loops and catch them | F3, F11 |
| 5 | complication | But in the washing machine, an open strap can fill with lint again. | 13 | 14.0-18.3 | The jacket turns in a washing machine with the cuff strap open; lint fibres drift onto the hook side | F11 |
| 6 | solution | So you close the strap before you wash the jacket. | 10 | 18.3-21.7 | Two hands press the cuff strap shut and put the jacket into the washing machine | F11 |
| 7 | payoff | Then less lint gets in, and the soft loops can reach the hooks. | 13 | 21.7-26.0 | **= frame 0:** the same jacket sleeve on the same chair, camera close on the cuff, the strap now closed and clean (bookend; on replay it lifts open again) | F3, F11 |

## Term, allowed words, open choices

- `term`: none. The word "hook and loop tape" is never said, because the gate allows the name only in the last sentence and the payoff sentence is the fact-checked one. Adding "This is hook-and-loop." as a name ending is a choice left to the user.
- `allowed_words`: lint, cuff.
- Visual choices for the user: the shape of the microscope circle (an inset, or full screen in the microscope style); whether a hand is visible in beat 3; whether the on-screen text in frame 0 is "WHY?" or none. The opening round's winner had "PRESS HARDER?", which was dropped along with the naive line.

## Title direction

The title must not give away lint as the cause. It should point at the strap that stopped holding, not the answer. The title skill picks it.
