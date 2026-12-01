# Read-only API & data

HEDGED exposes public GET endpoints for market research, quotes and wallet snapshots. These endpoints do not hold the manual wallet's signing key or submit its trades. Transactions and venue authorizations are reviewed and signed through the connected browser wallet.

The base URL below is the canonical public deployment. Query parameter values in examples are illustrative and must be replaced with a valid public wallet or current timestamps where required.

## Endpoint overview

| Endpoint | Main purpose |
| --- | --- |
| `/api/health` | Application availability |
| `/api/markets` | Research registry and current market observations |
| `/api/detail?asset=BTC` | One market, perpetual book and recent market funding history |
| `/api/funding/history?asset=BTC&start=...&end=...` | Persistent archive for a selected UTC window |
| `/api/funding/status` | Archive synchronization status |
| `/api/live/positions?address=...` | Connected-account positions, supported spot holdings and funding ledger |
| `/api/live/account?asset=BTC&address=...` | Market-specific live trading account state |
| `/api/live/activity?asset=BTC&address=...` | Limited recent fills and funding for a market |
| `/api/live/funding-balances?address=...` | Funding-panel balances and account mode |

The live API also serves validated funding/spot quote and reconciliation reads. These are short-lived reviews, not preapproved transaction endpoints or a stable automated trading API.

## Basic requests

```bash
curl 'https://hedged.cash/api/health'
curl 'https://hedged.cash/api/markets'
curl 'https://hedged.cash/api/detail?asset=BTC'
```

A healthy application response indicates that the service is available. It does not prove that an upstream provider, a venue market or your proposed size can execute.

```json
{
  "ok": true,
  "mode": "wallet-trading",
  "version": "2.0.0"
}
```

## Wallet snapshots

The positions endpoint accepts a nonzero EVM address in 42-character hexadecimal form. It queries the actual account, not an API-wallet delegate address.

Its response includes `address`, `at`, `scope`, `rows`, `payments`, `warnings` and `positionsComplete`. Each row separates signed perpetual size, spot quantity, price references, unit residual, projected hourly funding and the market's confirmed funding total within the displayed window.

The `payments` object contains `start`, `end`, `records`, `available`, `complete`, `received`, `paid` and `net`. An unavailable ledger uses null totals. A bounded but incomplete history can include confirmed records while setting `complete` to false.

Do not coerce unknown values to zero or treat a partial row set as a complete wallet balance sheet. Check address identity, warnings, source timestamps and completeness alongside any number.

## Freshness and caching

Wallet position requests coalesce and use an eight-second snapshot cache. The UI supplements those snapshots with live context subscriptions and a 15-second visible-page REST fallback. A response timestamp does not make every external source synchronous with every other source.

Market research has its own caching and freshness thresholds. A quote or review carries a shorter expiry and must be refreshed when stale or when the account changes. The archive's persisted data and synchronization status are separate from a current order-book observation.

Avoid aggressive polling. Handle provider cooldowns, timeouts and explicit retry instructions. Quote freshness does not authorize broadcasting stale calldata or retrying an unknown submission.

## Error handling

Read endpoints reject invalid addresses, markets or ranges. Non-GET requests to the public read-only data API are rejected. Transient RPC failures can produce a retryable service error with `Retry-After`.

The Positions endpoint can return a partial snapshot with warnings when one provider is unavailable. Clients must distinguish this from a genuinely empty, complete account.

Error responses and health checks are not order outcomes. For submitted orders, use the exact client order ID and venue status through the supported reconciliation workflow.

## Data sources

Crypto metadata, books, account state and funding come from Hyperliquid. Supported equity references also use Elysium RPC, configured contract identities, issuer multiplier information and indexed pool data. Relay supplies the supported funding-route quotes and settlement status.

The exact asset registry is maintained in the application source. Public API shapes can evolve with the product; this interface is not a promise of versioned third-party trading execution support.

Primary references: [Hyperliquid info API](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint), [perpetual account and funding endpoints](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/perpetuals), and [WebSocket subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions).
