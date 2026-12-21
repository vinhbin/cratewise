# Cratewise

[Judge guide and evidence](https://vinhbin.github.io/cratewise/judge.html)

**A pantry closes while eight crates of blueberries are on the way. Who can take them now?**

Cratewise connects a volunteer, a receiving pantry and a dispatcher. The pantry changes its capacity. Once parked, the driver reports what actually came off the van. The dispatcher can send a new assignment and reconcile what remains.

[Practice rescue](https://vinhbin.github.io/cratewise/) · [Source](https://github.com/vinhbin/cratewise) · [Practice walkthrough](DEMO.md) · [Plan and evidence](PLAN.md) · [Seattle replay](research/Seattle%20replay.md) · [Entry draft](SUBMISSION.md)

## Try it in one tab

Open the practice rescue above and choose **Start a practice rescue**. Dispatch, pantry and volunteer share a single on-device session. Use the role tabs on a phone. You can reload this tab during the exercise. The session expires after 90 minutes. The static site never pairs other devices. Use fictional data on the hosted site.

## Start on this computer

Use Node 22+ in this folder. The QR dependency is recorded in the lockfile. On a fresh copy install it with `npm ci --ignore-scripts` first. No account, map API or AI key is needed for dispatch.

```sh
npm start
```

Open [Cratewise locally](http://127.0.0.1:4311/). Running `node server.js` also works. The default listener is loopback only.

## Walk through either version

1. **Start a practice rescue** opens a fictional Seattle case. Both phone panels are active clients. On a narrow screen switch roles at the top.
2. The pantry selects **We’re closed**. The moving van keeps its assignment until the volunteer reports the outcome at that stop. In the volunteer panel, once parked, check zero accepted, Closed and the actual completion time. Choose **Report from this stop**.
3. Dispatch sees a suggested alternate receiver. Choose **Send 8 to Eastside Co-op**. The volunteer confirms the load and departure. Try accepting six with **No room**. Send the remaining two to River House. Confirm the last drop.
4. Review the log. **End session** revokes links. Inspect the delivery record or download it. The exercise assumes availability and estimated drives. No actual delivery takes place.

[Initial case](evidence/live-start.png) · [Reassignment](evidence/live-reassign.png) · [Outcome](evidence/live-complete.png)

## Use your own run

Choose **New run** to start blank, duplicate the sample or import a CSV or JSON template downloaded there. The review form accepts one pickup, one to six crops, up to six receiving sites, opening and closing times, unloading durations, location names and coordinates, and up to 500 equal-size crates. Times are local on the selected day. All coordinates are supplied explicitly. No GPS or address lookup occurs.

The drive matrix uses whole minutes in pickup-then-receiver order. Rows are origins. Columns are destinations. Directional times may differ. Missing matrices use straight-line distance multiplied by 1.35 at an assumed 25 km/h. Confirm barriers, actual times and receiving rules separately. The map connects stops in order and does not provide turn-by-turn navigation.

- **Pair devices** starts a separate live run from an unissued plan. Each leg requires dispatcher approval. The driver can report all, some or none of the planned quantities. Each accepted report consumes that visit, subtracts only the accepted crates and recalculates from that location and time. A pantry can update its current capacity. The dispatcher remains responsible for confirmation and unexpected changes.
- **Send to driver** issues a standalone HTML file. Transfer it privately and open it in a browser that supports local HTML. No network access is allowed inside the file. The driver confirms pickup, records each visit and downloads a JSON report. **Import report** previews a partial or complete report. Approval retires the issued file and replans from the last stop. A downloaded file cannot receive revocations. Contact the driver separately before replacing it.
- **Save run** stores a plan on this device. Issuing and pairing also persist records. **Saved runs** reopens or deletes them. **Export** downloads a current input template or the full record. Reports are self-reported. Validation checks order, quantities, completion times within a run, active file ID and revision. It does not verify physical delivery or a person's identity.

[Phone](evidence/driver-phone.png) · [Report review](evidence/receipt-review.png) · [Replanned remainder](evidence/replan.png)

### Optional private network

Only on a trusted private network, stop the running server and restart with `node server.js --lan`. With multiple interfaces use `node server.js --lan <private-IPv4-address>` and specify an address assigned to this computer. Keep dispatch on loopback. Choose **Pair phones** and select the volunteer or an individual pantry to reveal its link and QR. Rotating a link invalidates its previous token. The volunteer can see the van load, current origin and assigned destination. A pantry gets only its own status and incoming count. Keep the browser and server running.

**Local HTTP is unencrypted.** Anyone holding the link can act in that role. Avoid shared Wi-Fi, public exposure and sensitive information. Links expire after 90 minutes. Server state is in memory. Closing the server kills coordination. Browser storage and exported files are unencrypted. If a connection breaks, confirm status independently before acting. Never interact with the app while driving. This pilot lacks production identity, transport security, food safety checks and verified navigation. No physical phone or network deployment has been tested.

## Implementation

- [Solver](public/solver.js) enumerates feasible stop orders, waits for opening and computes integral maximum flow from crops to accepting sites with shared capacities. It maximizes placed crates then picks earliest finish. Nearest first uses the same allocator. A route ends at the last drop.
- [Manifest](public/agent-manifest.json) and [graph](public/cratewise.network.json) run on the [organizer browser engine](https://github.com/cognizant-ai-labs/agentic-web/tree/59efd7299d35fc4b49153d3c8436178a2c523254). The [local policy](public/audit.js) delegates closure and latest-start tests. [Site actions](public/site-actions.js) anonymize custom location and crop names. The separate read-only peer bridge always uses a fixed practice case. Optional agent chat sends messages and operational constraints to a user-selected model provider. Keys can be stored in the browser and charges may apply. Do not enter private information. The live routing service runs the solver directly.
- [Coordinator](public/hub.js) scopes random role tokens, enforces revision checks and keeps only volatile active sessions. Live and offline paths share [receipt validation](public/receipt.js). An offline file can save progress if the browser permits local-file storage. Voice playback is offered only for reported local voices. English and Spanish phone controls retain user-supplied labels.
- [Seattle context](research/basemap.py) clips 2024 [Census TIGER/Line](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.2024.html) roads and water for King County. Rebuild with Python, pyshp and shapely. Outside this area the map shows a local coordinate plot. Practice points come from the [Seattle directory](https://data.seattle.gov/Community-and-Culture/Emergency-Food-and-Meals-Seattle-and-King-County/kkzf-ntnu). Names and operational facts are fictional.

## Verify

```sh
npm test
node tests/evaluate.js --initial
npm run benchmark
node research/replay.mjs
# With the server running, Python Playwright and Chromium installed
python tests/browser.py
python tests/roundtrip.py
python tests/live.py
```

The local host and static fallback passed the [organizer scripted check](evidence/organizer.txt). No real model call was tested. Use the [organizer checker](https://github.com/cognizant-ai-labs/agentic-web/tree/59efd7299d35fc4b49153d3c8436178a2c523254/conformance) in .reference and run `node .reference/conformance/check_site.mjs http://127.0.0.1:4311/ --local-site --scripted-only`. For static testing use `node server.js --pages` and `python tests/pages.py` plus `python tests/browser.py --pages` on the [local subdirectory preview](http://127.0.0.1:14311/cratewise/). Static hosting supports [the three-role exercise](evidence/on-device.png), offline files, the planner and agents. Paired sessions require the Node server.

The organizer engine and action bridge retain Apache 2.0 notices. Fonts include SIL Open Font License texts. The QR encoder is the MIT-licensed qrcode package. See [LICENSE](LICENSE) and review licensing before any release.
