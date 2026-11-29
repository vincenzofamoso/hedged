# Platform audit, 2026-11-29

## Verified

- Production HTTPS and apex/www redirects respond correctly through Cloudflare.
- All 19 research markets returned live metadata, two-sided perpetual depth and 168 hourly funding observations. Fifteen native crypto pairs and two equities support matched hedges. SPY and QQQ remain index proxies.
- An unmocked production browser session opened a BTC paper hedge, reloaded it, closed it against fresh data and exported the closed position. The resulting ledger contained finite reconciled values.
- An unmocked production scan evaluated 153 configurations across 17 markets with zero unavailable markets in this snapshot; saved rules and all six navigation views worked.
- 58 unit tests pass, including new RPC retry/bounds, Standard-mode enforcement and transient-error response tests.
- 189 existing/extended browser checks pass against the updated local production build: paper portfolio (55), equity wallet flow (27), native crypto flow (75), scanner/token UI (32). Wallet signing/exchange responses are intercepted; the extra stock case proves collateral lost after review blocks a wallet request.
- Both NVDA and MU completed buy/sell round trips on an isolated local Anvil fork. The browser completed six reviewed NVDA approvals/swaps with receipt reconciliation and consumed exact allowances against that fork.
- Six fresh stock quotes ($10, $15 and $20 for both stocks) succeeded after the RPC fix, with reverse quotes and no submissions.
- The Elysium funding bridge loads in a browser. The DexScreener external pool page challenges automated browsers; its data API supplied the research feed. Other linked primary-source pages responded.

## Fixed

- Elysium public RPC rate limits returned as JSON-RPC errors inside HTTP 200 previously bypassed normal retries. Read-only requests now use bounded backoff, concurrency limits and in-flight deduplication; Retry-After is honored.
- Provider failures while checking a reverse quote previously appeared as missing exit liquidity. Transport errors now remain service errors (HTTP 503 with a retry hint), while contract reverts retain the liquidity message.
- Connecting a wallet started duplicate account refreshes. The address-change effect now owns the initial refresh.
- Equity execution now checks Hyperliquid Standard mode before querying separate collateral balances, matching the native crypto boundary.
- Stock approvals and purchases now revalidate hedge depth and available collateral at final confirmation, catching collateral withdrawals made while the review was open.

## Scope and remaining boundaries

No real wallet was funded, no production signature was requested and no mainnet transaction was broadcast. Fork and intercepted-exchange checks do not establish a funded mainnet Hyperliquid fill. Trading requires a compatible injected EVM wallet, Standard account mode, separate venue funding and adequate current liquidity. Venue failures and market changes can still block orders; separate spot/perpetual settlement is not atomic.

Paper history and scanner rules are browser-local. Monitoring runs only while its page is open. Token issuance, paid access, locks, discounts, background monitoring and automatic hedge management are not activated and remain labelled as planned. This audit does not certify those future services or guarantee trading profits.
