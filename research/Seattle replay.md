# Would a different first stop help?

**237 of 390 simulated shifts placed more crates.** The other 153 tied. The cost at the middle speed was 1,178 more minutes of driving across all shifts, about three extra minutes per run. These estimates describe the simulation only.

## What comes from the real world

Seattle publishes [Emergency Food and Meals in Seattle and King County](https://data.seattle.gov/Community-and-Culture/Emergency-Food-and-Meals-Seattle-and-King-County/kkzf-ntnu) as public domain data. The [API](https://data.seattle.gov/resource/kkzf-ntnu.json?$limit=5000) returned 269 records on December 21, 2026, dated June 29. We kept rows marked open with type beginning “Food Bank”, an address containing “Seattle,” and both coordinates. Rounding to four decimals and deduplicating left 39 locations. Listed status does not establish current availability or permission to deliver.

[Food Rescue Hero](https://foodrescuehero.org/2024-a-year-of-food-rescue-hero-platform-updates/) already supports matching and multi-stop rescue. A [review of food rescue interventions](https://www.mdpi.com/2071-1050/11/23/6718) identifies coordination and logistics as challenges. This comparison asks a narrower question about stop order, with no claim of outperforming a deployed dispatch system.

## What the simulation adds

Use each point once as a hypothetical origin, take its four closest neighbors, and repeat with departure delays of zero through nine minutes. Distance uses the great-circle formula with an assumed 1.35 detour factor, divided by a constant speed and rounded up to whole minutes. The example's fictional receiving rules, loads, service times and closing times stay fixed in order of proximity. Both methods use the same allocator. Only the stop selection changes.

| Assumed speed | More crates | Ties | Fewer | Planned crates | Nearest first | Extra drive minutes |
| --- | --- | --- | --- | --- | --- | --- |
| 15 km/h | 195 | 195 | 0 | 8,824 | 7,620 | 1,670 |
| 25 km/h | 237 | 153 | 0 | 10,552 | 8,884 | 1,178 |
| 35 km/h | 228 | 162 | 0 | 11,308 | 9,492 | 1,029 |

## How to interpret the result

The 39 origins repeat across delays and speeds. These rows are correlated scenarios. A maximum-load optimizer can always consider the greedy route, so ties and driving costs matter. The model omits traffic, water crossings, availability changes, actual road networks and cold-chain constraints. The app's named stops are fictional. No real food was moved. A field test would need actual permitted donation records, partner acceptance windows, measured trip durations and confirmation of deliveries.

## Reproduce

From the project folder, run `node research/replay.mjs`. This reads the frozen coordinates in `research/seattle.json` and runs the same optimizer in a separate process. To check the data source again, run `python research/locations.py`. It preserves the old fixture if the city directory changes.
