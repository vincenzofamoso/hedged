# Positions & earnings

Positions is a read-only view of the wallet connected to HEDGED. It combines actual spot holdings and open native/XYZ perpetuals with current market rates and the wallet's confirmed funding ledger.

It shares the current in-memory wallet connection with Live trading. Opening this page does not request a trading authorization, switch networks or submit an order.

## Account scope

The page covers:

- Native Hyperliquid and XYZ perpetual positions for the connected account.
- The supported matched crypto balances on HyperCore.
- Supported wrapped NVDA and MU balances on Elysium.
- Funding ledger payments for the wallet over the last 30 days, including payments from closed positions.

Unknown native or XYZ perpetual markets remain visible as unmatched positions. Other chains, unsupported spot tokens, other perpetual DEXs and separate subaccounts are outside this displayed scope. Always compare the public address with the account that owns the trade.

## Summary cards

| Card | Interpretation |
| --- | --- |
| Net funding, last 30 days | Confirmed signed payments received minus payments paid in the window |
| Projected funding per day | Current rate applied to the held perpetual size and oracle price, multiplied by 24 |
| Open perpetual P&L | Unrealized price P&L on open perpetuals, excluding settled funding |
| Matched spot value | Supported spot quantities valued at current reference prices |

These are not interchangeable profit measures. Funding already received can be positive while price P&L is negative. A spot reference valuation is not a guaranteed sale quote. The page does not present a fully reconciled, all-cost total trading return.

## Position status

| Status | Meaning |
| --- | --- |
| Spot only | Spot is held, but there is no matching open perpetual |
| Short only | A short is present without a supported matching spot holding |
| Hedged | Spot and short unit exposures match within the configured 1% tolerance |
| Partially hedged | The short leaves a positive residual spot exposure |
| Overhedged | The short exceeds the matching spot unit exposure beyond tolerance |
| Long perpetual | The perpetual is long rather than a short hedge |
| Spot unavailable / ratio unavailable | Required balance or conversion information could not be established |

The tolerance is based on the larger unit exposure. It is not a guarantee against basis, liquidation, issuer or execution losses. Held spot quantities include amounts reserved in orders, and those holds are disclosed separately.

## Rates and projections

Each row shows the current hourly market funding rate. For a short, a positive rate projects income and a negative rate projects a payment. For a long, the direction reverses.

The signed hourly estimate is:

```text
projected funding = −signed perpetual size × oracle price × hourly rate
```

The daily estimate assumes the same size, oracle and rate for 24 hours. Spot alone projects zero perpetual funding. The market rate can still be displayed as reference information while no short is open.

## Confirmed funding payments

The Funding earnings section separates **Received**, **Paid** and **Net** for the displayed 30-day window. A step chart changes at recorded settlements, and the payment table shows the latest 30 loaded entries with UTC timestamps, market, applied rate and signed USDC amount.

Totals and the chart include all loaded entries, not only the 30 rows visible in the table. Per-position funding totals are the wallet's payments for that market within the same window. They are not lifetime totals or necessarily earnings since the current entry.

The loader paginates the venue ledger and deduplicates overlapping records. If its bounded pagination limit is reached, the page labels the result as partial. Unavailable payment data is shown as unavailable rather than silently replaced by zero.

## Live updates and freshness

Market contexts stream over Hyperliquid's WebSocket feed. Account, fill and funding events schedule a new account snapshot. A REST fallback refreshes every 15 seconds while the page is visible.

Subscriptions pause when the page is hidden and reconnect with bounded backoff. The account snapshot timestamp is separate from the live market feed. A snapshot older than 45 seconds is labeled stale, and a failed refresh preserves the last successful snapshot with a visible warning.

Funding earnings are not increased continuously by a clock. They change only when confirmed ledger payments are loaded. The next-settlement countdown describes timing, not income already earned.

## A short appears to be missing

First verify the connected address and account scope. Then compare the venue's actual position and fills. An isolated 1× settings confirmation or API-wallet authorization can exist without a submitted short order.

For a minimum-sized purchase, the credited spot balance may also round below the minimum opening short. See [Troubleshooting](troubleshooting.md#i-signed-but-positions-says-spot-only) and [Fees, minimums & sizing](fees-and-minimums.md).
