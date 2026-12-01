# Introduction

HEDGED brings spot/perpetual hedge research, wallet-reviewed execution and position monitoring into one workspace. You can inspect a market, estimate the costs of both legs, acquire spot and open a matching short through separate reviewed actions. The Positions page then reads holdings and funding payments from the venue for your connected wallet.

The strategy pairs ownership of an asset with a short perpetual on the corresponding exposure. Positive funding can pay the short, while price changes can offset across the two legs. The combined result still depends on fees, slippage, basis changes, funding direction and the ability to close both positions.

> HEDGED is a trading and research interface. Opening the two legs is not atomic, and a modeled return is not a promised outcome. Account funding or leverage setup does not open a hedge.

## Find your starting point

| Your goal | Start with |
| --- | --- |
| Understand the workflow before connecting a wallet | [Getting started](getting-started.md) |
| Move Elysium HYPE into the required USDC balances | [Fund your account](funding.md) |
| Separate spot cash from short collateral | [Account mode & allocation](account-allocation.md) |
| Buy spot and open the matching short | [Open a hedge](open-a-hedge.md) |
| See holdings and funding already paid | [Positions & earnings](positions.md) |
| Understand rates, earnings and costs | [How funding works](funding-mechanics.md) |
| Investigate a blocked or uncertain action | [Troubleshooting](troubleshooting.md) |

## The workspace

**Markets** contains verified asset mappings, indicative spot references, current perpetual funding and the strategy planner. **Scanner** evaluates candidate configurations using the same research model. **Funding history** shows observed hourly settlements and a separate funding-component estimate.

**Live trading** connects the selected wallet to reviewed funding, allocation, spot and perpetual actions. **Positions** reads the same connected wallet's native and XYZ perpetuals, supported spot holdings and confirmed funding ledger. Moving between those two pages preserves the current in-memory wallet connection.

The **HEDGED** utility page describes planned token-holder functionality. It should not be interpreted as an announcement that unattended trading, token eligibility enforcement or paid membership is active. See [Product status](roadmap-and-status.md).

## What the numbers mean

HEDGED presents three different types of information:

1. **Market observations:** funding rates, prices, order-book depth and historical settlements.
2. **Research estimates:** modeled funding, round-trip costs, scenario P&L and current-rate projections.
3. **Account evidence:** actual venue balances, open positions, fills and signed funding ledger payments.

A projection can change without a funding payment occurring. An authorized wallet can still have no open position. A successful HTTP response can contain a rejected or partially filled order. These distinctions carry through the guides and the interface.

## Current scope

HEDGED supports research across crypto and selected tokenized-equity markets. Live crypto spot uses HyperCore with native perpetuals on Hyperliquid. The supported equity routes pair wrapped NVDA or MU tokens on Elysium with XYZ perpetuals. SPY and QQQ are research-only proxies.

The live workflow uses Standard account mode, separate balances and isolated 1× leverage for new shorts. It does not automatically rebalance, rescue margin, retry uncertain orders or withdraw assets to another chain. The manual workflow and planned automation have different boundaries.

## About these docs

These guides are maintained as Markdown alongside the application source. Each page can be copied or downloaded as Markdown, and the complete handbook is available from the documentation footer. The repository also includes `SUMMARY.md` and a GitBook-compatible structure for reuse.

The handbook describes the implemented product and labels known limitations. Venue limits and live liquidity can change. Verify the current account, quote and order review before signing. For the main constraints, read [Risks & limitations](risks-and-limitations.md).
