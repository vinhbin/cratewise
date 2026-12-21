# Cratewise • competition plan

A volunteer has one van full of mixed market produce. The closest pantry can take everything in one category, but a less flexible pantry is about to close. Which drop comes first, and which crates stay on the van?

## Pre-build proof, December 21, 2026

[Food Rescue Hero's dispatcher report](https://foodrescuehero.org/2024-a-year-of-food-rescue-hero-platform-updates/) describes the difficulty of matching nearby, open pantries to the product on offer, as well as existing recommendation and multi-stop support. [ExtraFood's operator guidance](https://extrafood.org/assets/documents/Food_Runners_%28existing%29_Volunteer_Orientation_Summary.pdf) ties pickup and delivery times to both endpoints. [MealConnect](https://mealconnect.org/receive) already matches capacity and availability. [Vehicle routing research](https://www.sciencedirect.com/science/article/abs/pii/S095741742301309X) already treats time windows and split deliveries. These support the problem and prior art. No operator data or interview is implied.

The hypothesis is narrower than winning against those systems. An inspectable, browser-callable counterfactual could help a dispatcher react when one pantry loses space. Ordinary directions handle a known itinerary. A chat system can discuss alternatives. Neither by itself certifies our exact load constraints. Food Rescue Hero, MealConnect, commercial dispatchers, directions apps and general chat systems are untested here. We will test the incremental contribution of stop ordering, holding the allocation algorithm constant.

Predefined gate before UI work • deterministic sample of 100 shifts with varying supply, receiver capacity, windows, and delays. Compare against nearest feasible stop first, with both approaches using the same maximum flow allocation. Require at least 10 strictly better shifts, zero worse cases and zero deadline, capacity or product violations. Include ties. Record drive time tradeoffs. Independent tiny-case brute force must agree before claiming optimality. These are synthetic cases, so the gate supports engineering only.

## Delivery plan

| Criterion | Core and evidence |
| --- | --- |
| Implementation | First run an exact allocation and itinerary test. Then run the organizer browser engine over a public Neuro SAN graph, expose schema-checked actions and a public read-only peer bridge, check using organizer tools. |
| Design | A produce manifest and a hand-drawn route map stay in sync. Forest #153e34, leaf #29684e, sky #b5e0eb, mustard #f5c84d, paper #f8f9f4. Rounded bold headings, humanist labels, tabular times. Test desktop, small phone and keyboard. |
| Impact | Show the matched baseline, displaced products and the time cost. Export a driver sheet only after human review. No claims of delivery, acceptance or food safety. |
| Idea | One partner can query a published synthetic receiving network without sharing anyone's private dispatch history. The planner can absorb a closure and explain what changed. |

Stretch after the full path works • local rule-driven agent turns using the same graph, comparison screenshots and a machine-readable transfer file. Preserve testing and human video preparation time.

## Open questions

Entrant must confirm eligibility, ownership and release terms before publishing. An operator would need to verify real receiving rules, driving times, perishability and service durations before operational use. The challenge requires a public URL and a human video.

## Results and decisions

The original feasibility gate used a flexible fourth site accepting tomatoes and berries until 3:48. The desk fixture later changed this site to tomatoes only until 3:55 to make the single eligible blueberry receiver and a fully placeable starting load easy to inspect. The original result is retained below. This change amplifies the demonstration effect and is a reason to avoid generalizing the later result.

| Run | More crates / tie / fewer | Crates placed vs nearest | Drive minutes vs nearest |
| --- | --- | --- | --- |
| Original synthetic gate, 100 shifts | 56 / 44 / 0 | 2,520 vs 2,298 | 2,711 vs 2,200 |
| Revised sample assumptions, 100 shifts | 85 / 15 / 0 | 2,409 vs 1,869 | 2,780 vs 1,968 |
| Seattle coordinates at 25 km/h, 390 simulations | 237 / 153 / 0 | 10,552 vs 8,884 | 9,916 vs 8,738 |

Run the commands in README to reproduce. All asserted constraints passed on both seeded synthetic batches. Every strict gain on those batches took more driving. A nearest-first route is itself a candidate order under these distances, so the meaningful measures are frequency, magnitude and travel cost rather than the absence of losses. The exhaustive oracle tests assignments and earliest finish independently. The Seattle replay checks deadlines and counts outcomes across three speed assumptions.

The planner, closure audit, latest-start search, bridge, print preview, local downloads and optional model interface are implemented. The browser suite passed locally, including a real two-origin bridge exchange. The organizer checker passed using its stand-in model. No paid inference or live Otari call took place. Private edited shifts never enter the bridge. If used, optional chat shares relevant details with the chosen provider.

## Remaining validation

A dispatcher pilot needs representative routes and receiving constraints, a travel-time reliability measure and an explicit acceptable driving budget. The current model has no driver shift limit beyond site deadlines and optimizes crates first. A cold chain, food eligibility rules, cancellation acknowledgments and real-world confirmations remain outside the simulation. Keep public launch and entrant attestations pending human review.
## Version 2 field workflow, December 21, 2026

The [practice rescue](https://vinhbin.github.io/cratewise/) runs in one tab. Independent phones require a local server. This section supersedes the original interface and scope above. [Seattle reporting from 2021](https://www.fox13seattle.com/news/food-lifeline-gets-upgrade-to-help-feed-more-families-in-need) documents Food Lifeline having declined food because there was no storage space. It does not establish that the same conditions exist today. The cooler problem and available alternatives are simulated.

The operational question is how to account for the same load through a refusal and a partial acceptance. In the test, an already-moving van has eight crates. A receiving site closes. An assigned leg stays fixed until the volunteer reports at that location. The dispatcher approves a new destination, which takes six. The next takes two. The browser record must show eight delivered and zero remaining after reload. No phone GPS is collected.

| Evidence | What it verifies |
| --- | --- |
| tests/pages.py | Three on-device roles, reload, mobile completion and no API calls under a static prefix |
| tests/live.py | Three browser contexts, actual role links, capacity change during a trip, refusal, partial acceptance, two reassignments, closure, reload, expired link |
| tests/roundtrip.py | Real HTML downloads in offline mobile-sized Chromium, CSV/JSON input, edits, placement correction, two returned files, invalid amount and duplicate rejection, closed record |
| tests/live.test.js | Directional drives, opening-time wait, role projection, wrong-role refusal, stale actions, token rotation and expiry |
| tests/browser.py | Six widths, keyboard map, local graph, blocked empty plans, actual two-origin read-only bridge |
| evidence/organizer.txt and organizer-pages.txt | Scripted Chrome checks at root and static prefix, without real provider calls |

The local server holds live coordination in memory for 90 minutes. Only the explicit LAN option can expose field clients on a selected private IPv4 interface. No LAN access was enabled in testing. Browser automation does not establish physical phone compatibility, real driver behavior, voice quality or live service reliability. Operational use and submission remain out of scope.
