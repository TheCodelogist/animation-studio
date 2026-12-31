# SCRIPT - How a canal lock lifts a boat

Format short, 80 words, 8 sentences. Planned 21.1 s at 3.8 w/s (22.9 s at 3.5, 19.5 s at 4.1). At the coaster voice pace (3.0 w/s, the gate's planning pace) it is 26.7 s, about 1.7 s over the 25 s target. Gate: OPEN (0 failed, 2 warnings: no failed obvious fix, opening not in "This X just Y" form).

## Locked narration (for TTS)

This dog is sleeping at the bottom of a lock.
Soon it will be about two metres higher.
The engine is off, and the lock has no pump.
So the owner turns a handle at the top end of the lock.
Water from the higher canal flows in, and the boat rises.
But the higher water pushes the top gates shut.
When both water levels are the same, the owner opens the gates.
The dog wakes, about two metres higher.

## Beat sheet

The times are at 3.0 w/s, the voice's pace. Re-time from words.json after voice.

| # | Role | Narration | Words | Planned start-end (s) | Literal visual (@t marks) | FACTS ids |
|---|---|---|---|---|---|---|
| 0 | hook | This dog is sleeping at the bottom of a lock. Soon it will be about two metres higher. | 18 | 0.0-6.0 | @0.0 A dog sleeps on a narrowboat roof at the bottom of a deep lock, with wet stone walls high above it and the gates shut at both ends (the frame-0 camera). | F2, F9 |
| 1 | problem | The engine is off, and the lock has no pump. | 10 | 6.0-9.3 | Close on the still engine at the back of the boat, then a slow pan along bare stone walls and wooden gates: no pump, no machine. | F4 |
| 2 | solution | So the owner turns a handle at the top end of the lock. | 13 | 9.3-13.7 | The owner stands on the lockside, seen from behind, and turns a handle at the upper end; a flat panel lifts under the water. | F1, F7 |
| 3 | mechanism | Water from the higher canal flows in, and the boat rises. | 11 | 13.7-17.3 | Side cut-away: water runs from the upper canal through the opening into the chamber, and the water line climbs the walls; the boat with the sleeping dog rises on it. | F3, F4, F7 |
| 4 | complication | But the higher water pushes the top gates shut. | 9 | 17.3-20.3 | Arrows on the upper side press the two top gates together, with the label SHOWN EXAGGERATED; the arrows shrink as the levels get closer. | F8 |
| 5 | solution | When both water levels are the same, the owner opens the gates. | 12 | 20.3-24.3 | The water inside and outside the top gates is level; the owner, on the lockside, pushes the long wooden beam and the gates swing open. | F5 |
| 6 | payoff | The dog wakes, about two metres higher. | 7 | 24.3-26.7 | REPLAY of beat 0, = frame 0 (bookend): the same camera, dog and roof, with one change: the dog lifts its head, level with the upper canal ahead. | F9 |

Bookend: the last shot matches frame 0, so on replay it cuts back to the dog asleep at the bottom.

## Term and words

- `term`: none. The word "lock" is said in sentence 1 because the hook needs a place.
- `allowed_words`: canal.

## Visual choices for the user (not decided here)

- Frame 0 shows a state (a sleeping dog), not an event; 5 of 6 personas flagged `no_event` on this hook. Option: start with the water already rising a little at 0.0 s.
- Arrows in beat 4: keep the SHOWN EXAGGERATED label, or use arrows with no label.
- The gate type: a pair of mitre gates (as in F8), or a single top gate (common on narrow locks, per the domain persona). The script says "gates".

## Title direction

The title must not give away that gravity or water does the lifting. Point it at the dog or the climb, not at the mechanism.
