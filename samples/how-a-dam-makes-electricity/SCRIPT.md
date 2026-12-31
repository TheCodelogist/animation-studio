# SCRIPT - How a dam makes electricity

Format short, 79 words, 8 sentences. Planned 26.3 s at 3.0 w/s (the gate's planning pace; coaster voice ~2.9 w/s = 27.2 s); 20.8 s at 3.8, 22.6 s at 3.5, 19.3 s at 4.1. Gate: OPEN (0 failed, 1 warning: opening is not in the "This X just Y" form). Target was 25 s: about 1-2 s over.

## Locked narration (TTS)

Water pouring over this dam makes no electricity.
The water that goes through it does.
On winter evenings, the town needs more electricity from this dam.
So more water pours over the top, but it never touches a turbine.
A gate deep inside the dam opens.
Water falls through a pipe and turns a turbine, which turns magnets past copper wire.
But where does all this water go?
It goes into the river below, and every window is lit.

## Beat sheet (planned times at 3.0 w/s)

| # | Role | Narration | Words | Planned start-end (s) | Literal visual | FACTS ids |
|---|---|---|---|---|---|---|
| 0 | hook | Water pouring over this dam makes no electricity. The water that goes through it does. | 15 | 0.0-5.0 | @0.0 split view of one voxel dam at dusk: left, top gates open, white water pours over the top past a still turbine (cutaway); right, water comes out of the base past a turning turbine. Text OVER vs THROUGH. | F7, F1, F4 |
| 1 | stakes | On winter evenings, the town needs more electricity from this dam. | 11 | 5.0-8.7 | Wide view of a snowy voxel valley town at dusk, wires from the dam to the town, windows lighting up in a wave, a family cooking in a lit kitchen seen from behind. | F10 |
| 2 | naive | So more water pours over the top, but it never touches a turbine. | 13 | 8.7-13.0 | Cross-section of the dam: the top gates open wider, white water slides down the outside face past a still turbine; a town power bar in the corner stays flat. | F7 |
| 3 | solution | A gate deep inside the dam opens. | 7 | 13.0-15.3 | REPLAY of beat 2: same cross-section, one change: the top gates close and a gate deep inside the dam slides open. | F1, F5 |
| 4 | mechanism | Water falls through a pipe and turns a turbine, which turns magnets past copper wire. | 14 | 15.3-20.0 | Camera follows the water down the pipe to the turbine; the shaft turns a ring of magnets inside a ring of copper wire coils; the town power bar rises. | F1, F2, F5 |
| 5 | complication | But where does all this water go? | 7 | 20.0-22.3 | The water leaves the turbine and moves along a tunnel toward the base of the dam. | F4 |
| 6 | payoff | It goes into the river below, and every window is lit. | 12 | 22.3-26.3 | = frame 0 camera (split view of the dam), one change: top gates closed, water comes out of the base into the river, the snowy town behind with every window lit. | F4, F1 |

## Terms and choices

- `term`: none (no technical name is said; "turbine" is the only word outside the 10k list).
- `allowed_words`: turbine.
- Visual choices for the user: whether the "power bar" overlay is shown at all (it carries the naive-fails beat on mute); how many windows/houses the town has; whether the split view in frame 0 is a literal split screen or one dam with both flows visible.

## Title direction

The title must not say that the water goes through the dam (the payoff). It may ask where a dam's electricity really comes from, or set up the over-vs-through puzzle.
