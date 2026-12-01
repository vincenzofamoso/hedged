# Connected-wallet Positions

Positions is a read-only page at `#positions`, sharing the in-memory injected wallet connection with Live trading. Switching pages retains the connection; account changes discard the prior wallet snapshot, abort pending reads and close its subscriptions. Disconnecting removes displayed account data. No API-wallet grant, chain switch or signature is requested by this page.

`GET /api/live/positions?address=...` aggregates native and XYZ perpetual positions, matched HyperCore holdings and the two supported Elysium equity balances. Unknown native/XYZ perpetual markets remain visible as unmatched positions. Other venues and unsupported spot assets are outside the displayed account scope. Account mode does not block read-only monitoring.

Perpetual market contexts are joined by exact universe name; HyperCore balances use pinned token indices and verified token IDs. Spot contexts are joined by their explicit coin, because the spot universe array can omit delisted indices. Balances include held quantities, which are disclosed separately. Equity references and wrapper multipliers can be unavailable without fabricating an executable price or matching ratio.

Funding earnings are the signed `usdc` amounts in the wallet's confirmed `userFunding` ledger over the last 30 days, including closed positions. Receipts, payments and their net total are shown separately from open perpetual price P&L. Per-market totals use the same 30-day wallet window; they are not lifetime or since-entry earnings. The table shows the latest 30 payments while totals and the step chart include every loaded record.

Ledger pagination includes the boundary timestamp and deduplicates overlapping records, preserving different markets settling together. Reads are bounded to 20 pages. A capped or unavailable history is explicitly labeled, and unavailable earnings are null rather than zero. Snapshots coalesce by wallet and are cached for eight seconds in a bounded cache.

Live market and spot contexts stream over `wss://api.hyperliquid.xyz/ws`. Account, fill and funding events schedule a fresh snapshot; a settlement never directly increments a client-side earnings counter. The REST fallback refreshes every 15 seconds. Subscriptions pause while the page is hidden, reconnect with bounded backoff and close on navigation or wallet changes. A snapshot older than 45 seconds is labeled stale. Funding payments remain unchanged between actual settlements.

Projected hourly funding is `-signedSize × oraclePrice × hourlyRate`. Daily projections multiply by 24 and assume unchanged size, oracle and rate. Positive rates pay a short and charge a long. Estimates exclude execution costs and price P&L. Spot without a perpetual projects zero funding. Unit exposure matching uses the pinned crypto conversion or current equity multiplier; “Hedged” means the residual is within 1% of the larger unit exposure, not a guarantee against losses.

Validation: `npm test`, `npm run build`, `TEST_URL=http://127.0.0.1:PORT/ node tests/positions-browser.mjs`, and existing crypto/live trading browser suites. Browser signing and payment fixtures are simulations, not mainnet trade evidence. Read-only live wallet and WebSocket checks verify source shapes without moving funds.

Primary references:

- [Funding calculation and hourly settlements](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/funding)
- [Perpetual account and funding ledger API](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/perpetuals)
- [WebSocket contexts and user subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions)
