# Close & reconcile

Closing requires both legs to be handled explicitly. The Live trading interface blocks a spot sale while the matching perpetual remains open. The normal sequence closes the short first, then sells the spot asset.

## Inspect the actual position

Connect the account that owns the position and refresh balances. Check the current perpetual size at the venue, the available spot quantity and any open or uncertain orders.

The intended entry size or a previous browser message is not sufficient evidence of what remains. Partial fills, fees, external trading or another device can change the balance.

## Close the short reduce-only

Choose **Review reduce-only close**. The review buys back the actual reported short quantity with reduce-only protection. Reduce-only prevents the close order from increasing exposure into a new long.

Inspect the maximum buy price, quantity and client order ID. Confirm only after checking the refreshed position and available depth. The close is an IOC order, so an unfilled remainder can cancel and leave a smaller short still open.

After a fill, refresh the account. If any short remains, review the residual close rather than assuming that one click closed the entire leg.

## Sell the spot asset

After the venue reports no matching perpetual position, select **Sell spot** and review the actual available balance. A HyperCore spot sale truncates to the spot lot precision and remains subject to the venue's minimum order notional.

Very small remainders can be below the sale minimum. They can remain as unsold dust even when the main position has been unwound. A balance in an open order is not available to a second sale until the order is resolved.

Supported equity exits use the reviewed Elysium swap path. Check minimum output, allowance state, gas and receipt evidence just as you would for an entry.

## Verify the result

Refresh Positions and Live trading. Confirm that no short or unintended open order remains. Review the resulting cash balances, any residual spot tokens, trading fees and settled funding payments.

The funding earnings total can remain visible after closing because it covers the wallet's settled payments in the displayed 30-day window, including closed positions. It should not reset merely because the current position size becomes zero.

Closing on Hyperliquid or another device is reflected through the venue snapshot and live updates. Local activity history records actions from the current browser and is not a complete audit of every external trade.

## Recover an uncertain operation

If an action is pending or unknown, use **Check operation status** in Live activity. Do not clear local storage to remove the warning.

| Operation | Reconciliation evidence |
| --- | --- |
| Elysium transaction | Matching wallet, nonce, target, calldata, value and canonical receipt |
| Funding route | Matching source transaction, routing status and destination balance increase |
| USDC allocation | Matching sender, recipient, nonce, amount, source and destination |
| API-wallet authorization | Venue grant and bounded expiry |
| Leverage setup | Venue-reported leverage configuration |
| Hyperliquid order | Matching client order ID and terminal venue order status |

An unindexed order is not proof that submission failed. An expired authorization does not mean the application can resume the old action with a stored key; the temporary key is discarded.

## Moving funds back to another chain

This version does not provide an integrated, automatic final withdrawal and swap back to native HYPE. Use the relevant venue or routing interface deliberately after verifying that positions and orders are closed.

Keep gas, recipient, destination chain and fees in view. A successful close does not automatically consolidate all remaining balances into one account or asset.
