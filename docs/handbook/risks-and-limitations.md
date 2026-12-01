# Risks & limitations

Pairing spot with a matching short can reduce directional exposure, but it does not remove the need to manage execution, collateral, basis, fees and venue risk. HEDGED's checks describe the supported workflow and reject some unsuitable inputs; they cannot guarantee an outcome.

## The legs settle independently

A spot purchase can fill before the matching short is accepted. A rejected, partial or minimum-sized short can leave unhedged spot. Similarly, closing the short before selling spot creates an interval with residual directional exposure.

The manual interface does not automatically recover, rebalance or unwind another leg after an error. The user reviews the next action and its updated account state.

## Isolated margin can be liquidated

A short loses value when the perpetual price rises. Spot gains held elsewhere do not automatically replenish isolated collateral. Even a pair with small combined price exposure can lose its short to liquidation if that collateral becomes insufficient.

Stress calculations and trigger examples are indicative. Gaps, fast moves, oracle changes, margin rules, liquidity or delays can prevent an order from closing at an expected price.

## Funding can change direction

Current rates and historical averages are observations, not promised income. A positive rate can turn negative. A short that was projected to receive can instead pay, and the next settlement can differ from the current-rate estimate.

The Positions page separates confirmed payments from projections. Projected daily funding does not continuously accrue into a settled balance on the screen.

## Basis and conversion risk

Spot and perpetual prices can diverge. A unit-matched pair can still experience basis gains or losses. Wrapped equities also use an issuer multiplier that can change or become unavailable.

Crypto unit representations and tokenized equities introduce custody, bridge, issuer or redemption mechanics beyond the perpetual itself. Verification of an asset ID or contract mapping is not a security audit or a promise of redemption.

## Costs and minimum sizes

Both entry and exit incur costs. Spread, slippage, fees, gas and routing charges can consume funding income, especially at small sizes. Gas can be spent on reverted Elysium transactions.

Venue minimums and lot precision constrain a trade even when total account funds look sufficient. A base-asset fee can leave the credited quantity below the minimum executable short, as described in [Fees, minimums & sizing](fees-and-minimums.md).

## Liquidity and order outcomes

An IOC order may fill only part of the reviewed size or cancel without a fill. Books can move after a quote. A reverse reference does not guarantee that a later exit will have the same depth or price.

Thin equity pools, hooks, venue limits, open-interest restrictions or margin capacity can reject an otherwise well-formed order. A successful HTTP response must still be interpreted for the actual order status.

## Data and accounting boundaries

Public providers can lag, fail or rate-limit. HEDGED labels missing or stale data and can block submissions, but no system can make all external state changes atomic with a browser review.

Positions has an explicit account and venue scope. It does not inventory every wallet, subaccount, chain or unsupported asset. Its funding window is 30 days, and a bounded history can be marked partial. Perpetual price P&L, spot reference value and settled funding are separate metrics.

Research scenarios and historical funding estimates do not constitute a fully reconstructed, executable strategy backtest. Missing history is not filled with zero to create a complete result.

## Browser and permission boundaries

Local locks coordinate compatible tabs in the same browser, not every device or external trading tool. The local operation journal can be edited by the user and is not an independently verified performance ledger.

A temporary API-wallet authorization is a trading permission even though it cannot withdraw. Disconnecting a website and revoking a venue permission are distinct actions. Review [Wallet & permissions](wallet-and-permissions.md).

## Availability and status

Some features described by the holder-service concept remain planned or inactive. No official HEDGED token address is configured in this version. Do not infer active automation, membership enforcement, paid plans or a security audit from the existence of research pages or implementation code.

Product checks and simulated tests do not establish that every supported route has completed a funded mainnet round trip. Use [Product status](roadmap-and-status.md) for the current implementation boundary.
