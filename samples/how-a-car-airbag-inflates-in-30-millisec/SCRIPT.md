# SCRIPT - How a car airbag inflates in 30 milliseconds

Format: short | 84 words, 7 sentences | planned ~29.0 s at 2.9 w/s (the voice), 22.1 s at 3.8 w/s (24.0 s at 3.5, 20.5 s at 4.1) | gate: OPEN (0 failed, 2 warnings) | target was 25 s / ~73 words: about 4 s over.

## Locked narration (for TTS)

The gas in this airbag was a solid a moment ago.
When the car crashes, the driver keeps moving toward the wheel.
So a sensor detects the crash and starts a tiny burn.
Its heat changes a solid into gas, and the bag fills in about 30 milliseconds.
But the driver can reach the full bag at about 40 milliseconds.
Small holes allow the gas to escape, so the bag becomes soft.
The driver stops against gas that was a solid a moment ago.

## Beat sheet (planned times at 2.9 w/s; re-time from words.json after voice)

| # | Role | Narration | Words | Planned start-end (s) | Literal visual (@t marks) | FACTS ids |
|---|---|---|---|---|---|---|
| 0 | hook | The gas in this airbag was a solid a moment ago. | 11 | 0.0-3.8 | @0.0 FRAME 0: side view of the cabin, slow motion; the car has stopped at a barrier (front end out of frame, no crumpling shown); the driver (Rocketbox figure, profile, calm) still moving forward; the white bag already full; a cutaway of the steering wheel shows a small, used-up canister. Text: SIMULATION | F6, F7 |
| 1 | problem | When the car crashes, the driver keeps moving toward the wheel. | 11 | 3.8-7.6 | REPLAY of beat 0: same setup, one change: rewound to the moment the car touches the barrier; the wheel is still closed; the driver's body slides forward toward it in slow motion | F11, F13 |
| 2 | solution | So a sensor detects the crash and starts a tiny burn. | 11 | 7.6-11.4 | Cutaway under the car floor: a small sensor box flashes, a line of light runs along a wire to the steering wheel, a small flame starts inside the canister | F4, F5, F13 |
| 3 | mechanism | Its heat changes a solid into gas, and the bag fills in about 30 milliseconds. | 15 | 11.4-16.6 | Cutaway of the canister: solid pellets turn to gas; the bag unfolds out of the wheel; counter runs 0 to "~30 ms" | F1, F5, F6, F7, F8, F9 |
| 4 | complication | But the driver can reach the full bag at about 40 milliseconds. | 12 | 16.6-20.7 | Side view, slow motion: the driver's chest and head move toward the full, round bag; counter reads "~40 ms" | F11 |
| 5 | solution | Small holes allow the gas to escape, so the bag becomes soft. | 12 | 20.7-24.8 | Close view of the bag's side: puffs of gas leave two small holes as the driver presses in; the bag sinks softly | F10 |
| 6 | payoff | The driver stops against gas that was a solid a moment ago. | 12 | 24.8-29.0 | BOOKEND (= frame 0): same slow-motion side view, driver at rest against the bag, cutaway canister used up, white powder drifting | F6, F7, F10, F12 |

## Term, allowed words, open choices

- term: none (no technical name is said).
- allowed_words: airbag, milliseconds, sensor.
- Visual choices for you (not decided here):
  - Whether to cut words to reach 25 s. The likely cut is "toward the wheel" in beat 1 or "small" in beat 5. A cut means re-gating.
  - Whether to show the counters at all. Any counter must carry "~", because the 30 ms (from sensor detection, F1) and 40 ms (from collision start, F11) use different start points.
  - How much white powder to show in the bookend.
  - The camera framing that keeps the car's front end out of frame.

## Title direction

The title must not give away "solid to gas" or the vents. It should point at the speed or the race between the bag and the driver.
