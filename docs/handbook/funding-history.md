# Historical funding

Funding history shows observed market funding settlements over a chosen period. It helps examine persistence, negative-rate periods and the cost coverage of a funding assumption.

Historical market data is separate from the connected wallet's payment ledger. To see what an account actually received or paid, use [Positions & earnings](positions.md).

## Choose a market and window

The Funding history page supports preset 7-, 30-, 90- and 365-day windows and custom UTC dates. Use a window of at least one hour within the supported archive range.

The archive is maintained independently of application releases, with background collection and resumable backfill. Availability still depends on when a market was listed and what observations have been retrieved. Selecting 365 days does not imply the archive contains every hour for that market.

## Read the coverage information

The page reports observed and expected hourly settlements and their coverage ratio. Missing hours remain missing; they are not filled with zero-rate observations.

Gaps can come from listing dates, upstream availability or an incomplete backfill. A chart or estimate with missing observations should be read as partial history. An updating archive or provider error is disclosed separately from a genuinely negative funding period.

The charts use UTC timestamps. Inspect the displayed range and coverage before comparing periods or markets.

## The funding-component model

The historical estimate uses a constant USD short notional, matched modeled spot ownership, 1× collateral assumptions and a 10% cash reserve. It sums observed hourly rates without compounding.

The requested notional can be reduced to fit the chosen capital, reserve and modeled costs. Inputs include spot fees per side, perpetual fees per side, slippage on each leg and direction, and fixed gas/bridge costs.

```text
Gross observed funding = constant USD notional × sum(observed hourly rates)
Modeled net funding    = gross observed funding − modeled round-trip costs
```

The model is useful for comparing the funding component under explicit assumptions. It does not prove the same trades could have executed historically.

## What the model excludes

A complete fixed-quantity strategy result would also depend on changing oracle notionals, spot/perpetual basis P&L, historical liquidity, actual fees, wrapper changes, rebalancing, margin and liquidation outcomes. The historical funding estimate does not reconstruct those effects.

Holding a fixed quantity is particularly different from holding a constant dollar notional. Actual funding uses quantity times the settlement oracle price. If the price changes, the actual notional changes even though the held units do not.

Do not describe the funding-only net estimate as a complete strategy backtest, wallet return or realized trading profit.

## Export the data

The CSV export includes UTC settlement timestamps, the selected asset, settled hourly rates and the model's constant-notional gross and net funding values. The export reflects the loaded records and current inputs.

Keep the input assumptions and coverage alongside the export when sharing a comparison. Two estimates with different fee or fixed-cost assumptions are not directly comparable even when their funding windows match.

## Current rate versus history

The current rate describes the latest market observation. The seven-day observed average describes the loaded past settlements. Neither guarantees the next hour or a future holding period.

A period with positive historical funding can still fail the scanner's current cost-aware test. Conversely, a positive current rate can coexist with a recent history of negative payments. Use the figures as different observations rather than selecting only the most favorable one.

For the mechanics behind the numbers, see [How funding works](funding-mechanics.md). For constraints on interpretation, see [Risks & limitations](risks-and-limitations.md).
