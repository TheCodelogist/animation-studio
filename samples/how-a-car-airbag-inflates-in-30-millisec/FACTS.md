# FACTS - How a car airbag inflates in 30 milliseconds

Built 2026-12-11 (fast mode: 6 web searches). Timing figures differ between sources (about 20-50 ms);
the script must say "about" for every millisecond number. Sources not opened directly (HTTP 403):
nhtsa.gov/vehicle-safety/air-bags, howstuffworks airbag1.htm - their rows rely on search-result quotes and are marked so.

| # | Claim | Source | Value | Confidence |
|---|---|---|---|---|
| F1 | From the moment the sensor detects the crash to a fully inflated bag takes about 30 milliseconds (0.03 s). Other sources give about 20-50 ms; always say "about". | Scientific American, "How do air bags work?" https://www.scientificamerican.com/article/how-do-air-bags-work/ ; patent US 6,986,529 (full inflation ~20 ms) https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6986529 | about 30 ms | Medium |
| F2 | The bag inflates "faster than the blink of an eye" / "less than 1/20th of a second". | Transport Canada, "How air bags work" https://tc.canada.ca/en/road-transportation/publications/air-bag-deactivation/how-air-bags-work ; NHTSA air bags page https://www.nhtsa.gov/vehicle-safety/air-bags (quoted via search, page returned 403) | < 1/20 s | High |
| F3 | A human eye blink lasts about 100-400 ms (typical spontaneous blink about 100-150 ms). | Harvard BioNumbers ID 100706 https://bionumbers.hms.harvard.edu/bionumber.aspx?id=100706 | about 0.1-0.4 s | High |
| F4 | A crash sensor (an accelerometer) sends a signal to the airbag control unit; the control unit's program decides whether the crash meets the criteria to deploy and then fires the airbag. | Clemson University CVEL, "Airbag deployment" https://cecas.clemson.edu/cvel/auto/systems/airbag_deployment.html | - | High |
| F5 | The sensor's electric signal sets off a small igniter charge; its heat starts the gas-making chemical breaking down. | Scientific American (as F1) | - | High |
| F6 | Classic inflators: a solid chemical, sodium azide, breaks down into sodium and nitrogen gas (2 NaN3 -> 2 Na + 3 N2). So a small amount of solid becomes a large volume of gas. | Scientific American (as F1) | - | High |
| F7 | Sodium azide was widely phased out in the 1990s; most frontal airbags now use other solids (e.g. guanidine nitrate) that work the same way: solid -> gas. Script must not name sodium azide as today's chemical. | PBS, "How do airbags work?" https://www.pbs.org/video/how-do-airbags-work-dk8ixs ; Wikipedia "Airbag" https://en.wikipedia.org/wiki/Airbag | - | Medium |
| F8 | The bag is a thin nylon fabric folded into the steering wheel or dashboard (newer cars also in seats and doors). | HowStuffWorks "How Airbags Work" https://auto.howstuffworks.com/airbag.htm (quoted via search, page returned 403) | - | Medium |
| F9 | The bag fills with harmless nitrogen gas. | Transport Canada (as F2) | - | High |
| F10 | Air bags have vents, so they deflate immediately after absorbing the energy of the person moving into them. | Transport Canada (as F2) | - | High |
| F11 | In a crash the occupant keeps moving forward after the car stops and may reach the bag about 40 ms after the collision starts - after it is full. One design's value; say "about" or no number. | Patent US 6,789,818 "Variable time venting algorithm" https://patents.google.com/patent/US6789818 | about 40 ms | Medium |
| F12 | The white cloud after a deployment is mostly powder (cornstarch or talc that lubricates the folded bag) and combustion residue, not fire; owner manuals call it normal and non-toxic (may irritate skin and eyes). | Ford owner manual, "How does the airbag supplemental restraint system work?" https://www.manualslib.com/manual/806143/Ford-2005-F250.html?page=111 ; NHTSA/safercar archive https://webarchive.library.unt.edu/web/20120915093035/http://www.safercar.gov/Vehicle+Shoppers/Air+Bags/Air+Bag+Deployment | - | High |
| F13 | Airbags deploy only in a severe (moderate-to-severe frontal) crash, not in small bumps. | Transport Canada (as F2): "a sensor detects a severe front-end crash" | - | High |

Not used / not found: a sourced bag speed (200 mph appears only on GEICO/Clemson, 100+ mph in a govinfo document - conflicting, dropped); a sourced number for how long a hand pump or stored air would take (no "pump" number may be spoken); how the wheel cover opens (show it, do not narrate it).
