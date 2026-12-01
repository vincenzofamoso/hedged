export const sections=[
 {title:'Start here',pages:[
  {slug:'',file:'README.md',title:'Introduction',description:'What HEDGED does, how the workspace fits together, and where to begin.'},
  {slug:'getting-started',file:'getting-started.md',title:'Getting started',description:'Connect a wallet, understand the account setup, and prepare to research or trade.'},
  {slug:'supported-markets',file:'supported-markets.md',title:'Supported markets',description:'Crypto, equity and research-only markets, asset identities, and hedge conversions.'}
 ]},
 {title:'Funding & trading',pages:[
  {slug:'funding',file:'funding.md',title:'Fund your account',description:'Route Elysium HYPE into USDC, track settlement, and preserve gas.'},
  {slug:'account-allocation',file:'account-allocation.md',title:'Account mode & allocation',description:'Standard mode, separate venue balances, and spot/collateral allocation.'},
  {slug:'open-a-hedge',file:'open-a-hedge.md',title:'Open a hedge',description:'Review spot, verify the actual fill, configure leverage, and open the matching short.'},
  {slug:'close-a-hedge',file:'close-a-hedge.md',title:'Close & reconcile',description:'Close the short reduce-only, unwind spot, and reconcile uncertain operations.'},
  {slug:'fees-and-minimums',file:'fees-and-minimums.md',title:'Fees, minimums & sizing',description:'Budget versus spend, fee reserves, lot precision, and minimum-order edge cases.'}
 ]},
 {title:'Research & monitoring',pages:[
  {slug:'positions',file:'positions.md',title:'Positions & earnings',description:'Read wallet holdings, hedge status, live funding rates, and settled funding payments.'},
  {slug:'funding-mechanics',file:'funding-mechanics.md',title:'How funding works',description:'Funding direction, oracle-based payments, projections, and worked examples.'},
  {slug:'research-and-scanner',file:'research-and-scanner.md',title:'Research & scanner',description:'Planner assumptions, opportunity scanning, scenario analysis, and saved rules.'},
  {slug:'funding-history',file:'funding-history.md',title:'Historical funding',description:'Use the hourly archive, coverage information, funding-only model, and CSV exports.'}
 ]},
 {title:'Reference',pages:[
  {slug:'wallet-and-permissions',file:'wallet-and-permissions.md',title:'Wallet & permissions',description:'Injected wallets, short-lived trading authorizations, local journals, and revocation.'},
  {slug:'troubleshooting',file:'troubleshooting.md',title:'Troubleshooting',description:'Diagnose balance, minimum-size, setup, position, provider, and reconciliation errors.'},
  {slug:'risks-and-limitations',file:'risks-and-limitations.md',title:'Risks & limitations',description:'Non-atomic legs, liquidation, funding changes, basis risk, and data limitations.'},
  {slug:'api-and-data',file:'api-and-data.md',title:'Read-only API & data',description:'Public data endpoints, freshness, wallet snapshot semantics, and error handling.'},
  {slug:'roadmap-and-status',file:'roadmap-and-status.md',title:'Product status',description:'Available features, known limitations, and planned holder/Telegram automation.'},
  {slug:'glossary',file:'glossary.md',title:'Glossary',description:'Definitions of the trading, funding, account, and data terms used in HEDGED.'}
 ]}
];
export const pages=sections.flatMap(section=>section.pages.map(page=>({...page,section:section.title})));
export const reviewed='2026-12-01';
