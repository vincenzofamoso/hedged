# Open a hedge

A hedge consists of two independently executed legs: a spot holding and a matching short perpetual. HEDGED guides you through reviewed actions, but does not make the pair atomic. Until the short fills, the spot holding retains directional exposure.

## Before starting

- Confirm the wallet address, market and spot/perpetual mapping.
- Complete the required [account mode and allocation](account-allocation.md).
- Inspect both entry and exit liquidity and your selected slippage limit.
- Check that the fee-adjusted, lot-rounded short can meet the venue minimum.
- Resolve pending actions and incompatible positions or open orders.

For minimum-sized BTC tests, read the [known fee-and-rounding limitation](fees-and-minimums.md#fees-can-change-the-hedge-lot) before buying. The current precheck can evaluate the quoted gross quantity before a base-asset spot fee reduces the credited balance.

## Review the spot purchase

Select **Buy spot**, enter the USDC spending budget and choose **Review spot purchase**. HEDGED refreshes balances and market data and checks supported identity, depth, available cash and matching-short collateral.

For HyperCore, the review shows spot quantity, the maximum buy price, the maximum spend including the 1% reserve, IOC protection and a client order ID. A budget is a ceiling: lot rounding can leave some of that USDC unspent.

For supported Elysium equities, the review can first request an exact token allowance and a finite Permit2 permission. Those permission steps do not execute the purchase. Review again after a confirmed allowance until you reach the actual swap step.

Only sign a review you have inspected. Expired quotes, changed balances or a wallet-account change require a new review.

## Confirm the credited spot balance

An IOC order fills the available quantity inside its limit and cancels the unfilled remainder. It can fill partially. The actual credited token balance can also differ from the gross fill if the fee is charged in the purchased asset.

Refresh the trading balances and inspect Live activity or venue fills. The intended purchase size is not the authority for the matching short; the credited balance is.

If the purchase failed or remains unknown, reconcile it before another buy. Do not open a short against an assumed spot quantity that has not arrived.

## Configure isolated 1× leverage

Choose **Review short hedge**. If the market is not configured for isolated 1× leverage, HEDGED first opens a settings review titled **Set isolated 1× leverage**.

That signed settings action only changes leverage configuration. A confirmation of this step means you can refresh and review the next action; it does not mean a short has opened.

> Two separate reviews may be required: one for leverage settings and one for the short order. A trading-key authorization also does not, by itself, prove an order filled.

## Submit the matching short

After settings are confirmed, choose **Review short hedge** again. HEDGED calculates unhedged spot exposure, applies the current conversion ratio, subtracts any existing matching short and rounds down to the perpetual lot precision.

Inspect the short quantity, minimum sell price and isolated 1× setting. Check the available collateral, including the fee/price buffer, before confirming. The main wallet authorizes a short-lived API wallet for the reviewed action; see [Wallet & permissions](wallet-and-permissions.md).

The order result can be rejected, partially filled or filled. A partially filled short leaves residual spot exposure. An uncertain result must be reconciled using its client order ID before another submission.

## Verify the position

Open **Positions** with the same connected wallet. Confirm the spot quantity, short quantity, unit residual and margin information. A “Spot only” row means the venue currently reports no matching perpetual position for that account.

Funding income begins only when a qualifying perpetual position exists at settlement. Current-rate projections are separate from confirmed payments. Use the [Positions & earnings](positions.md) guide to interpret the display.

If the actual credited spot size cannot support the minimum short, do not repeatedly sign setup or override the minimum. Inspect the account and the [troubleshooting guide](troubleshooting.md#the-short-is-below-the-minimum-after-a-spot-buy) before deciding how to adjust or unwind the position.
