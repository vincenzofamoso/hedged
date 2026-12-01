# Research & scanner

Markets and Scanner help evaluate a proposed hedge before a live order is prepared. They use current observations and explicit assumptions. They do not submit trades, guarantee fills or rank investments for suitability.

## Research a market

Choose an asset in Markets and inspect the spot representation, perpetual, conversion ratio, funding and available liquidity. Crypto references use live spot books. Equity references use indexed pool information and issuer/bridge checks; the executable swap quote is obtained separately in Live trading.

The identity panel explains what the long and short legs represent. A research-only proxy does not become a supported execution route merely because its chart is available.

## Planner inputs

| Input | What it changes |
| --- | --- |
| Total capital | Budget used to model spot, collateral, costs and reserves |
| Spot allocation | Portion of capital used for the modeled spot leg |
| Holding period | Time over which the current-rate funding assumption is projected |
| Spot/perpetual fee assumptions | Estimated entry and exit costs for each leg |
| Slippage assumption | Estimated adverse execution movement |
| Bridge and gas | Fixed costs added to the modeled round trip |

Adjust the assumptions for the venue, account tier, route and expected order size. Planner fee inputs are estimates; the live wallet review and actual fills can differ.

## Eligibility and depth

The model checks identity, data freshness, precision, minimum short notional, liquidity, costs and collateral assumptions. It inspects both sides of the perpetual book because entering a short is not enough if the proposed size cannot later be bought back within the model's constraints.

Crypto research uses actual spot-book depth rather than inventing a pool-liquidity figure. Equity references remain indicative until the supported live swap route is quoted and simulated.

A warning or unavailable field can make a configuration ineligible. A research result is not an exemption from the live trading checks.

## Funding and scenario outputs

The planner separates projected funding, modeled round-trip costs and estimated net carry. The default current-rate projection assumes the observed rate continues for the chosen period.

The scenario tools let you inspect changes in the underlying price, basis and funding assumptions. They explain how price P&L and funding can interact; they do not reconstruct a path of fills, liquidations or future rates.

An illustrative stress check estimates the short's equity as price rises. Spot gains do not automatically move into isolated short collateral. A displayed trigger or price-rise room is not guaranteed liquidation protection.

## Run the scanner

Choose a capital amount and minimum return threshold, then select **Scan now**. The matched universe currently includes 15 crypto markets and two supported equities. The scanner evaluates three spot allocations, 30%, 40% and 45%, across 7-, 14- and 30-day horizons.

That produces up to nine configurations per matched market, or 153 across the current 17-market universe. Missing or stale data can reduce the configurations actually evaluated. SPY and QQQ proxies are excluded.

A match needs an eligible model, positive estimated net carry and a return meeting your selected minimum. A high gross rate alone does not qualify a candidate if costs, data quality or other checks fail.

## Inspect and save results

Selecting a candidate loads the market and model assumptions for further inspection. It does not acquire spot, allocate funds or open a short.

Scanner rules can be saved in the current browser. The monitor can run checks while the page remains open and visible, with alerts shown in the interface. Leaving the page or closing the browser is not equivalent to running a server-side trading service.

Exported model results are snapshots of the calculation inputs and observations. Keep them separate from a wallet performance record.

## A useful interpretation order

1. Verify the asset mapping and current data.
2. Inspect depth and estimated entry/exit costs.
3. Compare the result with historical funding and missing observations.
4. Stress the assumptions that drive the estimated profit.
5. Obtain fresh live quotes and check actual post-fee sizing before signing.

Continue with [Historical funding](funding-history.md) for the archive and its different modeling assumptions.
