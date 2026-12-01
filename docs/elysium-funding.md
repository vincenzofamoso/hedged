# Funding from Elysium HYPE

The Live trading page accepts a total HYPE budget on Elysium mainnet (99901), keeps a gas budget, and quotes native HYPE into either Elysium USDC or Hyperliquid native-perps USDC through Relay. Crypto plans route once to Hyperliquid, then suggest allocating 45% of the minimum received USDC to spot. Stock plans divide the spend between Elysium USDC and Hyperliquid, then allocate native-perps USDC to XYZ. Every payment, account setup and allocation requires its own reviewed wallet signature. No trade opens as part of funding.

The funding plan is not an execution price quote for the subsequent hedge. Existing live trade checks still enforce asset identity, actual fills, order depth, slippage, 1× margin and separate balances. Full hedge funding requires at least 11 USDC for spot and 13 USDC for collateral after routing costs. Funding-only tests allow smaller deposits and explicitly do not claim a hedge can be opened. Hyperliquid minimum spot/perp orders make a complete 1× round trip impossible on $10 total.

## Validation and recovery

- Only native HYPE input, the connected wallet as recipient, chain 99901 and pinned Relay routing contracts are accepted. No arbitrary approvals, external destination addresses or multi-step signature routes are supported.
- Quote validation checks source/destination currencies and decimals, exact input/value, a 50 bps slippage ceiling, settlement request ID, bridge payout/refund recipients, router call structure and deposit calldata. Router, swap adapter and depository runtime bytecode are pinned to the code observed at Elysium block 13874654. Unsupported route changes fail before a wallet request.
- Wallet/network and quote expiry are checked before execution. The EVM call is simulated and gas estimated; the transaction uses a bounded gas limit and maximum gas price. Keep at least 0.005 HYPE after the worst-case gas spend. The plan reserves at least 0.01 HYPE.
- Browser journaling records the nonce and reviewed transaction before requesting a signature. Web Locks and unresolved records prevent concurrent funding/trading in other tabs sharing this browser storage. Other devices and external applications are outside this lock.
- An Elysium receipt alone does not confirm funding. Reconciliation checks wallet/nonce/calldata/value, two canonical confirmations, Relay's exact incoming transaction and destination chain, final status and fill hash, and the actual destination balance increase. Delayed/failed routes remain locked; `failure` is not a refund. Refunds may arrive as Elysium USDC.
- Unknown submissions require the wallet transaction hash. Unknown internal transfers require the Hyperliquid transfer hash and an exact nonce/sender/recipient/amount/DEX match in account history. Never automatically resubmit an uncertain operation. Retain browser history and export it before changing devices.
- USDC allocations use master-wallet `sendAsset` signatures to the same address only. New `default` accounts can explicitly select Standard (`disabled`) mode using `userSetAbstraction`. Reallocation is blocked while native/XYZ positions or orders are present. Existing unified/portfolio accounts must be managed through Hyperliquid before using this workflow.

## Current external dependencies and limits

Relay's unauthenticated `/quote/v2` endpoint remains supported but is deprecated: throttling begins 2027-01-09 and retirement is 2027-02-23. `/quote/v3` returned HTTP 401 without an API key during this implementation. The adapter fails closed at the announced v2 retirement date. A Relay project API key and tested v3 response adapter are required before that migration; never expose the API key in the frontend. Status checks use `/intents/status/v3` today.

This release integrates deposits, account setup, and internal USDC allocation. The exit guide uses the existing reduce-only close and spot sale controls. Final cross-chain withdrawal/swap back to HYPE is guided through Relay's interface; it is not executed by this deposit adapter. Server-held master-wallet custody, premium automatic trading and funded mainnet certification are unchanged.

Live quotes and read-only balances were checked, and wallet submissions/settlement were exercised with browser fixtures. A quote and successful simulation do not establish a real bridge fill. No real transaction was sent during implementation. The operator's live-test budget is $10 in native HYPE on Elysium, including costs; it can fund only partial funding-route validation, not the complete matched hedge.

Primary references:
- https://docs.relay.link/references/api/get-quote-v2
- https://docs.relay.link/references/api/get-quote-v3
- https://docs.relay.link/references/api/get-intents-status-v3
- https://github.com/relayprotocol/relay-periphery
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/exchange-endpoint
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/error-responses

## Prepared signing links

A browser-only fragment such as `#funding=hyperliquid&asset=BTC&wallet=0x...&budget=0.15&cap=10` opens the Live trading page with a selected wallet, destination, total HYPE budget and USD cap. The fragment is not transmitted to the server. It carries no calldata or approvals. Page load never connects a wallet, requests a quote, asks for a signature or sends a transaction automatically.

The connected account must match the link. Quotes are generated on request and must be refreshed after expiry. Gas is checked both against the HYPE gas budget and the USD cap using the quote's HYPE price. A recorded submission prevents reusing that prepared request in this browser, including after reload. Dollar costs cannot be guaranteed against price changes after the quote; the UI states the quoted-price basis. An unfunded wallet can review quotes but must have sufficient Elysium HYPE before signing. Nothing authorizes moving funds from the earlier operator test wallet.

## Funded-account onboarding

The funding panel shows deposit, account mode, and USDC allocation as separate steps. A deposit can arrive in Unified mode. New default, Unified, Portfolio-margin and legacy DEX-abstraction accounts can review a switch to Standard directly in HEDGED. The review records the source mode; fresh mode and exposure checks run before signing and before submission. Unknown modes, mode drift and positions or open orders block the action. Standard mode must be observed after submission before it is reported confirmed; an uncertain result locks further submissions until reconciled.

Funding, account-mode and allocation reviews use a modal with an explicit acknowledgement and a named signing action. Opening setup or allocation review does not switch networks or request a signature. Wallet rejections and API failures remain visible. Returning to the tab or refreshing the main balances also refreshes funding state.

Suggested allocations use existing spendable USDC in either direction, rounded down to six decimals. Crypto accounts below 24 USDC and without existing exposure cannot open a new complete hedge through these controls; the existing 11 USDC spot / 13 USDC collateral-and-buffer requirements are shown before entry. Small setup and allocation tests remain available. This is a conservative funding floor, not a guarantee of executable size: live lot precision, liquidity, fees and collateral checks still apply.

Run `TEST_URL=http://127.0.0.1:PORT/ node tests/onboarding-browser.mjs` for the funded Unified-account regression, including rejection, mode drift, exposure appearing during signing, uncertain submission reconciliation, allocation and a subsequent external deposit. All signatures and exchange responses in that test are fixtures; it sends no mainnet transactions.
