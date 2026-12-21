# Cratewise · Devpost draft

[Working demo](https://vinhbin.github.io/cratewise/) / [Source](https://github.com/vinhbin/cratewise)

One van, four pantries, 30 crates. See which stop has to come first, how late the driver can leave and what changes if a pantry closes.

## Inspiration

The closest pantry is six minutes away. Another kitchen closes in seventeen, and it is the only place that takes the blueberries. Which one gets the first call?

[Food Rescue Hero](https://foodrescuehero.org/2024-a-year-of-food-rescue-hero-platform-updates/) describes the challenge of finding nearby partners open and able to accept a specific donation. Existing platforms already match food and support multiple stops. Cratewise explores how to make the tradeoff behind a particular order visible and reusable by other websites.

## What happens

Edit a van load, change receiving limits and compare routes. In this example the nearest-first route places 22 crates. Starting with the kitchen places all 30 and adds 13 minutes of driving. The driver sheet shows how to split the load and what remains unplaced.

A dispatcher agent delegates to a route analyst and a capacity analyst. The browser can find the last feasible departure or remove every pantry one at a time and measure the consequences. Each call is inspectable. The dispatcher decides whether to apply a change.

## How it works

The browser runs a published Neuro SAN graph. Site actions couple stop-order search and maximum flow allocation. The same graph supports a local rule-based policy for two tests and optional model chat. A confirmation protects chat-driven changes. Another site can query the public example through a read-only action bridge without reading this tab's edited shift.

## What was tested

At an assumed 25 km/h, best coverage placed more crates in 237 of 390 scenarios built around 39 [public Seattle locations](https://data.seattle.gov/Community-and-Culture/Emergency-Food-and-Meals-Seattle-and-King-County/kkzf-ntnu). The rest tied. That required 1,178 extra driving minutes in total. The coordinates are real. The constraints, food, service durations and driving estimates are simulated. Results change with speed. No operational benefit or superiority over existing rescue platforms has been measured.

An independent oracle matched the optimizer on 96 tiny instances. The organizer's Stage 1 checker passed on the hosted demo using scripted browser interactions on December 21, 2026. Live provider behavior remains unverified. A useful next trial would compare historical dispatch decisions with verified receiving windows and drive times.

## Entrant checklist

- [Challenge](https://cognizant-agenticweb.devpost.com/) and [rules](https://cognizant-agenticweb.devpost.com/rules) checked December 21, 2026. Deadline January 11, 2027 at 16:00 UTC, 10 AM US Central. Keep unrestricted free public access through January 18, 2027 at 5 PM Pacific.
- Confirm majority age, residence, team authority, employment, conflicts and eligibility under sections 3 and 4. Employee entrants have a separate prize. One prize maximum. Eligibility is unverified.
- New prototype developed during the entry period with substantial AI assistance for the concept, implementation, tests, visuals and copy. Review actual personal creative contribution, ownership, third-party rights and proposed license before any declaration. Resolve authorship questions with organizers. Do not claim solely human development.
- The public HTTPS site is live. Registration, final review, public YouTube upload and submission remain pending. Use the [human demonstration outline](DEMO.md) and at least one [screenshot](evidence/desk-1440.png). Demonstrate in English within two minutes, using your own voice. Avoid unauthorized marks, music and third-party material.
- Otari is configured as the default visitor provider. No account or live service was used in testing. If using Otari for the entry, provide the actual account email and genuine issue and improvement feedback in the relevant fields. Clarify any ambiguity with the organizer. Never invent usage, feedback or links.
- Stage one is conformance. Stage two weights implementation, design, impact and idea equally. Implementation breaks ties first. Link the reusable solver and test harness after authorized release.
