# SCRIPT: How big is a blue whale, really?

Format short | 78 words | planned 20.5 s at 3.8 w/s (22.3 s at 3.5, 19.0 s at 4.1; about 27 s with the ~2.9 w/s house voice) | gate OPEN (0 failed, 2 warnings: naive_fails, event_form)

## Locked narration (TTS)

Something just passed under your paddleboard, and it does not stop.
From above, you still do not see where it ends.
It is a blue whale, the largest animal on Earth.
An official basketball court is 28 meters long.
The biggest blue whales, in the Antarctic, grow to about 33.5 meters.
But that is only its length.
The biggest have a weight of about 150 metric tons.
Then the tail passes under your board, and it is gone.

## Beat sheet

| # | Role | Narration | Words | Planned start-end (s) | Literal visual (@t marks) | FACTS ids |
|---|---|---|---|---|---|---|
| 0 | hook | Something just passed under your paddleboard, and it does not stop. | 11 | 0.0-2.9 | @0.0 top view, camera fixed above a paddleboarder (seen from behind) on calm blue water; a dark shadow longer than the frame moves under the board, left to right. Text: TRUE SCALE MODEL. | F1 |
| 1 | problem | From above, you still do not see where it ends. | 10 | 2.9-5.5 | @2.9 the camera rises straight up; the shadow runs out of both sides of the frame; the board gets small. | F1 |
| 2 | solution | It is a blue whale, the largest animal on Earth. | 10 | 5.5-8.2 | @5.5 the water turns clear: a true-scale blue whale under the board; the board is a small dot near its back. | F1 |
| 3 | mechanism | An official basketball court is 28 meters long. The biggest blue whales, in the Antarctic, grow to about 33.5 meters. | 20 | 8.2-13.4 | @8.2 a court outline appears on the water beside the whale, label "28 m" along its side. @10.3 a second label "up to about 33.5 m" draws from nose to tail and ends past the court's far end. | F2, F4, F5 |
| 4 | complication | But that is only its length. The biggest have a weight of about 150 metric tons. | 16 | 13.4-17.6 | @13.4 the court outline fades. @15.0 a label "about 150 t" appears on the whale's side and stays. | F2 |
| 5 | payoff | Then the tail passes under your board, and it is gone. | 11 | 17.6-20.5 | = frame 0. REPLAY of beat 0: same top view and camera, one change: the tail leaves the frame, labels fade, the paddleboarder floats alone on calm blue water (loop back to 0.0). | F1 |

Replay shot: beat 5 replays beat 0 (same camera, the shadow now leaves instead of arriving). Bookend: beat 5 = frame 0.

## term and allowed_words

- term: none (no named mechanism; "blue whale" is said from beat 2 on).
- allowed_words: paddleboard, whale, whales, basketball, antarctic, metric.

Visual choices for the user (not decided here):
- How real the whale looks under the water (clear true-scale model vs. dark shadow with an outline).
- Whether the weight in beat 4 gets a picture comparison or only the "about 150 t" label (no FACTS row supports any object of that weight).
- Show "TRUE SCALE MODEL" for the whole video or only at 0.0 s.

## Title direction

Ask how long the shadow under a paddleboard is; do not say "blue whale", "33.5 m" or "longer than a court" in the title (that is the payoff).
