# HEDGED

HyperCore crypto spot + Elysium equity spot + matching Hyperliquid perpetual research and wallet trading, with live funding, execution reviews and a separate local paper portfolio.

**Live trading uses real funds through the connected wallet.** It supports HyperCore crypto spot orders, Elysium stock swaps and matching Hyperliquid short hedges. HEDGED never holds keys or custody. No profitability is promised; the two legs are not atomic.

## Run

Node 22+, `npm ci`, then `npm run dev` at http://127.0.0.1:4178.

- `npm test` — financial accounting, validation and read-only API tests.
- `npm run test:browser` — Playwright workflow and responsive checks; dev server must be running. Uses an installed Chromium, or Playwright's default browser elsewhere.
- `npm run build` — frontend + deployable Worker under `dist/server/index.js`.

Research needs no wallet. Live trading requires an injected EVM wallet, funded Elysium balances and XYZ collateral for equities, or separate HyperCore spot cash and native perpetual collateral in Standard account mode for crypto. No server signer or infrastructure API key is used. Each Hyperliquid action uses a wallet-authorized, five-minute, one-use API wallet held only in browser memory. Outbound HTTPS to Hyperliquid, DexScreener, Backed and the Elysium RPC is required for live data. Offline/error states never insert fabricated quotes.

## Features

- 15 pinned crypto spot/perpetual pairs, with token-identity validation and BONK/kBONK unit conversion.
- Native HyperCore spot IOC orders with a reviewed limit, a bounded spending budget and conservative fee reserve.
- 17 matched markets and up to 153 scanner configurations; category filters and search.
- Generated HEDGED monogram in the header, token page, favicon and link metadata.

- NVDA and MU wrapped-token bridge mapping and issuer-ratio validation.
- Wallet-selected stock purchases/sales through pinned Uniswap V4 contracts, exact allowances, expiring Permit2 permissions and slippage bounds.
- Hyperliquid HIP-3 short hedges sized to actual holdings, isolated 2× leverage, reduce-only close, partial fills and uncertain-result reconciliation.
- Actual venue balances, fills, funding payments and exportable local operation history.
- SPY and QQQ proxy markets, explicitly excluded from paper entries.
- Interactive 24-hour / seven-day funding chart and heatmap with keyboard hour inspection and explicit missing observations.
- Capital-allocation ring, funding scenario comparison and reconciled cost breakdown.
- Light workspace with top navigation and responsive strategy controls.
- Cost-aware planner, size precision, both-side book depth, spot-liquidity caps and margin stress estimates.
- Reviewable paper entry/close; hourly funding reconciliation; separate spot/short P&L.
- Browser-local state, explicit JSON backup/import and corrupt-state recovery.
- Responsive market, portfolio and methodology views.

See [architecture and limitations](docs/architecture.md) and [design reference](docs/design.md).

## Production hosting

Canonical app: https://hedged.cash/ . The original https://exitpump.net/equic/ remains available for browser-local data recovery. The earlier Sites deployment remains separate.

`deploy/node-server.mjs` serves the same bundled Worker behind the `/equic/` prefix on loopback. Frontend assets and API calls use relative URLs, so the app also remains compatible with root hosting. `deploy/` contains the versioned systemd, Nginx and luma-deploy configuration. Deploy pushed commits with `sudo luma-deploy deploy equity-carry <full-sha>`.

Paper portfolios remain browser-local and are origin-specific. To move a paper portfolio from an earlier URL, export it there and import it on HEDGED. Scanner rules and live activity are also origin-specific; reconcile pending operations at the original origin before trading at the new one. Storage keys, backup schema and the five-minute `EquityCarry` Hyperliquid permission name intentionally remain stable.

## Live execution verification

- `node tests/crypto-browser.mjs` — native spot buy, partial fills, hedge, close, sell, signed-payload verification, recovery and account-mode boundaries.
- [Crypto identity registry and execution boundaries](docs/crypto-markets.md).

- `node tests/live-browser.mjs` — mocked wallet and exchange: signed payloads, partial fills, reduced residual hedges, closing, rejection, reload and reconciliation.
- `node scripts/verify-live-fork.mjs` — NVDA and MU full stock round trips on an isolated Anvil fork at loopback port 18546. Refuses non-Anvil providers.
- `node tests/spot-browser-fork.mjs` — browser approvals, swaps and receipts against that local fork; no production broadcast.

See [live execution design and boundaries](docs/live-execution.md). No funded mainnet trade was made during development.

## HEDGED token

The HEDGED utility page and free opportunity scanner are available in the top navigation. The scanner evaluates current-rate paper candidates, supports saved local rules and in-page monitoring, and exports model results. Token payments, membership locking and fee discounts are planned but inactive pending verified contracts and commercial terms. No official HEDGED token address is configured. See `docs/architecture.md` for boundaries. Run `node tests/utility-browser.mjs` against the local production build, or set `TEST_URL`.
