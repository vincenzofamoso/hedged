# Wallet & permissions

HEDGED's manual trading interface uses the wallet connected in your browser. The main wallet signs the relevant account authorization or transaction. Connecting or reading account data is separate from permission to trade.

## Connection and read-only access

An injected EVM wallet exposes the selected public account to the application after you approve connection. Positions uses that address to read public balances, perpetual positions and funding history.

Moving between Positions and Live trading retains the current in-memory connection. Switching accounts invalidates account-specific snapshots and trade reviews. A full reload can require reconnecting the provider.

WalletConnect QR pairing is not implemented. Use a compatible extension or the wallet's own browser when a standard mobile or Telegram browser cannot inject a provider.

## Hyperliquid trading authorization

For each reviewed Hyperliquid action, HEDGED creates a temporary API-wallet key in browser memory. The main wallet signs a five-minute authorization under the `HEDGED` permission name. The page checks the registered expiry before using the key for the reviewed action.

API-wallet permissions allow trading and position management; they do not allow withdrawals. This is still a meaningful trading permission, so inspect it before signing. Replacing a named grant can affect another tab or tool using the same permission name.

The temporary key is not sent to the HEDGED server or persisted in local storage. It is discarded after the action. If authorization succeeds but the order does not proceed, the application does not keep a reusable secret to resume the old action later.

## Settings and orders are distinct

A signature can authorize a trading key, change isolated leverage, allocate USDC or submit an actual order. These actions have different effects.

| Action | What it confirms |
| --- | --- |
| Connect wallet | The browser can access the selected public account |
| Approve temporary API wallet | The short-lived trading permission was granted |
| Set isolated 1× leverage | The market's margin configuration was changed |
| Submit spot/perpetual order | An order was sent, with its own execution outcome |
| Confirm a fill | The venue reports an actual executed quantity |

Read the review title and result, then verify the actual venue position. An authorization or settings confirmation alone does not produce funding earnings.

## Elysium token permissions

Supported equity swaps can require exact token allowance to Permit2 and a finite router permission before the swap. These are separate from the final transaction that exchanges the assets.

The review shows the relevant spender, amount, expiry and output bounds. HEDGED does not request an unlimited allowance as part of this supported flow. Native-HYPE funding uses its separately validated route and gas bounds.

## Local operation journal

The browser records reviewed operations before requesting submission. Pending or unknown outcomes block further actions until reconciled. The journal can include public transaction hashes, client order IDs, nonces, amounts and operation states.

The journal is browser-local and user-editable. It supports recovery but is not a tamper-proof trading audit. Another device or the venue's own interface can submit actions outside the current browser's locks and history.

Export activity before switching browsers or clearing storage. Clearing a warning does not cancel a transaction or prove that an order failed.

## Revocation and account management

Use Hyperliquid's own API permission settings to inspect or revoke named grants. Disconnecting the website removes the browser connection but should not be confused with revoking a venue permission that has not yet expired.

Manage unrelated positions or unsupported account modes through the venue. HEDGED will require fresh account and review checks when you reconnect.

The planned holder/Telegram wallet service has separate custody and automation design considerations. It is not activated by using the manual wallet interface. See [Product status](roadmap-and-status.md).
