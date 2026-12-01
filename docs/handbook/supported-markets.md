# Supported markets

HEDGED distinguishes an asset's display symbol, actual spot representation and perpetual contract. Matching a ticker alone is insufficient: balances, order books and orders must refer to the intended asset identity and unit conversion.

## Crypto markets

The registry currently includes 15 matched crypto routes. Spot is held on HyperCore and hedged with the corresponding native perpetual. Unit representations can have custody and redemption mechanics separate from the original asset.

| Research asset | HyperCore spot symbol | Perpetual | Perpetual units per spot token |
| --- | --- | --- | --- |
| BTC | UBTC | BTC | 1 |
| ETH | UETH | ETH | 1 |
| SOL | USOL | SOL | 1 |
| HYPE | HYPE | HYPE | 1 |
| PURR | PURR | PURR | 1 |
| FARTCOIN | UFART | FARTCOIN | 1 |
| PUMP | UPUMP | PUMP | 1 |
| SPX | UUUSPX | SPX | 1 |
| BONK | UBONK | kBONK | 0.001 |
| XPL | UXPL | XPL | 1 |
| 2Z | UDZ | 2Z | 1 |
| MON | UMON | MON | 1 |
| ZEC | UZEC | ZEC | 1 |
| AVAX | UAVAX | AVAX | 1 |
| VIRTUAL | UVIRT | VIRTUAL | 1 |

Market availability depends on current venue metadata, liquidity and data freshness. Being present in the registry does not imply a profitable rate or an executable order at every size.

### Why BONK is different

The kBONK perpetual uses thousand-token units. A spot holding of 1,000 BONK corresponds to one kBONK perpetual unit before lot rounding. HEDGED applies the pinned 0.001 conversion rather than treating the two displayed symbols as interchangeable quantities.

### Identity checks

Crypto quotes verify the pinned spot token ID, token index, USDC quote identity, pair index, pair name and precision against venue metadata. Positions also identifies spot price contexts by their explicit coin name. A token's position in a metadata array is not a reliable substitute for its market identifier.

## Equity execution

| Underlying | Wrapped spot token | Spot execution | Perpetual |
| --- | --- | --- | --- |
| NVIDIA | wNVDAx | Elysium | xyz:NVDA |
| Micron | wMUx | Elysium | xyz:MU |

The wrapped stock quantity is converted into perpetual units using the current issuer multiplier. HEDGED checks the configured bridge mapping and supported pool identity before live execution. A changed or pending wrapper multiplier can block a new entry.

Wrapped equities introduce issuer, custody, redemption and eligibility considerations. A pool reference price is not a guaranteed execution price, and matching the underlying symbol does not remove wrapper or basis risk.

## Research-only proxies

SPY and QQQ appear in research with XYZ index perpetual references. They are explicitly proxy markets and do not qualify as the supported matched-equity execution routes. They are excluded from Live trading and the matched-market scanner universe.

## Positions outside the registry

The Positions page preserves open native or XYZ perpetual positions even when a market is not a supported HEDGED matched route. Such a row may have unavailable spot data or an unmatched status. Manage unsupported routes through the venue's own interface.

The page does not claim to inventory every token, chain, subaccount or perpetual venue associated with the same person. Its scope is the connected account's native/XYZ perpetuals and supported matched spot balances.

## Reference sources

- [Unit representation documentation](https://docs.hyperunit.xyz/)
- [Hyperliquid asset identifiers](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/asset-ids)
- [xStocks information](https://xstocks.com/)

Continue to [Fees, minimums & sizing](fees-and-minimums.md) to understand why matched identities still need careful order sizing.
