# Equity Carry

Elysium spot + Hyperliquid equity-perpetual research, with live funding, explicit execution assumptions and a local paper portfolio.

**This release does not deposit, custody or trade real funds.** It measures a proposed strategy; it does not claim verified profitable execution.

## Run

Node 22+, `npm ci`, then `npm run dev` at http://127.0.0.1:4178.

- `npm test` — financial accounting, validation and read-only API tests.
- `npm run test:browser` — Playwright workflow and responsive checks; dev server must be running. Uses an installed Chromium, or Playwright's default browser elsewhere.
- `npm run build` — frontend + deployable Worker under `dist/server/index.js`.

No API keys or wallets are required. Outbound HTTPS to Hyperliquid, DexScreener, Backed and the Elysium RPC is required for live data. Offline/error states never insert fabricated quotes.

## Features

- NVDA and MU wrapped-token bridge mapping and issuer-ratio validation.
- SPY and QQQ proxy markets, explicitly excluded from paper entries.
- Interactive 24-hour / seven-day funding chart and heatmap with keyboard hour inspection and explicit missing observations.
- Capital-allocation ring, funding scenario comparison and reconciled cost breakdown.
- Light workspace with top navigation and responsive strategy controls.
- Cost-aware planner, size precision, both-side book depth, spot-liquidity caps and margin stress estimates.
- Reviewable paper entry/close; hourly funding reconciliation; separate spot/short P&L.
- Browser-local state, explicit JSON backup/import and corrupt-state recovery.
- Responsive market, portfolio and methodology views.

See [architecture and limitations](docs/architecture.md) and [design reference](docs/design.md).

## ExitPump deployment

Public research app: https://exitpump.net/equic/ . The earlier Sites deployment remains separate.

`deploy/node-server.mjs` serves the same bundled Worker behind the `/equic/` prefix on loopback. Frontend assets and API calls use relative URLs, so the app also remains compatible with root hosting. `deploy/` contains the versioned systemd, Nginx and luma-deploy configuration. Deploy pushed commits with `sudo luma-deploy deploy equity-carry <full-sha>`.

Paper portfolios remain browser-local and are origin-specific. To move a portfolio from the earlier Sites URL, export it there and import it on ExitPump.
