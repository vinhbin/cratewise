# Cratewise | Entry draft

[Practice rescue](https://vinhbin.github.io/cratewise/) · [Repository](https://github.com/vinhbin/cratewise)

Choose Start a practice rescue to use all three roles in one tab. Independent phone pairing is available through the local Node server.

A van arrives with eight crates of blueberries. The pantry cannot take them. Who can take the food before closing, and how do we know it got there?

## Why this happens

[Seattle Food Lifeline reported in 2021](https://www.fox13seattle.com/news/food-lifeline-gets-upgrade-to-help-feed-more-families-in-need) that insufficient storage had forced it to decline donations. That historical example motivates the scenario. It establishes neither current rejection rates nor the availability of a backup pantry. [Food Rescue Hero](https://foodrescuehero.org/2024-a-year-of-food-rescue-hero-platform-updates/) already supports matching and multiple drops. Cratewise focuses on the handoff after a plan changes.

## What the volunteer can do

A pantry updates its own receiving capacity. After parking, the volunteer reports a refusal or partial delivery. A dispatcher sees the remaining load and approves the next stop. No GPS tracking is required. In our fictional exercise, one recipient declines all eight crates, another takes six and a third takes the last two. Dispatch can reconcile each report against its assignment.

The private Node server pairs separate clients using expiring links. A standalone driver file and a return report also work without a connection. A browser planner accepts CSV and JSON, compares two routes, and tests closure and departure scenarios. The public Neuro SAN graph delegates these tests to specialists using a local policy or optional model chat. The public bridge always serves the example. A separate service coordinates the live run.

## What was tested

Three independent browser contexts completed a rejection, partial acceptance, second replan and final receipt. Offline tests opened two downloaded driver files and reconciled their reports. The organizer's scripted local checker passed. A live model, physical phones, operator pilots and production hosting remain unverified. Local HTTP requires a trusted environment.

A separate [Seattle replay](research/Seattle%20replay.md) used 39 actual coordinates with synthetic conditions. At an assumed 25 km/h the planner placed more crates in 237 of 390 simulations, tied in 153 and required 1,178 additional driving minutes in aggregate. These results do not measure field impact.

## Entrant checklist

- [Challenge](https://cognizant-agenticweb.devpost.com/) and [rules](https://cognizant-agenticweb.devpost.com/rules) checked December 21, 2026. Deadline January 11, 2027 at 16:00 UTC, 10 AM US Central. Keep unrestricted free public access through January 18, 2027 at 5 PM Pacific.
- Confirm majority age, residence, team authority, employment, conflicts and eligibility under sections 3 and 4. Employee entrants have a separate prize. One prize maximum. Eligibility is unverified.
- New prototype developed during the entry period with substantial AI assistance for the concept, implementation, tests, visuals and copy. Review actual personal creative contribution, ownership, third-party rights and proposed license before any declaration. Resolve authorship questions with organizers. Do not claim solely human development.
- Registration, human video recording, upload and submission remain pending. Review DEMO.md before recording.
- Otari is configured as the default visitor provider. No account or live service was used in testing. If using Otari for the entry, provide the actual account email and genuine issue and improvement feedback in the relevant fields. Clarify any ambiguity with the organizer. Never invent usage, feedback or links.
- Stage one is conformance. Stage two weights implementation, design, impact and idea equally. Implementation breaks ties first. Link the reusable solver and test harness after authorized release.
