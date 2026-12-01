# Getting started

You can use market research and the scanner without connecting a wallet. A wallet connection is needed to inspect your account in Positions or to prepare a live trading action. A connection by itself does not authorize a trade.

## Before you connect

Use an EVM wallet that injects a provider into the browser. A desktop wallet extension or the wallet's own in-app browser can provide this. A normal Telegram or mobile browser may not expose a wallet provider even when the wallet application is installed on the same device.

WalletConnect QR pairing is not implemented in this version. If the interface says to open an EVM wallet browser, open the HEDGED URL inside the wallet rather than trying repeated connection requests in an unsupported browser.

Check that you are on the canonical application at [hedged.cash](https://hedged.cash/). The documentation is available without wallet access. HEDGED does not need your recovery phrase or private key to connect an injected wallet.

## Choose a workflow

| Workflow | Wallet needed? | Moves funds? |
| --- | --- | --- |
| Research a market or run the scanner | No | No |
| View your holdings in Positions | Yes | No |
| Inspect a funding or trade review | Yes | No submission until you confirm |
| Fund, allocate, configure leverage or submit an order | Yes | Requires the corresponding signed action |

If you are new to the strategy, first open Markets, choose an asset and inspect its spot/perpetual mapping. Adjust capital, holding period and cost assumptions. Then inspect the scanner or funding archive to understand how sensitive the estimate is to its inputs.

## Connect the intended account

1. Open Live trading or Positions.
2. Select the wallet provider shown by the interface.
3. Confirm the public account address in your wallet.
4. Compare the connected address shown by HEDGED with the account you funded or traded from.

Positions queries that account's public venue data. It does not query a temporary trading-key address. If you switch accounts, old account reads and subscriptions are discarded so the previous wallet's snapshot does not remain attached to the new one.

The connection is held in memory for the current application session. A full reload can require reconnecting. Reconnecting is different from approving a trading authorization.

## Prepare balances for live trading

For a crypto hedge, you need USDC in HyperCore spot and separate USDC in the native perpetual account. Equity trading instead uses Elysium spot cash and XYZ collateral. Native HYPE on Elysium is needed for Elysium gas and the optional funding route.

The setup panel expects at least 11 USDC spot cash and 13 USDC collateral for a complete-hedge readiness indication. That 24 USDC floor is conservative account guidance, not a guarantee that every market and lot size can execute. Actual minimum notionals, fees, depth and rounded hedge size are checked separately.

Read [Fund your account](funding.md), then [Account mode & allocation](account-allocation.md). A deposit arriving is not evidence that it has been split into the correct balances.

## Walk through each trading stage

The intended sequence is:

```text
Fund and allocate
→ Review and buy spot
→ Confirm the actual credited quantity
→ Review isolated 1× setup if required
→ Review and submit the matching short
→ Verify both legs in Positions
```

Each stage has its own evidence of completion. A message confirming settings does not confirm a short order. In particular, the small-BTC [fee and lot-size example](fees-and-minimums.md#fees-can-change-the-hedge-lot) can leave a valid spot purchase below the minimum executable short size.

## A first-session checklist

- Confirm the correct wallet and market before every review.
- Keep gas separate from the amount routed or traded.
- Check the actual available spot cash, not only total account capital.
- Confirm that the short is visible at the venue after execution.
- Read any pending-operation warning before submitting another action.
- Export local activity before changing devices or clearing browser storage.

For the complete signing flow, continue to [Open a hedge](open-a-hedge.md).
