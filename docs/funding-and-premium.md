# Funding archive and Telegram Premium

Hyperliquid funding settles hourly. Its eight-hour formula is not an eight-hour payment schedule. The public `fundingHistory` endpoint supplies settled rates; current context funding is an estimate for the hour in progress.

## Persistent data and historical estimates

The production service requires Node 22.13+ and explicitly uses `/usr/local/bin/node` (Node 22 on this host). The Node deployment uses `/var/lib/hedged/funding.sqlite` (SQLite WAL, service-owned 0700 directory, 0600 database), independent of release directories. The collector refreshes the last seven days of all 19 markets every five minutes, repairs gaps in that window, and performs a resumable 365-day backfill. Upstream rate limits back off and failed backfill checkpoints resume. Rates are keyed by asset and original settlement timestamp; the read API labels settlements by UTC hour, preserving the original timestamps in storage. Missing or prelisting hours remain gaps. Deployment does not reset the archive.

The Funding history page supports 7/30/90/365 days, custom UTC dates, editable capital/notional allocation and costs, hourly-rate and cumulative-funding charts, and CSV export. It shows observation coverage. Positive and negative rates are summed, without compounding. Both spot executions, both perpetual executions, four slippage assumptions and fixed costs are deducted.

This is explicitly a **constant-USD-notional funding component model**, not a complete strategy backtest. It does not reconstruct fixed-quantity oracle notionals, basis P&L, historical order books, margin liquidation, wrapper changes, or rebalancing costs. Missing hours cannot be represented as zero or a full-history return.

API: `GET /api/funding/history?asset=BTC&start=<ms>&end=<ms>` and `GET /api/funding/status`.

## Telegram wallet

Bot: https://t.me/hedged_cash_bot
Mini App: https://hedged.cash/?premium=1

The browser generates the main EVM wallet. PBKDF2-SHA256 with 600,000 iterations derives an AES-256-GCM key from the user's recovery passphrase. The ciphertext is bound to the wallet address with authenticated additional data. The server stores only this encrypted main-wallet envelope. Unlock and recovery export happen on the user's device. No plaintext main-wallet key is accepted through the API or Telegram commands.

Telegram init data is HMAC verified with a five-minute lifetime. Signed wallet challenges bind Telegram identity, wallet, action, payload hash, expiry and one-use nonce. Telegram identity alone cannot attach another user's wallet or activate a strategy. Bot conversations are private-only. Financial actions require the Mini App; `/pause` only pauses new entries.

The user must hold 0.1% of **total supply in this wallet** on the configured token chain. Threshold calculation uses bigint ceiling division, never float percentages. Balance and supply are read at the same block from the configured chain and contract, before activation and before each new entry. Missing configuration, RPC failure, zero supply and ineligibility block entry. Existing exits do not require eligibility.

## Prepared automatic execution

Execution is off by default. `HEDGED_AUTOTRADE_VALIDATED=1` is an operator gate, to be set only after token configuration, explicit wallet-model confirmation, and funded validation. It is not an end-user switch. No automatic strategy runs while this flag is absent.

When activated, this is a deterministic rule engine, not an LLM or model-driven agent. It evaluates every 15 seconds. The user signs the policy and a time-limited Hyperliquid API-wallet authorization. A separate per-user trading key is encrypted with a dedicated systemd credential and bound to the user and address. The main key stays in the browser. The API-wallet permission can trade account assets broadly: budget, market and loss limits are HEDGED software controls, not venue-enforced constraints. Users must use a dedicated wallet. The bot cannot withdraw or automatically transfer collateral between accounts.

Supported automatic routes: the pinned 15 HyperCore spot/native perpetual pairs. The existing NVIDIA/Micron route requires Elysium spot signatures, so those pairs remain wallet-reviewed until the user selects and authorizes that separate signing model. Index proxies are excluded. No stock order is silently routed through an unsupported alternative.

Limits:
- Total budget $35–100,000; spot and matching short notional at most 45% of capital each, reduced further to fund full round-trip costs and a separate 10% cash reserve.
- Isolated 1× leverage; separately funded spot USDC and perpetual margin.
- User-selected markets, 10–100 bps slippage, maximum per-market notional, positive minimum estimated net funding, 24–168 hour hold horizon and 1–20% loss trigger.
- At most 10% of the weakest of four book sides inside the slippage cap; freshness and identity checks, 2% maximum spot/perp basis, venue minimums and lot precision.
- At least 160/168 historical hours, at least 23/24 recent hours and the latest settlement. Entry uses the lowest of current, 24-hour average and seven-day average rates, minus a full round-trip cost estimate.
- Spot first, short from actual credited spot balance including token-denominated fees. Partial or rejected hedges trigger a bounded unwind only when results are known.
- Every order intent is durable before submission. Unknown results halt; a restart cannot blindly retry. Reconciliation is required for unknown or externally changed positions.
- Monitoring continues for known open positions after access loss or a pause. Exit triggers include three nonpositive settlements, holding-time expiry, permission nearing expiry, a 25% rise from the short entry or mark reaching 80% of the venue liquidation price (whichever comes first), user close, or account loss threshold.
- Reduce-only short closing precedes spot sale. Partial/illiquid exits halt and report remaining exposure. A loss/slippage threshold cannot guarantee execution or prevent liquidation.
- Completed cycles pause for fill and residual-dust review. Continuous unattended reinvestment is deliberately not enabled before funded lifecycle validation.

The service never records or logs raw signatures or plaintext trading keys. Order IDs and sanitized fill outcomes are retained in `premium.sqlite`. `LoadCredentialEncrypted` injects bot and encryption credentials at runtime; credentials are not in this repository.

## Activation blockers at implementation time

1. Official HEDGED access token is not deployed; the user will provide contract and chain at launch.
2. User confirmation of unattended trading-key custody is pending.
3. Crypto-first scope is confirmed. Stock automation is deferred; reviewed stock trades remain available.
4. Funded mainnet round trips, partial-fill recovery, and user authorization/revocation have not been validated on this release. Simulation is not a substitute.

Do not describe automatic execution as live until these are resolved. No new funds have been moved for this implementation.

## Operations

Install `deploy/hedged-state.conf` as the service drop-in through the existing managed deployment workflow. It enables the archive and Telegram transport, **not trading**. Configure token identity through protected runtime settings, never client input. Keep off-host encrypted backups of the state database and systemd host key through the operator's backup system before enabling funded users. A failed data service blocks new entries; users retain their local main key and venue recovery path.

Primary references:
- https://hyperliquid.gitbook.io/hyperliquid-docs/trading/funding
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/nonces-and-api-wallets
- https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app

## 1× capital and exit rule (policy version 2)

Let C be total capital, R = 0.10 C, s the per-leg slippage fraction,
k = conversion ratio × max(perpetual mark, best perpetual ask) / spot mid,
and c = 2(spot fee + k × perp fee) + 2s(1 + k) + combined spread fraction.
The spot order budget is:

`N = min((C − R) / (1.01 + k(1+s) + c), userMax / max(1,k), spotDepthCap, perpDepthCap / k)`

Size rounds down to six USDC decimals. The 1.01 term retains the spot execution buffer used by the existing IOC builder. Reserve `Nk(1+s)` as available 1× initial margin, `Nc` for modeled full round-trip costs, and R cash. Half the costs/reserve stays in each venue balance. The UI displays the required deposits. Surplus from a smaller liquidity-limited trade stays unallocated. A cash reserve outside an isolated position is not assumed to rescue its margin.

The actual short quantity is the credited spot balance times the pinned asset conversion ratio, rounded down to the perpetual lot. Expected funding uses the oracle notional of a conservative lot-rounded quantity after spot fees. `net = quantity × oracle × min(current, 24h average, 7d average) × hours − costs`. Both book/mark and oracle basis must be within 2%. Reject missing prices, fees, precision, insufficient deposits, cost coverage or depth. Recheck after leverage setup and after spot execution. No order is sent for an older signed policy; users must review version 2.

For an open short, `exitMark = min(entryPrice × 1.25, currentVenueLiquidationPrice / 1.25)`. The engine attempts to close both legs at that trigger, even while funding is positive. This is a chosen conservative operating limit, not a statistically derived guarantee or maximum-loss bound. Gaps, stale venue data, slippage limits and failed orders can defeat the exit. Missing liquidation data triggers a bounded close attempt. Transient read outages preserve monitoring and retry on the next evaluation; uncertain submissions still halt for reconciliation.

The public funding calculator caps exposure to fit equal margin, all modeled costs and a 10% reserve. The research scanner evaluates 30/40/45% allocations and rejects any that cannot fund 1× margin plus costs/reserve. Reviewed manual hedges now also require isolated 1× and an additional margin buffer; automatic exits do not apply to manual trades.

Primary margin references:
- https://hyperliquid.gitbook.io/hyperliquid-docs/trading/margining
- https://hyperliquid.gitbook.io/hyperliquid-docs/trading/liquidations
