# Glossary

## Account and execution terms

**Allocation:** Moving USDC between supported balances of the same wallet, such as native perps and HyperCore spot. Allocation does not buy the spot asset or open a short.

**API wallet:** A separate signing key authorized to trade or manage positions for an account. HEDGED's manual flow uses a temporary browser-memory key for a reviewed action. The permission cannot withdraw funds.

**Available balance:** The spendable part of a balance after holds or other venue constraints. It can be less than the total balance shown elsewhere.

**Client order ID:** An application-chosen identifier used to locate and reconcile an exact order. A generic HTTP success is not a replacement for checking its outcome.

**IOC, immediate-or-cancel:** An order that executes what it can within its limit immediately and cancels the unfilled remainder. It can have a partial fill.

**Isolated margin:** Collateral assigned to a particular perpetual position. Spot gains elsewhere do not automatically replenish it.

**Lot precision:** The permitted quantity increment. Rounding a token balance down to the perpetual lot can leave residual exposure or fall below the minimum notional.

**Reduce-only:** An order restriction that permits reducing an existing position without increasing exposure in the opposite direction.

**Standard mode:** The Hyperliquid account mode required by HEDGED's manual trading path so spot cash and perpetual collateral can be handled separately.

## Market and strategy terms

**Basis:** The price relationship between the spot representation and the perpetual. A matched quantity can still gain or lose when that relationship changes.

**Depth:** The quantity available at prices within a specified part of the order book. HEDGED inspects entry and exit depth rather than relying only on the best displayed price.

**Hedge ratio:** The conversion from a spot token quantity to the corresponding perpetual units. It is 0.001 for the BONK/kBONK route and uses the current issuer multiplier for supported wrapped equities.

**Mark price:** A venue reference used for perpetual valuation and related risk calculations. It is distinct from a guaranteed fill price and from the oracle price used in funding notional.

**Notional:** Position quantity multiplied by the relevant reference price. An opening-order minimum is a notional requirement, not just a collateral balance requirement.

**Oracle price:** The reference price used by the venue for the funding notional in the documented payment formula.

**Residual exposure:** Supported spot unit exposure plus signed perpetual size. A positive result leaves net long unit exposure; a negative result leaves net short unit exposure.

**Slippage:** The difference between a reference price and an execution price. A reviewed slippage boundary limits the accepted order or swap, but cannot guarantee a fill.

**Spread:** The difference between bid and ask. Entering and later reversing a trade can incur spread costs even if the midpoint price is unchanged.

## Funding and accounting terms

**Current funding rate:** The latest observed market rate. It can change before settlement and is not itself a payment received by the wallet.

**Funding notional:** Position quantity converted using the oracle price for the funding calculation.

**Projected funding:** An estimate based on held size, oracle and current rate. The daily projection assumes those inputs persist for 24 hours.

**Settled funding:** A signed payment recorded in the wallet's funding ledger. Positive amounts were received and negative amounts were paid.

**Simple annualized rate:** An hourly rate multiplied by 8,760. It is not compounded APY or a forecast.

**Unrealized P&L:** A reference valuation of an open position relative to its entry. It is separate from confirmed funding and realized proceeds after execution costs.

## Data and recovery terms

**Canonical receipt:** A transaction receipt checked against the confirmed chain history and expected transaction identity.

**Coverage:** The share of expected hourly funding observations actually present in a historical window. Missing observations are not zero-rate settlements.

**Local journal:** Browser-local operation records used to coordinate reviews and recover pending outcomes. It is not a complete, tamper-proof wallet performance record.

**Partial snapshot:** A response that includes available account data while warning that one or more sources or history pages are incomplete.

**Reconciliation:** Checking the exact original operation against receipts, transfer history, order IDs or account settings before deciding whether it is safe to proceed.

**Snapshot:** Account data read at a reported time. A live price stream can be current while an older account snapshot is stale; the two freshness indicators serve different purposes.
