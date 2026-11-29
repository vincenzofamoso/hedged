# HEDGED crypto expansion — 2026-11-29

15 crypto spot/perpetual matches accompany NVDA and MU; SPY and QQQ remain research-only proxies. Registry entries pin HyperCore spot token ID, token index, USDC pair index, name and size precision. Native perpetual IDs are resolved from current metadata, including BTC asset 0. Spot orders use 10000 + pair index. Same-name tokens are not sufficient matches: PUMP uses UPUMP, FARTCOIN uses UFART, MON uses UMON. BONK pairs UBONK with kBONK at 0.001 perpetual units per spot token.

Crypto: BTC, ETH, SOL, HYPE, PURR, FARTCOIN, PUMP, SPX, BONK, XPL, 2Z, MON, ZEC, AVAX, VIRTUAL. Each is subject to fresh metadata, book depth, available collateral and venue rules. Listing is not evidence of profitability. AVAX and smaller books can fail the depth/spread screen.

Research uses actual two-sided HyperCore spot depth, with a paper cap of 10% of the smaller side within 1% of mid. Both modeled spot fills must fit observed book prices within the user-entered slippage allowance. Equity pool limits retain their previous 2% indexed-liquidity rule. All 17 matched markets feed the scanner's 9 configurations each. Existing portfolio storage stays compatible.

Live crypto trades use native spot IOC limit orders and native perpetual isolated 2x orders. Reviewed buy sizing reserves 1% for fees without exceeding the USDC budget. This is a conservative buffer, not a claimed fee quote. Spot fees can reduce the actual acquired token quantity: the hedge always uses the refreshed available balance. Both legs settle separately. Partial fills remain partial; unknown responses block further submissions across reloads until reconciled. Native orders use the existing temporary API-wallet signing flow, exact approval-expiry checks and in-memory keys. No keys are saved.

Only explicitly reported Standard (`disabled`) account mode is supported by the native crypto flow. Unified and portfolio-margin modes share collateral and cannot be treated as two independent cash balances. `default` and discontinued DEX-abstraction modes also fail closed. Account settings, deposits and withdrawals remain on the official Hyperliquid interface; this app does not change them automatically.

No real trades were used for verification. Unit tests, mocked signed browser transactions and live read-only data checks establish implementation behavior, not funded execution or profitable returns.

Primary references:
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/asset-ids
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/tick-and-lot-size
- https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint/spot
- https://hyperliquid.gitbook.io/hyperliquid-docs/trading/account-abstraction-modes
- https://docs.hyperunit.xyz/unit/about-unit/supported-assets/

## Brand asset
Generated with the built-in image-generation tool, transparent PNG. Project source: `public/brand/hedged-mark.png`; favicon is a format/size derivative, with alpha preserved. Both are embedded as binary assets by the production build.

Prompt: Create a polished standalone HEDGED logomark for a light-theme spot/perpetual hedging platform. A bold geometric H formed by opposing interlocking ribbons, balanced negative space, violet #7960db and ink #282631, subtle lighter violet accent, precise softened edges. One centered symbol, transparent square background, no text, coins, generic shield or extra icons. Recognizable at favicon size.
