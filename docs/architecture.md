# Equity Carry v2

## Operating boundary

A research terminal with a separate wallet-controlled live desk. The server has no private keys, custody or write endpoints. `api()` accepts GET only and providers/asset IDs are allowlisted. Live wallet signatures, approvals, swaps and Hyperliquid orders are executed in the browser after explicit review. See `live-execution.md`. Paper state belongs to the current browser; exporting and importing is explicit. A paper result is not proof of executable profitability.

## Data

- Elysium chain 99901, official RPC and canonical ERC-20 gateway: `calculateL2TokenAddress` plus deployed bytecode check, cached ten minutes.
- Hyperliquid `metaAndAssetCtxs` for the xyz deployer: mark, current funding, leverage and size precision. `l2Book` for both-side market depth. `fundingHistory` paginated, deduplicated and bounded to 30 days.
- DexScreener address-specific Elysium pairs. Only the registry token as base and the configured USDC as quote qualify. Highest reported liquidity wins. Prices remain indicative indexed references, not spot execution quotes.
- Backed issuer public multiplier API, network HyperEVM. A positive pending multiplier blocks new entries. Missing ratios fail closed. Ratio changes after entry invalidate closing reconciliation.

The wrapped HyperEVM parent addresses were identified from Hyperliquid spot metadata, then mapped through the Elysium gateway. General xStocks product addresses refer to different unwrapped contracts and are deliberately not substituted. NVDA and MU have corresponding equity perps. SPY/SP500 and QQQ/XYZ100 are index proxies and remain research-only.

Provider requests have timeouts, cache TTLs and coalescing. Connected public wallet addresses are sent to the RPC and Hyperliquid to retrieve balances and account activity. A failure shows unavailable data; the UI never silently replaces it with fixtures. Deterministic fixtures exist only in tests.

## Accounting

Underlying short shares = spot token quantity × wrapper ratio, rounded down to the perpetual size precision. The residual is shown in entry review. Perpetual notional must meet the $10 venue minimum. Modeled spot fills apply explicit slippage; perpetual fills walk the observed book. Costs cover both legs and both directions, plus a user-entered bridge/gas estimate.

Projected funding holds the current rate and entry notional constant. The current and observed annualized rates are simple extrapolations, not APY. Paper marks use published hourly rates after the open timestamp, at fixed entry notional because historical oracle notional is unavailable in the funding endpoint. Missing hours are counted. Spot and perpetual P&L are reported separately. An unchanged-price immediate close reconciles exactly with the planner's round-trip cost estimate.

Position sizing is capped at 2% of indexed spot-pool liquidity. Short leverage cannot exceed 3× or venue maximum; indicative maintenance-margin room must be at least 15%. Maintenance uses the base maximum-leverage approximation, not full tiered exchange liquidation calculations. No intrahour margin-path simulation or cross-venue collateral transfer is modeled. This is stated in the UI. A detected margin breach blocks a reconciled close; export remains available.

Entry reviews recheck feeds and invalidate at >0.1% fill movement or wrapper-ratio changes. Exit reviews recheck accounting and require another confirmation if modeled net moves more than $0.05. These paper flows do not perform financial actions. The separate live desk does.

## Hosting and state

React/Vite frontend; a Cloudflare Worker serves embedded build assets and the read-only API. No database or secret is required. `server.mjs` provides local Vite/API development. The Worker emits CSP and no-sniff headers. Sites is owner-private by default.

The browser ledger is limited to 100 positions and 2 MB imports. Invalid saved data is preserved until explicit reset, with a recovery export. Imported ledgers are user-editable and never presented as audited performance.

## Verification

`npm test`: accounting, rounding, funding boundaries/gaps, invalid inputs, stale/depth/liquidity gates, backup validation and API behavior.

`npm run test:browser`: deterministic open → reload → close → export/import, proxy/size restrictions, keyboard dialog dismissal, six viewport widths, plus a live upstream NVIDIA smoke check.

`npm run build`: Vite then bundled Worker. The exact committed source is pushed to GitHub, then published to ExitPump through luma-deploy.
