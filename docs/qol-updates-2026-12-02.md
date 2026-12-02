# Small HEDGED updates, 2026-12-02

## 1. Fee-aware spot entry

The HyperCore spot review subtracts the existing conservative 1% fee reserve from the full-fill quantity before computing the short lot. Existing available spot and an existing short are included. The same check runs at final confirmation and after wallet authorization. Actual short orders continue to use refreshed credited holdings.

At the regression fixture's BTC prices (spot ask 60,723 USDC and short bid 60,721), an 11 USDC budget buys a gross 0.00017 BTC. A 1% reserve leaves 0.0001683 BTC, rounding to a 0.00016 BTC short below the opening minimum. The review blocks that entry and estimates a minimum spot budget of 11.10 USDC at that quote, plus separate collateral. The estimate is rounded upward, does not change the entered amount, and is not a fill guarantee. Partial IOC fills can still leave a smaller holding. The actual-holding short check also runs before a leverage-only review.

Validation: 151 unit tests at the first commit; 80 native crypto and 27 equity trading browser checks, with intercepted signing/exchange responses and no production trades.

## 2. Workspace URLs

Page and selected market are encoded in a fragment, for example `#live?asset=BTC` and `#history?asset=MU`. Reload, direct links, browser Back/Forward and in-page market changes use the same validated state. Unknown routes and markets fall back safely; research proxies cannot become live execution routes. Prepared funding fragments retain their original wallet, budget and spending cap. Navigation does not connect or sign automatically.

Validation: three additional route unit tests, 17 navigation browser checks, 19 connected-wallet Positions checks, and 27 prepared-funding flow checks.

## 3. Load secondary code on demand

Trading, Positions, funding history, scanner, token and Premium views are separate imports. The shared wallet provider stays outside these views. A delayed download preserves navigation, while a failed download shows a reload action and the reminder to reconcile pending activity. URL funding-amount validation was separated from the full bridge decoder without changing its validation rules.

Production-build measurement after updates 1 and 2 versus after splitting:

| Initial entry JavaScript | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Uncompressed bytes | 816,677 | 309,275 | 62.1% |
| Gzip bytes | 254,431 | 99,399 | 60.9% |

These are entry-bundle download sizes, not measured load-time improvements or the total size of every page. The browser test checks that secondary modules are absent from the first page's requests, enforces a 350 KB entry budget, opens a deferred view, and tests delayed/failed chunk recovery.

Final predeployment validation: 154 unit tests, 417 application/browser checks across trading, funding, navigation, Positions, research, history, scanner, documentation and loading, plus seven local draft-library checks. The history/Premium regression runs against an explicitly isolated fixture backend with synthetic history and execution, collection and bot polling disabled. General research also completed a live read-only NVDA-feed check.

Three text-only release drafts are in `marketing/qol-updates-20261202/`, IDs HEDGED-QOL-001 through HEDGED-QOL-003. They are generated drafts, not scheduled or published. The local review library is outside the website build. Publication should follow verified production deployment.
