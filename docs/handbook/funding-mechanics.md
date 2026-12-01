# How funding works

Funding is a payment between perpetual traders. It helps keep a perpetual's price aligned with its underlying market. It is separate from the asset's price P&L and from exchange trading fees.

Hyperliquid settles funding hourly. The rate can change before settlement, so a current estimate is not a promise of the next payment.

## Which side receives

| Hourly rate | Long perpetual | Short perpetual |
| --- | --- | --- |
| Positive | Pays | Receives |
| Negative | Receives | Pays |
| Zero | No funding payment from that rate | No funding payment from that rate |

Buying spot does not receive perpetual funding. The perpetual position must exist at the relevant settlement. Configuring isolated leverage without opening the short does not create funding income.

## Payment formula

For account-facing signed cashflow, HEDGED's current-rate projection uses:

```text
hourly funding estimate = −signed size × oracle price × hourly funding rate
```

Perpetual longs have positive size and shorts have negative size. With a positive rate, the leading minus sign therefore produces a negative long cashflow and a positive short cashflow.

The oracle price converts the held quantity into funding notional. The mark price is used elsewhere for position valuation; substituting it into the funding formula can produce a different estimate.

## Worked example

Assume a hypothetical short of 0.1 units, an oracle price of $2,000 and a positive hourly funding rate of 0.001%:

```text
Funding notional = 0.1 × $2,000 = $200
Hourly rate      = 0.001% = 0.00001
Projected hour   = $200 × 0.00001 = $0.002
Projected day    = $0.002 × 24 = $0.048
```

If the rate changes to −0.001%, the same short instead projects a $0.002 payment for that hour. If the oracle changes, the funding notional changes even when the unit quantity stays constant.

These numbers illustrate the formula. They are not live rates or a suggested trade size.

## Annualized rates

Research displays can multiply an hourly rate by 24 and 365 to show a simple annualized rate. This is an extrapolation, not APY, a compounded return or a forecast that the rate persists for a year.

```text
simple annualized rate = current hourly rate × 8,760
```

A rate on the short's notional is also not a return on the entire capital budget. The budget must additionally fund spot ownership, collateral, costs and reserves. Use the planner's total-capital assumptions rather than applying an annualized rate to all wallet funds.

## Funding versus trading profit

A completed hedge's economic result can include:

```text
spot price P&L
+ short price P&L
+ signed funding payments
− entry and exit trading costs
− slippage, bridge and gas costs
```

Spot and perpetual prices may move differently, creating basis P&L. Fees are incurred when trades execute, while funding arrives at settlement. An estimate must account for both entry and exit to assess whether funding can cover the round trip.

For example, $0.048 of daily projected funding would take more than one day to cover a hypothetical $0.20 round-trip cost, even with unchanged prices and rates. Negative funding or basis losses can extend or eliminate that break-even point.

## Observed, projected and settled

The current market rate is an observation. An hourly or daily account projection applies that observation to a position under unchanged assumptions. The wallet's funding ledger records actual signed settlements.

Historical market rates are another dataset: they describe what the market settled, not necessarily what your wallet earned. A wallet that was flat during those hours did not receive the corresponding payments.

For the primary venue mechanics and formula, see [Hyperliquid funding documentation](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/funding). For wallet earnings in the interface, see [Positions & earnings](positions.md).
