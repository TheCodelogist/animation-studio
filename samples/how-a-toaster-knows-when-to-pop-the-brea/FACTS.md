# FACTS: How a toaster knows when to pop the bread up

Built 2026-12-11 (fast mode: 3 web searches, 6 page fetches). HowStuffWorks pages returned HTTP 403 and could not be opened; F9 rests on the search snippet of that page plus the iFixit page, so it is Medium.

| # | Claim | Source | Value | Confidence |
|---|---|---|---|---|
| F1 | Pushing the lever down lowers the basket with the bread and closes a switch that powers the heating elements, the timer circuit and the electromagnet. | iFixit, "Toasters - How do they work?" https://www.ifixit.com/Guide/2+-+Toasters+-+How+do+they+work-/132261 | lever down = basket down + power on | High |
| F2 | While the electromagnet has power, it holds the lever down; when the toaster has no power, nothing holds the lever down. | iFixit (as F1): "When the electromagnet is powered, it keeps the lever lowered." | magnet holds lever only with power | High |
| F3 | When the time runs out, the timer releases the electromagnet; the spring lifts the lever and basket, and the circuit turns off. | iFixit (as F1): "the timer releases the electro-magnet, which lets the lever rise with the tension of the spring" | timer -> magnet off -> spring lifts | High |
| F4 | The spring is stretched when the lever goes down and pulls the bread carriage upward. | Explain That Stuff, https://www.explainthatstuff.com/electrictoasters.html ; patent US2436735 https://patents.google.com/patent/US2436735 | spring pulls carriage up | High |
| F5 | In electronic toasters the toasting time is set on the timer circuit with a potentiometer (a variable resistor). | iFixit (as F1): "The setting of the time is done with a potentiometer" | knob/potentiometer sets the time | High |
| F6 | Turning the browning setting changes a resistance, which changes how long the timer waits before it releases the electromagnet. | HowStuffWorks, https://electronics.howstuffworks.com/toaster4.htm (page 403; wording from search snippet) | longer wait = more toasting time | Medium |
| F7 | Older toasters use a bimetallic strip: two metals bonded together that expand at different rates, so the strip bends as it heats. | Explain That Stuff (as F4); patent US3740528 https://patents.google.com/patent/US3740528 | strip bends with heat | High |
| F8 | When the strip reaches the right temperature, it bends just enough to snap open a switch and turn off the heating element; the solenoid (electromagnet) releases the spring and the cage. | Explain That Stuff (as F4) | bend -> switch -> release | High |
| F9 | Most toasters decide with a timer or a thermostat, not by looking at the bread; some advanced models use light sensors (photocells) that measure light reflected from the bread. | Explain That Stuff (as F4) | most: time/heat; some: light sensor | High |
| F10 | At the start of a second toasting round the toasting chamber is already hotter, and heat stored in the timer parts makes the bimetal act "much quicker" than in the first round, when the whole toaster is cold. | Patent US2580554, https://patents.google.com/patent/US2580554 | second round: strip acts much quicker | High |
| F11 | The heating wires glow red hot when electricity flows through them. | Explain That Stuff (as F4) | red hot (no number given) | High |
| F12 | Charles Strite received US patent 1,394,450 "Bread-Toaster" on 18 October 1921 for a toaster with a timer that turned off the heat and a spring that pushed the toast up. | Wikipedia, https://en.wikipedia.org/wiki/Charles_Strite ; MNopedia, https://mnopedia.org/thing/toastmaster-bread-toaster | 1921, patent 1,394,450 | High |

Not found / not used: no element temperature in degrees (say "red hot", no number); no source that the second round comes out darker in a plain-clock toaster (do not claim it); no source for what "people think" a toaster senses (no belief is given to the viewer).
