# HEDGED launch readiness

Status checked November 29, 2026. The free research, scanner and wallet-controlled trading application is publicly deployed at https://hedged.cash/. Funded mainnet execution has **not** been verified and remains the release acceptance hold. This document supersedes the retired paper-portfolio portions of the earlier platform audit.

## Completed checks

- Production service enabled at boot, active with automatic restart, non-root execution, no new privileges, strict filesystem protection and a 512 MB memory bound. Managed deployments retain rollback releases and check health.
- Origin certificate valid through February 27, 2027; certificate renewal timer active and domain-specific Nginx reload hook installed.
- An unmocked public Chromium session received all 19 available research markets and completed a scan of 153 configurations with zero unavailable markets at the time of checking.
- The browser successfully read the Elysium chain ID (99901) and Hyperliquid metadata directly, verifying the configured CSP and browser cross-origin access needed by the wallet client.
- Public scanner-to-calculator-to-BTC-live navigation worked. All five pages were checked at mobile and desktop widths, without JavaScript errors or horizontal overflow.
- Read-only $15 stock entry and reverse quotes succeeded for both NVDA and MU. These are transient quotes, not fill guarantees.
- 58 unit tests and 197 browser checks pass after the dependency patch. Wallet test signatures and fills are simulated. Earlier isolated-fork stock round trips remain a separate validation layer, not mainnet evidence.
- Full and production-only npm audits report zero known vulnerabilities after overriding the Hyperliquid SDK's Valibot dependency to the patched 1.4.2 release. SDK 0.32.0 is retained to avoid an unrelated trading-interface upgrade. Advisory: https://github.com/advisories/GHSA-5qjj-4xww-7phc .

## Funded acceptance test: requires owner input

No wallet has been selected or funded for this test and no financial action is authorized by this document. Obtain the exact wallet and an explicit maximum test-capital budget first. Never request a seed phrase or private key in chat.

Proposed budget: up to $100 total allocated test capital, spot entries at most $15 each, tested sequentially. This is a capital ceiling, not an expected expense. Reuse capital after closing each test. Before funding, inspect the selected wallet and prepare the exact venue allocation and gas/bridge quotes within the approved ceiling; seek a revised limit if it cannot fit. No unrelated wallet funds may be used.

Requirements:

- Owner-controlled injected EVM wallet, or a specifically selected existing authorized signer with a protected signing interface. Read-only address access cannot sign a test.
- Hyperliquid Standard account mode, with separate native spot USDC, native perpetual USDC and XYZ perpetual collateral. Elysium requires USDC and HYPE for gas. The account may also require Hyperliquid onboarding before API-wallet authorization.
- Current executable quotes, minimum sizes, sufficient hedge collateral and acceptable exit depth for the chosen size. Never weaken these gates to force a test.

Run through the deployed UI, one market at a time: buy spot, confirm actual balance/fill, set isolated 1× leverage, open the matching short, verify actual venue position, close reduce-only, then sell spot. Test BTC and both equity routes. Record transaction hashes/order IDs, exact fills, fees and residual balances. Confirm no live short or open order remains; disclose any unsellable spot dust and reconcile all uncertain operations before another submission. An aborted or rejected trade is not a passing round trip.

The owner may sign each reviewed action in their wallet, or explicitly authorize the selected protected signer to execute the bounded test. The current site needs a desktop injected wallet or a wallet's in-app browser; a normal Telegram/Safari browser without an injected provider cannot trade. WalletConnect QR pairing is not implemented.

Acceptance is complete only when actual confirmations and the final account state are reconciled. Do not call the entire trading platform mainnet-verified until this hold is resolved.

## Scope decision

Default launch scope is the free platform: research, scenarios, scanning and reviewed wallet execution. Token access, payment collection, membership locks, discounts, persistent Pro monitoring and automated hedge management remain planned and visibly inactive. They are not prerequisites for the free release. Including them requires an explicit scope decision plus token/chain, pricing, payment recipient, membership rules and notification/automation requirements before contracts or payments are enabled.

## Operations

Run `sudo luma-deploy check equity-carry` for production health and `sudo luma-deploy status equity-carry` for the exact release. Builds use the pushed main-branch commit and managed retention. The health endpoint checks application availability, not upstream trading liquidity. Re-run the public market/scan checks before announcing availability. Do not infer fill capacity from the health endpoint or research price feeds.
