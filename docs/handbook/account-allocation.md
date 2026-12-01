# Account mode & allocation

The live trading flow requires Hyperliquid Standard account mode so that spot cash and perpetual collateral can be checked separately. Having funds in one balance does not automatically make them available to another leg.

The read-only Positions page can inspect an account without requiring a trading-mode change. Changing mode is a separate signed account operation.

## Understand the balances

| Balance | Used for |
| --- | --- |
| Elysium HYPE | Elysium transaction gas and supported funding-route input |
| Elysium USDC | Supported wrapped-equity spot purchases |
| HyperCore spot USDC | Crypto spot purchases |
| Native perpetual USDC | Native perpetual collateral and the source for supported allocations |
| XYZ collateral | Supported equity perpetual collateral |

Spot asset holdings such as UBTC are separate from spot USDC. Similarly, a wallet's HYPE balance is not its short collateral.

## Switch to Standard mode

After a deposit, the setup panel shows the account's current mode. Default, Unified, Portfolio-margin or legacy DEX-abstraction accounts may need an explicit Standard-mode review before this trading flow can proceed.

Open **Review Standard account setup**, inspect the source mode and sign only if you intend to change the account's mode. HEDGED checks for positions or open orders before the change and verifies the resulting mode afterward. Exposure appearing during the signing process can block the action.

If the result is uncertain, use reconciliation. A second setup submission should not be used as a substitute for checking whether the first one succeeded.

## Allocate USDC

Once Standard mode is confirmed, use **Review suggested allocation**. The transfer stays between supported balances of the same wallet. You approve the amount, source and destination in a separate review.

For crypto, the suggested target is roughly 45% spot cash. For an account at or above the readiness floor, the suggestion also tries to preserve at least 11 USDC spot and 13 USDC collateral. Existing funds can be transferred in either direction to reach the target.

For equities, native perpetual USDC can be moved into XYZ collateral. The Elysium USDC needed for the spot purchase remains a separate chain balance.

## Why total funds can look sufficient

Consider an account with 25 USDC total, 4 USDC in spot and 21 USDC in native perps. An 11 USDC spot review fails because only 4 USDC is available for that purchase. The required next step is an allocation review, not necessarily another deposit.

Likewise, moving too much USDC to spot can leave insufficient short collateral. Check both balances after every confirmed transfer.

## Readiness is not an execution guarantee

The setup indicator uses a 24 USDC floor: at least 11 USDC spot and 13 USDC collateral. The live order still depends on minimum notional, lot rounding, actual token fees, market prices and liquidity.

A small BTC purchase can pass account readiness yet leave less than the minimum executable short size after the spot fee. See [Fees, minimums & sizing](fees-and-minimums.md). Do not interpret “Funding setup complete” as a promise that an arbitrary 11 USDC order can be fully hedged.

## Allocation restrictions

HEDGED blocks these allocation controls while native or XYZ positions or open orders are present. Moving collateral with exposure requires deliberate margin management and should not be treated as a harmless cash transfer.

If a venue transfer is confirmed, refresh both funding and trading balances before reviewing the next action. If it is unknown, reconcile the exact transfer from account history rather than repeating it.

Continue to [Open a hedge](open-a-hedge.md) only when the intended balances, mode and executable size have been checked.
