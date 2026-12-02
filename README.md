# HEDGED

[Website](https://hedged.cash/) · [Documentation](https://hedged.cash/docs/) · [Source code](https://github.com/vincenzofamoso/hedged) · [MIT license](LICENSE)

HyperCore crypto spot + Elysium equity spot + matching Hyperliquid perpetual research and wallet trading, with live funding, hedge scenarios and execution reviews.

**Live trading uses real funds through the connected wallet.** It supports HyperCore crypto spot orders, Elysium stock swaps and matching Hyperliquid short hedges. Trading requires an injected EVM wallet and Hyperliquid Standard account mode, with each venue funded separately. HEDGED never holds keys or custody. No profitability is promised; the two legs are not atomic.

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
- Hyperliquid HIP-3 short hedges sized to actual holdings, isolated 1× leverage, reduce-only close, partial fills and uncertain-result reconciliation.
- Actual venue balances, fills, funding payments and exportable local operation history.
- Connected-wallet Positions page with live funding rates, spot/short exposure, open perpetual P&L, and confirmed 30-day funding earnings separated from projections. See [wallet positions](docs/wallet-positions.md).
- SPY and QQQ research-only proxy markets, excluded from live execution.
- Persistent hourly funding archive with up to 365 days of backfill, custom UTC windows, cost-adjusted constant-notional funding estimates and CSV export.
- Interactive 24-hour / seven-day funding chart and heatmap with keyboard hour inspection and explicit missing observations.
- Capital-allocation ring, funding scenario comparison and reconciled cost breakdown.
- Dark violet-and-black workspace with top navigation and responsive strategy controls. Secondary views load on demand, with download recovery and a shared wallet session.
- Cost-aware planner, size precision, both-side book depth, spot-liquidity caps and margin stress estimates.
- Responsive market, live trading, scanner and methodology views. Page and market fragment URLs survive reloads, support browser Back/Forward and can be shared without wallet permissions.
- Detailed Markdown handbook at `/docs/` with 18 guides, search, page/section links, light/dark themes and raw Markdown exports.

See [architecture and limitations](docs/architecture.md) and [design reference](docs/design.md).

## Production hosting

Canonical app: https://hedged.cash/ .

`deploy/node-server.mjs` serves the same bundled Worker behind the `/equic/` prefix on loopback. Frontend assets and API calls use relative URLs, so the app also remains compatible with root hosting. `deploy/` contains the versioned systemd, Nginx and luma-deploy configuration. Deploy pushed commits with `sudo luma-deploy deploy equity-carry <full-sha>`.

Scanner rules and live activity remain browser-local and origin-specific. The retired paper portfolio UI and storage access have been removed; existing browser data is left untouched. The five-minute Hyperliquid permission is named `HEDGED`.

## Live execution verification

- `node tests/crypto-browser.mjs` — native spot buy, partial fills, hedge, close, sell, signed-payload verification, recovery and account-mode boundaries.
- [Crypto identity registry and execution boundaries](docs/crypto-markets.md).

- `node tests/live-browser.mjs` — mocked wallet and exchange: signed payloads, partial fills, reduced residual hedges, closing, rejection, reload and reconciliation.
- `node scripts/verify-live-fork.mjs` — NVDA and MU full stock round trips on an isolated Anvil fork at loopback port 18546. Refuses non-Anvil providers.
- `node tests/spot-browser-fork.mjs` — browser approvals, swaps and receipts against that local fork; no production broadcast.

See [live execution design and boundaries](docs/live-execution.md). No funded mainnet trade was made during development.

## HEDGED token

The HEDGED utility page and free opportunity scanner are available in the top navigation. The scanner evaluates current-rate model candidates, supports saved local rules and in-page monitoring, and exports model results. Premium eligibility is holding at least 0.1% of total token supply. The Telegram wallet and strategy review are implemented; automatic trading remains disabled pending token configuration, signing-model confirmation and funded validation. No official HEDGED token address is configured. See [funding archive and Premium](docs/funding-and-premium.md). See `docs/architecture.md` for boundaries. Run `node tests/utility-browser.mjs` against the local production build, or set `TEST_URL`.

## License

HEDGED source code is available under the [MIT License](LICENSE). Third-party dependencies retain their respective licenses.
