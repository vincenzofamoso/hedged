import React from 'react';
import {LINKS} from './registry.mjs';
import {accountModeLabel,fundingProgress,setupModes,suggestedAllocation} from './funding-progress.mjs';
const dollars=n=>Number(n).toLocaleString('en',{minimumFractionDigits:2,maximumFractionDigits:2});
export default function FundingSteps({balances,core,busy,pending,onSetup,onAllocate}){
 const p=fundingProgress(balances,core),allocation=suggestedAllocation(balances,core);
 if(!p)return <div className="funding-next"><h3>Checking your next step</h3><p>Loading your account mode and available balances. If this fails, use Refresh funding balances below.</p></div>;
 return <section className="funding-next" aria-label="Hedge setup progress"><h3>{p.ready?'Funding setup complete':p.funded?'Funding received. Finish setup.':'Start with funding'}</h3>
 <ol className="funding-steps">
 <li data-complete={p.funded}><b>1. Fund Hyperliquid</b><span>{p.funded?`${dollars(p.hl)} USDC available. Your deposit has arrived.`:'No USDC detected on Hyperliquid. Use the HYPE funding form below, or refresh after a deposit.'}</span></li>
 <li id="hyperliquid-account-setup" data-complete={p.standard}><b>2. Use Standard mode</b><span>Current mode: {accountModeLabel(balances.mode)}. {p.standard?'Spot and perpetual balances are separate.':'HEDGED needs separate spot and perpetual balances.'}</span>
 {!p.standard&&<><button className="primary" disabled={busy||pending||balances.hasExposure||!setupModes.includes(balances.mode)||!p.funded} onClick={onSetup}>Review Standard account setup</button>{balances.hasExposure?<span>Close positions and cancel orders before changing modes.</span>:!p.funded?<span>Complete the deposit first, then review this step.</span>:<span>This opens a review. Nothing changes until you approve and sign in your wallet.</span>}<a className="live-account-setup-link" href={LINKS.hyperliquid} target="_blank" rel="noopener noreferrer">complete account setup on Hyperliquid</a></>}
 </li>
 <li data-complete={p.ready}><b>3. Allocate spot and collateral</b><span>{p.standard?`${dollars(p.spot)} USDC ${core?'spot':'Elysium spot'} · ${dollars(p.margin)} USDC ${core?'perpetual':'XYZ'} collateral.`:'Enable Standard mode first. Then split the USDC already in your account.'}</span>{p.standard&&allocation&&<button className="secondary" disabled={busy||pending} onClick={()=>onAllocate(allocation)}>Review suggested allocation</button>}{p.standard&&balances.hasExposure&&<span>Manage existing positions before reallocating collateral.</span>}</li>
 </ol>
 {!p.ready&&p.funded&&<p className="funding-minimum" role="note">{p.total<24?`Below the complete-hedge minimum: ${dollars(p.total)} USDC available; at least 24.00 USDC is needed (11.00 spot + 13.00 collateral and buffers). Setup and small allocation tests are still available. Do not buy spot expecting a complete hedge at this balance.`:'Before trading, keep at least 11.00 USDC available for spot and 13.00 USDC for 1× short collateral and buffers.'}</p>}
 {pending&&<p>Another operation is pending or needs reconciliation. Use Check operation status in Live activity before signing again.</p>}
 {p.ready&&<p>Next: review a spot purchase below, confirm its fill, then review the matching short. Each step needs your approval.</p>}
 </section>;
}
