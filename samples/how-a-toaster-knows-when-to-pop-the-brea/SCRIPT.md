# SCRIPT: How a toaster knows when to pop the bread up

Format short (9:16, clay-diorama). 71 words, 8 sentences. Planned duration: about 24.5 s at the target voice pace of 2.9 w/s; 18.7 s at 3.8 w/s (20.3 s at 3.5, 17.3 s at 4.1). Gate: OPEN (0 failed, 0 warnings, 31 passed).

## Locked narration (TTS)

This toaster just refused to hold the bread down.
So the child holds the lever down by hand.
But when the hand lifts, a hidden spring pulls the bread up.
With the plug in, the lever stays down.
A magnet holds it there, but only with power.
But then what makes the lever rise?
A timer waits, then cuts the power to the magnet.
And the spring pulls the toast up.

## Beat sheet (times at 2.9 w/s; re-time from words.json after the voice)

| # | Role | Narration | Words | Planned start-end (s) | Literal visual (@t marks) | FACTS ids |
|---|---|---|---|---|---|---|
| 0 | hook | This toaster just refused to hold the bread down. | 9 | 0.0-3.1 | @0.0 Kitchen counter, mid shot from behind a child: a hand pushes the toaster lever down; @0.6 the lever springs straight back up with the raw bread. The plug lies on the counter at the edge of the frame, not lit. Text: WON'T STAY DOWN | F2 |
| 1 | naive | So the child holds the lever down by hand. | 9 | 3.1-6.2 | REPLAY of beat 0: same setup and camera, one change: the child's hand presses the lever to the bottom and stays on it | F1 |
| 2 | problem | But when the hand lifts, a hidden spring pulls the bread up. | 12 | 6.2-10.3 | @6.4 The hand lifts away; @7.5 the toaster side becomes see-through: a stretched spring pulls the bread carriage and the lever up | F2, F4 |
| 3 | solution | With the plug in, the lever stays down. | 8 | 10.3-13.1 | @10.3 The child's hand pushes the plug into the wall socket; @11.5 REPLAY of beat 0: same push, same camera, one change: the plug is in, and the lever stays at the bottom | F1, F2 |
| 4 | mechanism | A magnet holds it there, but only with power. | 9 | 13.1-16.2 | See-through side: a small magnet at the bottom glows blue and holds the metal plate of the lever; the wires begin to glow red | F2, F11 |
| 5 | complication | But then what makes the lever rise? | 7 | 16.2-18.6 | Close view: the slices turn golden in the red glow, the lever still at the bottom | F3 |
| 6 | mechanism | A timer waits, then cuts the power to the magnet. | 10 | 18.6-22.1 | See-through side: a ring of light on a small timer box beside the magnet fills up; @21.0 the magnet's blue glow goes out | F3, F5 |
| 7 | payoff | And the spring pulls the toast up. | 7 | 22.1-24.5 | BOOKEND (= frame 0): same camera as frame 0, one change: plugged in. The lever rises and the golden toast rises with it in front of the child; cut back to the push of frame 0 for the loop | F3, F4 |

## Term, allowed words, open visual choices

- `term`: none (the thing is never named; "electromagnet" is said as "magnet").
- `allowed_words`: toaster, toast, lever.
- Choices for the user (not decided here):
  - **The plug in frame 0.** It is a fair clue for viewers watching on mute (the 3D-animator and sceptic personas asked for it to be readable), but a fresh viewer guessed the answer from it. It is planned at the edge of the frame and not lit; you could hide it fully or make it clear instead.
  - **The on-screen text WON'T STAY DOWN** repeats the spoken hook (fresh-eyes point 5). Keep it for viewers on mute, or drop it.
  - **The inside view.** It is either a see-through side panel or a cut-open side.
  - **The magnet's blue glow and the timer's ring of light** are explanatory signs, not real parts you can see. If you want the video to say so, add a small label such as "shown simplified".
  - **The child.** It is a figure seen from behind, about school age (no face close-ups).

## Title direction

The title must not say "plug", "magnet" or "timer". Point at the moment instead (the lever that will not stay down, or how a toaster knows the toast is done). The title skill picks the final title.
