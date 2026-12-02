# Product status

This page distinguishes the implemented manual product from planned holder and automation features. It describes application behavior reviewed on December 1, 2026; live venue availability can change independently.

## Implemented product

| Area | Available behavior |
| --- | --- |
| Markets | Crypto and selected equity/proxy research, identity references and a cost-aware planner |
| Scanner | Matched-market model comparisons, saved browser rules and monitoring while open |
| Funding history | Persistent hourly archive, coverage reporting, funding-component estimates and CSV export |
| Funding setup | Supported Elysium HYPE routes, destination reconciliation, Standard-mode review and USDC allocation |
| Manual trading | Reviewed HyperCore spot and supported equity swaps, isolated 1× short setup, short orders and reduce-only closes |
| Recovery | Local operation journal, pending-state locks and supported reconciliation reads |
| Positions | Connected-wallet holdings, native/XYZ perpetuals, live rates and confirmed 30-day funding payments |

An implemented route still requires current identity, liquidity, fee, collateral and minimum-size checks. Tests using intercepted wallet or venue responses are simulations. They do not establish that every supported market has completed a funded production round trip.

## Fee-aware entry checks

The small-BTC test exposed a gross-versus-net sizing edge case. The entry precheck now subtracts the conservative 1% fee reserve and checks the resulting rounded short before allowing a purchase review. Previously, it could evaluate the gross spot amount while the fee was later deducted from the acquired token. The credited quantity can then round to a short below the $10 opening minimum.

The Positions page correctly reflects the resulting spot-only account state. The fee-aware correction includes regression coverage for entry review, refreshed checks before signing, and short sizing from actual credited balances. It does not execute recovery trades or guarantee a full fill.

Read [Fees, minimums & sizing](fees-and-minimums.md) before testing close to a venue boundary.

## Planned holder and Telegram service

The utility concept describes holder access, a dedicated wallet, explicit bot-held trading authorization and configurable strategy limits. The stated intended holder threshold is 0.1% of total token supply.

No official HEDGED token address is configured in the current application. A holder threshold described in the concept is not evidence that membership enforcement, a token purchase or automatic execution is available now.

Unattended execution requires separate production configuration and funded validation. The manual injected-wallet workflow does not enable that service or delegate its broader operation simply because a user can view the utility page.

## Not provided by the current manual flow

- Atomic acquisition and hedging across the two legs.
- Automatic rebalancing or collateral rescue.
- Guaranteed exit fills or returns.
- WalletConnect QR pairing.
- Automatic final cross-chain withdrawal and conversion back to HYPE.
- A complete fixed-quantity historical trading backtest.
- A claim that asset identity checks amount to an independent security audit.

## How to verify a feature

Check the visible review and result in the app, then verify actual balances, fills, positions or settled payments at the venue. Use the [read-only API](api-and-data.md) for inspectable data and the [public source repository](https://github.com/vincenzofamoso/hedged) for implementation details.

A release announcement should describe the capability that was actually published. A local commit, research estimate, authorization signature and production fill are different milestones.
