# Fund your account

The funding panel in Live trading can quote native HYPE on Elysium into USDC for the selected workflow. It uses Relay for the supported routing step and sends the resulting assets to the same connected wallet's accounts.

Funding prepares balances. It does not buy the spot asset or open a perpetual position.

## Choose the destination

For a crypto hedge, the supported route sends USDC to Hyperliquid. The balance initially arrives in the native perpetual account, after which you allocate part to HyperCore spot.

For a supported equity hedge, the plan divides the budget between Elysium USDC for spot purchases and Hyperliquid USDC for collateral. Native perpetual USDC is then allocated to XYZ for the equity short.

Small funding tests can route to one destination. They are useful for checking a funding path, but do not establish that a complete hedge can be opened with that amount.

## Understand the HYPE budget

Enter the total HYPE budget for the funding plan. The planner reserves at least 0.01 HYPE for gas, or a larger percentage reserve when applicable. The routed input is smaller than the total budget because of that reserve.

Before submitting, the wallet-side checks also require a remaining 0.005 HYPE reserve beyond the bounded gas cost. A quote can therefore be valid while the wallet still lacks enough HYPE to sign it within the required gas bounds.

| Review field | Meaning |
| --- | --- |
| HYPE input | The amount actually sent into the supported route |
| Estimated USDC | Quoted destination output before the minimum-output protection is applied |
| Minimum USDC | The lower output bound accepted by the quote |
| Relay fee | Routing cost shown for the quoted transaction |
| Gas budget | Separate HYPE reserved for transaction gas |
| USD cap, when present | Maximum quoted-price funding cost including bounded gas |

The quote is time-sensitive. A new quote can have a different input valuation, fee or minimum output.

## Submit and verify funding

1. Connect the wallet that holds Elysium HYPE.
2. Select the intended market and funding purpose.
3. Request a funding plan.
4. Review the destination, recipient, input, fees, minimum output and gas budget.
5. Acknowledge that funding can be delayed and a refund may use USDC.
6. Sign the funding transaction in your wallet.
7. Wait for source confirmation, routing status and the destination balance increase.

The application validates the supported chain, recipient, currencies, route structure and pinned contract code. It also simulates the Elysium transaction and estimates gas before requesting submission. These checks cannot make settlement instantaneous or guarantee provider availability.

## Source confirmation versus settlement

An Elysium transaction receipt confirms what happened on the source chain. It does not by itself prove that Hyperliquid received the destination USDC.

HEDGED reconciles the source transaction's sender, nonce, target, calldata and value, waits for canonical confirmations, checks Relay's matching incoming transaction and destination, and then verifies the expected balance increase. A route remains pending until the required evidence is available.

If a response is delayed or the result is uncertain, do not send the same funds again. Keep the transaction hash and request ID and use **Check operation status** in Live activity.

## Refunds and replacements

A reported route failure is not equivalent to a verified refund. Refunds may arrive as Elysium USDC instead of HYPE. Check the actual wallet balance and route status before preparing another funding action.

If a transaction was replaced, reconciliation must confirm the wallet and nonce relationship. An unrelated transaction hash cannot be used to clear a pending funding record. Export activity before changing browsers or devices.

## After the deposit arrives

Refresh funding balances and continue with [Account mode & allocation](account-allocation.md). If most USDC is still in the perpetual account, a spot purchase can report insufficient balance even though your total account value is enough.

> The current funding provider integration has a migration dependency. HEDGED uses the supported Relay v2 quote route with an explicit retirement cutoff; a tested v3 adapter is needed before the configured cutoff. Provider or route changes can pause funding rather than producing a wallet request.

For routing behavior, consult [Relay documentation](https://docs.relay.link/). HEDGED's quote and checks remain the authority for what this integration currently accepts.
