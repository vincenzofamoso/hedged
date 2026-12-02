# Fees, minimums & sizing

The USDC amount entered for a HyperCore buy is a spending ceiling. It is not necessarily the order notional or the amount that will be spent. Slippage protection, a fee reserve and lot rounding determine the resulting order quantity.

## Venue minimums

Hyperliquid specifies a $10 minimum opening perpetual order and a minimum of 10 quote tokens for spot orders. For the supported USDC spot pairs, the latter is 10 USDC of order value.

A total budget of 10 USDC can produce an order below the venue minimum once a fee reserve and price bound are applied. Similarly, a wallet with more than 10 USDC of spot value can still produce a rounded short below the minimum.

The setup panel's 11 USDC spot / 13 USDC collateral floor is account readiness guidance. It does not replace the venue's live minimum, precision, collateral or liquidity checks.

## The 1% reserve

HyperCore buy sizing reserves 1% for fees when computing the maximum supported quantity. This is a conservative spend bound, not a claim that the actual venue fee is 1%.

Actual trading fees depend on venue rules and the account's tier. A buy fee can be charged in the acquired asset. The net credited quantity can therefore be smaller than the gross quantity in the fill record.

For supported equity swaps, allowance, router permission and execution are distinct steps. Network gas and pool costs also matter; a reverted Elysium transaction can still consume gas.

## Price and lot rounding

An order quantity must fit the market's size precision. HEDGED rounds toward an amount it can support, instead of increasing the order above the reviewed budget or the available spot exposure.

```text
unhedged exposure = credited spot quantity × conversion ratio − existing short
new short quantity = round down unhedged exposure to the perpetual lot
```

IOC limit prices also obey venue precision and remain inside the reviewed slippage boundary. Sufficient depth must exist inside that limit for the checked size.

## Fees can change the hedge lot

Consider a hypothetical BTC purchase with a gross fill of 0.00017 BTC and a base-asset fee of 0.07%:

```text
Gross fill:                   0.0001700000 BTC
Assumed base-asset fee:        0.0000001190 BTC
Credited quantity:            0.0001698810 BTC
Rounded to a 0.00001 BTC lot:  0.0001600000 BTC
```

At a hypothetical BTC price of $60,000, that rounded short is $9.60 and cannot meet the $10 opening minimum. The account may have enough collateral, but the exposure-supported short is still too small.

> The entry precheck now deducts the conservative 1% spot fee reserve before rounding the projected holding into short lots. It includes existing available spot and subtracts an existing short. If that size is below the opening minimum, the review is blocked with an estimated minimum spot budget at the current quote. The check runs again before execution and after wallet authorization. Partial IOC fills and changing prices can still leave a holding too small to hedge; the actual short always uses refreshed credited balances.

Do not assume that increasing an input from 10 to 11 USDC always resolves the issue. The exact price, spot precision, perpetual precision and fee all affect the boundary. HEDGED does not automatically buy extra spot or round the short above the supported holding to recover from this case.

## Unspent cash is not a loss

Lot rounding can leave part of the spending budget in USDC. The corrected HyperCore round-trip guard compares the reverse reference with the order's maximum spend including reserve, rather than treating the entire budget as spent.

For example, if the ceiling is 11 USDC but the order's maximum spend is 10.48 USDC, the remaining 0.52 USDC is retained cash. It should not be counted as a trading loss. A genuine modeled spot round-trip loss above 5% remains blocked.

This spot guard does not establish that the entire hedge will be profitable. Perpetual fees, basis changes, funding and other costs are separate.

## Collateral and total capital

A 1× short requires collateral in addition to the money used to buy spot. The live flow also checks a price/fee buffer and the venue's current trade capacity. Spot gains do not automatically top up isolated short margin.

For research, allow for entry and exit fees on both legs, slippage on both directions, gas or bridge costs and a cash reserve. A larger apparent annualized funding rate does not cancel those costs.

## Reference

The venue publishes its minimum-order errors in [Hyperliquid error responses](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/error-responses). Check the current venue rules and review rather than treating the example prices in this guide as a live quote.
