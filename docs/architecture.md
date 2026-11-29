# HEDGED architecture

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

## Full hedge scenarios

`src/hedge-scenario.mjs` adds a research-only decomposition to the economics graph. Inputs are the stock's end-date percentage move and the change in the perpetual premium in percentage points. Premium compares the perpetual mark with the indexed token price divided by its wrapper multiplier. Both interpolate linearly over the selected planner horizon. The default is zero change, preserving the planner's original result.

The graph shows gross stock P&L, gross short P&L and combined net. Net adds those legs and modeled funding, then subtracts both sides' spot slippage, actual reference book spread, entry/exit spot and perpetual fee estimates, and the planner's bridge/gas estimate exactly once. Exit fees scale with scenario prices. Funding stays at entry notional, a labeled simplification; the wrapper multiplier and absolute book spread stay fixed. Entry quotes remain indicative rather than executable.

The price-gap effect is a decomposition of the two price legs, not additional income: matched shares × (entry dollar gap − exit dollar gap). The remaining contribution is rounded-off exposure × underlying price change. The stock-only comparator holds the same spot quantity, leaves remaining capital idle, and uses the same bridge/gas estimate. Its difference from combined net shows the hedge's effect, including sacrificed rally gains.

The full scenario path checks indicative short equity against maintenance at each sample. A breach marks the continued graph as hypothetical, not a surviving trade. Existing paper-entry eligibility failures are displayed prominently; graph controls never change an order, paper entry, or the planner's unchanged-price baseline. Unit tests reconcile default net, falling/rising hedges, favorable/adverse convergence, fee accounting, residual exposure and margin failures.

The economics panel defaults to a net-only chart so large offsetting gross legs cannot flatten the net line. Users can explicitly reveal the hedge legs. A net equation, total-capital return and shortfall/surplus make the result readable. Profit thresholds give alternative requirements at the inspected day: required average funding with end prices held fixed, or the additional drop in the exit perp premium with funding held fixed. The latter accounts for the resulting change in exit fees. These are mathematical thresholds, not predictions or automatically selected profitable scenarios. Entry/margin failures remain visible independently of net arithmetic.

## EQUIC utility and scanner

EQUIC is the user-selected ticker. The utility page describes the intended token purposes: dollar-priced Pro subscriptions payable in EQUIC or USDC, membership locking for defined service allowances, and platform-fee discounts. These token integrations are explicitly inactive: no token chain/address, payment recipient, lock contract, pricing, allowance/term schedule or fee policy is configured. No token deployment, payment collection, staking yield, revenue distribution or builder-fee change is part of this release. Basic research and trading remain accessible.

The free scanner uses existing GET-only detail endpoints for NVDA/MU and evaluates nine configurations per asset (50/60/65 percent spot, 7/14/30 days) for the user's chosen capital. Its model, costs and eligibility checks are shared with the planner. Matches require both positive net and the user's minimum total-capital return. ETF proxies, absent/stale data and failed entry checks never qualify. Historical observed funding is shown separately and does not replace the current-rate assumption. Candidate inspection loads the planner but never opens a position or submits an order.

Scanner rules are browser-local; exports contain public model snapshots. In-page monitoring refreshes at most once per minute while the scanner is visible; navigation stops it and returning/reloading requires explicit restart. Alerts deduplicate already-matching configurations and are limited to ten local messages. No background service, server notifications, autonomous trading agent, paid entitlement or artificial token balance is introduced. Persistent monitoring and bounded automation remain explicitly planned Pro services.
