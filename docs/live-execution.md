# Live wallet execution

The live desk executes separate, user-reviewed legs. Both native crypto and XYZ equity execution require explicitly reported Hyperliquid Standard account mode, because this flow uses separate spot cash and perpetual collateral. Shared-collateral modes are blocked before equity RPC reads. It does not implement a custodial fund, an atomic cross-chain carry trade, background rebalancing or guaranteed returns. Funding/withdrawals are through the venues' own interfaces. SPY and QQQ remain research-only index proxies.

## Stock execution

The NVDA and MU routes are identified by PoolManager Initialize events at blocks 5490894 / 5492022. Full pool-key hashes must equal the pinned pool IDs. Elysium chain ID, manager/quoter/router/hook runtime hashes, quoter manager and token decimals are checked. Runtime checks cache for one minute. This establishes deployment identity and detects code replacement, not an audit or immutable hook configuration.

Official Uniswap deployment reference: https://developers.uniswap.org/docs/protocols/v4/deployments . Router 2.1.2 is `0xA13f7611115752DEB2B13813BDDE16A5073e4b45`. Its current V4 single-hop input includes `minHopPriceX36`; the earlier tuple without that field reverts. Both absolute minimum output and per-hop price protection are encoded. Commands have no allow-revert flag. Recipient is the calling wallet via TAKE_ALL. No native value or arbitrary recipient is accepted.

Quotes use eth_call of the V4 quoter at a specific block. Stock references from DexScreener never become executable prices. The reviewed spend, minimum output, slippage, router and deadline are visible. Exact ERC-20 approval to Permit2, finite Permit2 router allowance, and the swap are separate explicit wallet actions. No unlimited allowance is requested. Reviews expire in 60 seconds; router permission and transaction deadline are five minutes. The live wallet additionally simulates and estimates each transaction. Receipts require two confirmations, canonical block identity, matching sender/nonce/target/calldata/value and actual output Transfer logs.

## Hyperliquid execution

SDK: pinned `@nktkas/hyperliquid` 0.32.0. The connected wallet signs an explicit five-minute API-wallet authorization on its active chain. Each reviewed action uses a fresh browser-memory key, authorized under the fixed `HEDGED` name; matching prior named grants are replaced. The key is discarded after the single reviewed action and is never persisted or sent to the server. Venue grant expiration is checked before execution. API wallets can trade/manage positions but cannot withdraw. The user sees this permission in the review. Asset IDs are derived from perpDexs plus exact xyz metadata: `100000 + dexIndex * 10000 + marketIndex` (not the base-perp index). MetaMask rejects L1 typed-data domain 1337 on Elysium. The main-wallet ApproveAgent signature uses its actual chain; the ephemeral API wallet signs the required L1 domain 1337. Mainnet actions carry short expiry and unique 128-bit client order IDs. No builder fee or vault delegation is added.

https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/asset-ids
https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/exchange-endpoint
https://github.com/nktkas/hyperliquid

Open size = floor-to-lot(stock balance × current wrapper ratio − existing short). Existing longs or outstanding orders block a new hedge. New hedges use isolated 1× leverage, with an explicit separate settings signature. Margin capacity is checked against XYZ account withdrawable collateral and activeAssetData. IOC limits are rounded toward the market, never beyond reviewed slippage, and bounded depth must cover size. Closing is buy/reduce-only. HTTP success is not interpreted as execution: nested rejection, partial fill and full fill are distinct.

Balances/orders/settings are refreshed before submission and compared with the review snapshot. Account changes invalidate reviews. Local Web Locks prevent two tabs submitting simultaneously. A browser-local journal is persisted before requesting signatures; unknown submissions lock further operations. EVM hashes can be reconciled manually against exact transaction identity; confirmed replacement/cancellation transactions must consume the same wallet nonce. API-wallet authorizations reconcile against extraAgents and their expiry; Hyperliquid orders reconcile using client order IDs. An unknownOid is not treated as evidence of failure. Users must not clear journal state to retry an uncertain transaction.

## Practical boundaries

A wallet can trade externally or on another device, so local coordination cannot prevent all concurrent actions. Local history is user-editable and is not a performance audit. Venue positions are authoritative. Wallet rejection can occur after the other leg already filled. The user explicitly reviews each next action; there are no automatic recovery trades. A stock sale is blocked until the short is closed. Partial shorts leave a displayed residual exposure. In a rejected hedge, the stock can be sold back after refreshing.

The stock pools are thin, public RPCs can rate-limit, hooks and venues can reject trades, and issuer eligibility remains the user's responsibility. Missing or stale data blocks submission. A quote is not a promise of a future fill; gas is charged on reverted transactions. Actual venue fills, fee data, funding and liquidation levels are separate from the paper accounting.

## Validation boundary

Unit tests cover bounds, pool identity, calldata, HIP-3 IDs, precision, expiry and outcomes. Browser fixtures enforce the same chain-ID constraint as MetaMask, exercise main-wallet authorization with a deterministic test key, and recover each L1 signature against its freshly approved API wallet, with the exchange fully intercepted. An isolated Anvil fork exercises both stock routes end to end and the full browser approval/swap/receipt lifecycle. No production funds, signatures or transactions are used by these tests. A funded real-money Hyperliquid trade has not been performed by the developer.

## Reliability audit, November 29

Server and browser Elysium reads coalesce identical in-flight requests, cap concurrent calls and retry transient HTTP or JSON-RPC rate limits with bounded exponential backoff. Server reads use batches of at most four. Retry-After is honored; long cooldowns are returned to the caller. Reverted calls are not retried, and signing/broadcast methods cannot use the read transport. Completed account and quote reads are not cached by this transport. Provider failures during reverse quotes remain provider errors, not false exit-liquidity failures.

Connecting a wallet starts one account refresh. A final stock review rechecks live hedge depth, margin capacity and available collateral before requesting an allowance or purchase signature. This catches collateral withdrawn elsewhere while a review was open. External trading can still change state after any check.
