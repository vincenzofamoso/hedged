# Markdown documentation site

The user handbook lives in `docs/handbook/`. Its 18 allowlisted articles are defined in `manifest.mjs` and indexed in GitBook-compatible `SUMMARY.md`; `.gitbook.yaml` points to that root. Existing engineering/operations documents outside the handbook are not automatically published.

The reading layout follows the requested GitBook pattern while retaining HEDGED's violet palette and brand: grouped left navigation, a readable center article, right section links, and a collapsed mobile navigation. Body copy is 16px with a larger introduction. A local light/dark preference, keyboard search, stable headings, adjacent-page links and raw Markdown actions support long-form reading. No generated artwork is needed for the docs UI.

`npm run build` builds the React application, generates the documentation pages and bundles the public Worker. `scripts/docs-generator.mjs` renders Markdown with raw HTML disabled, resolves allowlisted internal page links and verifies section anchors. Invalid page links, fragments or source-title mismatches fail the build. Markdown exports and search text use the same source articles as the HTML.

The generator emits `/docs/`, article directories, `/docs/markdown/*.md`, a search index, `llms.txt` and a complete Markdown export. `src/docs-routes.mjs` handles slash normalization, direct page refresh, HEAD, content types and unknown routes. Redirects remain relative so both canonical root hosting and the existing `/equic/` adapter work. The development server uses the same generator and routing helper; restart it after handbook source edits.

Documentation is readable and navigable without JavaScript. JavaScript adds same-origin search, clipboard export, theme preference and active-heading indication. The CSP disallows inline scripts and direct Web3 provider requests, while retaining the website's existing Cloudflare beacon/rum allowlist. No wallet connection or market request is needed to read a guide.

The release documents the known fee-adjusted minimum-order limitation accurately; it does not change order sizing, execute recovery trades or enable planned automation. No announcements are posted by the docs build. The launch copy is local release preparation until the exact commit is deployed and public article URLs are verified.

Checks: `npm test`, `npm run build`, `TEST_URL=http://127.0.0.1:PORT/equic/ npm run test:docs-browser`, and the existing application browser regression. Tests cover Markdown safety, routing, links, exports, search failure/recovery, themes, mobile widths and no-JavaScript reading.
