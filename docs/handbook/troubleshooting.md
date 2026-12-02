# Troubleshooting

Start with the exact connected wallet, selected market, actual venue balances and the latest operation state. Repeated signing is not a reliable way to recover an uncertain operation.

## No wallet provider appears

Use an injected EVM wallet extension or the wallet's in-app browser. A regular Telegram or mobile browser may not expose a provider. WalletConnect QR pairing is not implemented in this version.

Connecting the provider should request the account, not your recovery phrase. Do not paste a seed phrase or private key into support messages.

## Insufficient available spot balance

The spending amount is checked against spot USDC, not the combined wallet total. Your deposit may still be in native perps or XYZ collateral.

Refresh funding balances, inspect the split and use the supported allocation review if there are no blocking positions or orders. After confirmation, refresh trading balances. An open-order hold can also make part of a displayed balance unavailable.

## Account setup is required

The manual trading flow requires Standard mode. Review the current account mode in the funding panel and complete the separate settings action if appropriate.

Positions or open orders block the supported mode-change and reallocation controls. A failed or uncertain setup request needs reconciliation, not an automatic repeat. The read-only Positions page can still help inspect the account.

## A 10 USDC input is below the venue minimum

The input is a budget ceiling. The 1% reserve, slippage bound and lot rounding can create an order below 10 USDC notional. Raising the input slightly can change the gross order, but does not automatically guarantee the post-fee matching short.

See [Fees, minimums & sizing](fees-and-minimums.md). Check live precision and available balances rather than choosing a number solely because it exceeds 10.

## I signed but Positions says spot only

Confirm that Positions shows the same account you used for execution. Then inspect the venue's open position and fills.

A signature may have authorized the temporary trading key or configured isolated 1× leverage without submitting the actual short. If the settings action completed, return to Live trading and review the next step. Do not assume the short is open until the venue reports its position or fill.

If a short order was rejected, partially filled or remains unknown, inspect Live activity and reconcile its exact client order ID. The account may correctly show spot-only exposure even though a preceding settings signature succeeded.

## The short is below the minimum after a spot buy

A fee charged in the acquired token can reduce the credited balance below the next perpetual lot. Rounding down the available exposure can then produce a short worth less than $10.

The entry precheck now reserves 1% of the full-fill spot quantity for fees before checking short precision and the opening minimum. It blocks an undersized review and shows an estimated budget at the current quote. Partial fills and subsequent market movement can still create a smaller holding. Repeating leverage setup will not change the token balance or lot boundary. Do not override the minimum or assume extra spot can be bought below the venue's own minimum.

Inspect the [worked fee example](fees-and-minimums.md#fees-can-change-the-hedge-lot), current balances, liquidity and possible exit before choosing a new transaction. This documentation release does not automatically resize or recover the position.

## The spot round-trip guard rejects a purchase

The guard blocks a modeled spot round-trip loss above 5% before hedge costs. It uses the HyperCore order's maximum spend, excluding unspent budget cash, and a conservative reverse reference.

If the guard fails, inspect spread, depth, slippage and market conditions. A smaller amount can still fail the minimum. Do not weaken the guard simply to force a test.

## The provider is busy or data is stale

RPC and venue data providers can rate-limit, time out or return transient errors. Wait briefly and request a fresh snapshot or quote. A provider failure is different from evidence of no liquidity or no position.

Positions keeps the last successful snapshot with a warning and labels old account data stale. Missing earnings data is shown as unavailable. Check the account-snapshot age independently of whether market prices are still streaming.

## Funding remains pending

An Elysium receipt is not proof of destination settlement. Preserve the transaction hash and route request ID, then use **Check operation status**.

Do not repeat a pending deposit. A reported route failure may require further reconciliation, and refunds can arrive as USDC instead of HYPE. Confirm the actual destination or refund balance before another funding review.

## Funding earnings show zero

Spot alone earns no perpetual funding. A new perpetual position may not yet have passed an hourly settlement. The rate may also have produced a very small payment, a payment in the opposite direction, or no amount within the displayed window.

Check the confirmed funding table rather than a daily projection. Positions shows the last 30 days, including closed positions. Historical market funding is not the same as your wallet's ledger.

## A transaction or order is unknown

Keep the browser journal and export activity. Use the original or valid replacement hash for supported Elysium recovery, or reconcile the exact Hyperliquid client order ID. An unindexed order is not proof of failure.

Do not submit a duplicate operation from another tab or device while the outcome is unresolved. See [Close & reconcile](close-a-hedge.md#recover-an-uncertain-operation).

## Sharing an issue report

Useful information includes the public wallet address, market, visible error, UTC time, public transaction hash or client order ID, and whether the relevant balance or position is visible at the venue.

Never share recovery phrases, private keys, encrypted-wallet passwords, authorization headers or temporary signing material. A screenshot should avoid unrelated account details.
