# Cratewise

[Open the browser demo](https://vinhbin.github.io/cratewise/)

A volunteer has a van full of market produce. The only kitchen that takes blueberries closes in 17 minutes. Which stop should come first?

[Plan and evidence](PLAN.md) · [Seattle replay](research/Seattle%20replay.md) · [Submission and eligibility](SUBMISSION.md) · [Human video outline](DEMO.md)

## Start

Run from this directory with Node 22 or newer. No package installation, account or key is needed for the planner or the local agent tests.

```sh
npm start
```

Open [Cratewise](http://127.0.0.1:4311/). On Windows, use `node server.js` if PowerShell restricts npm scripts. The loopback server serves only the public directory.

1. Switch to **Nearest first**. Eight blueberry crates lose their only receiver.
2. Choose **Best coverage**. All 30 crates fit with 13 extra minutes of driving. Open **Compare**.
3. Click **Latest start**, inspect the agent calls and try the suggested departure. Under **Edit shift**, change the delay from three to four minutes. Eight crates drop out.
4. **Reset**, then **Test closures**. Apply one closure. **Driver sheet** lets you save JSON or print the revised instructions.
5. **Agent desk** exposes the graph and optional model chat. The default Otari route requires a visitor key. Provider charges may apply. A selected provider may receive messages and shift data. The reference UI can save provider settings and credentials in your browser. Avoid sensitive data and delete saved setups on shared devices.

The desk uses fictional locations and fixed driving times. Tab edits reset on reload. No real dispatch, acceptance or food safety assessment occurs. A [separate replay](public/replay.html) uses public Seattle coordinates and simulated operations.

## Architecture

[solver.js](public/solver.js) enumerates feasible orders for four receivers. Each order induces integer maximum flow from three crops through accepting pantries into shared capacities. The objective is maximum crates placed, then earliest finish. Nearest first picks the closest feasible stop that improves placements. Both approaches reallocate crates with the same solver. One preloaded van, equal crate volumes, no return leg, four minutes per drop, all receivers already open.

[The manifest](public/agent-manifest.json) points to a [resolved Neuro SAN graph](public/cratewise.network.json). [Site actions](public/site-actions.js) expose three reads and one confirmed delay change. A [read-only bridge](public/bridge/bridge-actions.js) serves only the public fixture to other origins. No private context fields are allowed. The site initiates no external partner calls.

[The local policy](public/audit.js) loads that graph into a fresh organizer Engine. The dispatcher delegates to route and capacity analysts. Their actual tool results determine later calls. One test removes each receiver independently and reoptimizes. Another finds the last departure preserving placement count by binary search, valid because only closing deadlines constrain these shifts. These are deterministic policies. A separate standard runtime supports optional visitor-configured model chat.

## Verification

```sh
npm test
node tests/evaluate.js --initial
npm run benchmark
node research/replay.mjs
# With npm start running, Python Playwright and Chromium installed
python tests/browser.py
```

Six Node tests passed, including an independent exhaustive oracle on 96 small instances. Chromium checks cover 320–1440 CSS pixels, keyboard map use, route changes, export, print visibility, empty routes, local agents, and a second origin reading the sample and being refused a write. [Desktop](evidence/desk-1440.png) · [Mobile](evidence/desk-390.png) · [Agent activity](evidence/agent-audit.png)

[Organizer checker report](evidence/organizer.txt) passed locally with a scripted model. Live provider behavior and public hosting remain unverified. With Chrome installed and [the pinned organizer repository](https://github.com/cognizant-ai-labs/agentic-web/tree/59efd7299d35fc4b49153d3c8436178a2c523254) in .reference, reproduce with this command.

```sh
node .reference/conformance/check_site.mjs http://127.0.0.1:4311/ --local-site --scripted-only
```

## Subdirectory check

Run `node server.js --pages` for a strict local preview at [the GitHub Pages path](http://127.0.0.1:14311/cratewise/), then `python tests/browser.py --pages` in another shell. This preview serves nothing at the host root. The browser suite checks for requests escaping the project prefix and exercises the bridge from a second origin. Both the suite and the [organizer scripted check](evidence/organizer-pages.txt) passed locally. Keep .nojekyll and .well-known/ in the published artifact. Recheck the actual host's MIME types, CORS and framing because the local server cannot verify those.

## Release

Only public/ belongs on a static HTTPS host. Preserve .well-known/, CORS headers, JS and MJS MIME types, and framing for the action bridge. The _headers file is for compatible hosts. Recheck the eventual public URL. The public demo is separate from event registration and submission.

Proposed release license is [Apache 2.0](LICENSE). The organizer runtime and bridge page retain Apache terms. [Fonts](public/fonts/) include SIL Open Font License texts. See [opening-date profile 0.2](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md) and [current profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).
