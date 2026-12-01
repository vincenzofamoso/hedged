import React,{useEffect,useRef,useState} from 'react';
import {Activity,Wallet,RefreshCw,ShieldCheck,Clock3,ArrowUpRight,ExternalLink} from 'lucide-react';
import {useWallet} from './wallet-session.jsx';
import {applyPositionContext} from './positions-model.mjs';
import {positionStream} from './positions-stream.mjs';
import {ASSETS} from './registry.mjs';
import './positions.css';
const number=(n,d=8)=>n===null||n===undefined||!Number.isFinite(n)?'—':n.toLocaleString('en-US',{maximumFractionDigits:d});
const money=(n,d=2)=>n===null||n===undefined||!Number.isFinite(n)?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
const precise=n=>money(n,n!==0&&Math.abs(n)<.01?8:n!==0&&Math.abs(n)<1?6:2);
const percent=n=>n===null||n===undefined?'—':`${n>=0?'+':''}${number(n*100,6)}%`;
const sum=(rows,key)=>rows.some(r=>r[key]===null)?null:rows.reduce((n,r)=>n+r[key],0);
const tint=n=>n===null?'':n<0?'negative':n>0?'positive':'';
function FundingChart({records,start,end}){
 if(!records.length)return <div className="positions-chart-empty"><Clock3 size={24}/><p>No funding payments in the last 30 days.</p><span>Confirmed payments appear after settlement. No income is accrued here between payments.</span></div>;
 let net=0;const points=[0,...records.map(r=>net+=r.usdc)],low=Math.min(0,...points),high=Math.max(0,...points),range=high-low||1;
 const y=n=>140-(n-low)/range*115;let running=0;const path=`M20,${y(0)} `+records.map(r=>{running+=r.usdc;return `H${20+(r.time-start)/(end-start)*760} V${y(running)}`;}).join(' ')+` H780`;
 return <div className="positions-chart"><svg viewBox="0 0 800 165" role="img" aria-label={`Cumulative net settled funding: ${precise(net)} over ${records.length} payments`}><line x1="20" x2="780" y1={140-(0-low)/range*115} y2={140-(0-low)/range*115} stroke="currentColor" opacity=".2"/><path d={path} fill="none" stroke="#bf94ff" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/></svg><div><span>{new Date(start).toLocaleDateString()}</span><strong>{records.length} confirmed payments · net {precise(net)}</strong><span>{new Date(end).toLocaleDateString()}</span></div></div>;
}
export default function PositionsDesk({onTrade}){
 const {address,providers,connect}=useWallet();
 const [snapshot,setSnapshot]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('connecting'),[now,setNow]=useState(Date.now()),[visible,setVisible]=useState(!document.hidden),[connecting,setConnecting]=useState(false);
 const generation=useRef(0),controller=useRef(null),pending=useRef(false),lastRead=useRef(0),scheduled=useRef(null),refreshRef=useRef(null);
 async function refresh(){
  if(!address||pending.current)return;pending.current=true;const id=generation.current,who=address;setBusy(true);
  const abort=new AbortController();controller.current=abort;const timeout=setTimeout(()=>abort.abort(),25000);
  try{const r=await fetch(`${import.meta.env.BASE_URL}api/live/positions?address=${encodeURIComponent(who)}`,{signal:abort.signal,cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Positions unavailable');if(d.address?.toLowerCase()!==who.toLowerCase()||!Array.isArray(d.rows))throw Error('Wallet snapshot mismatch');
   if(id===generation.current){setSnapshot(d);setError('');lastRead.current=Date.now();}
  }catch(e){if(id===generation.current)setError(e.name==='AbortError'?'Position refresh timed out. Retry shortly.':e.message);}finally{clearTimeout(timeout);if(id===generation.current){pending.current=false;setBusy(false);}}
 }
 refreshRef.current=refresh;
 useEffect(()=>{
  generation.current++;controller.current?.abort();pending.current=false;lastRead.current=0;setSnapshot(null);setError('');setStatus('connecting');setBusy(false);
  if(address)refreshRef.current();
  return()=>{generation.current++;controller.current?.abort();pending.current=false;clearTimeout(scheduled.current);scheduled.current=null;};
 },[address]);
 useEffect(()=>{const visibility=()=>{setVisible(!document.hidden);if(!document.hidden)refreshRef.current();};document.addEventListener('visibilitychange',visibility);const timer=setInterval(()=>{setNow(Date.now());},1000);const poll=setInterval(()=>{if(!document.hidden)refreshRef.current();},15000);return()=>{document.removeEventListener('visibilitychange',visibility);clearInterval(timer);clearInterval(poll);};},[]);
 const coins=snapshot?.rows.flatMap(r=>[r.coin,r.spotCoin].filter(Boolean)).sort().join('|')??'';
 useEffect(()=>{
  if(!address||!visible)return;
  return positionStream({address,coins:coins?coins.split('|'):[],onStatus:setStatus,onContext:(coin,ctx)=>setSnapshot(old=>old?.address.toLowerCase()===address.toLowerCase()?{...old,rows:applyPositionContext(old.rows,coin,ctx),marketAt:Date.now()}:old),
   onInvalidate:()=>{if(scheduled.current)return;scheduled.current=setTimeout(()=>{scheduled.current=null;refreshRef.current();},Math.max(1000,8000-(Date.now()-lastRead.current)));}});
 },[address,coins,visible]);
 async function connectHere(p){setConnecting(true);setError('');try{await connect(p);}catch(e){setError(e.shortMessage||e.message);}finally{setConnecting(false);}}
 const data=snapshot?.address.toLowerCase()===address.toLowerCase()?snapshot:null,rows=data?.rows??[],payments=data?.payments,stale=!data||now-data.at>45000,projection=data?.positionsComplete?sum(rows,'projectedHourly'):null,pnl=data?.positionsComplete?sum(rows,'pricePnl'):null,spotValue=data?.positionsComplete?sum(rows,'spotValue'):null;
 const nextHour=Math.ceil(now/3600000)*3600000,minutes=Math.max(0,Math.ceil((nextHour-now)/60000));
 return <div className="positions-desk">
  <section className="panel positions-wallet"><div><span className="eyebrow">CONNECTED WALLET</span>{address?<><code>{address}</code><span>Native + XYZ perpetuals · matched spot holdings</span></>:<><h2>Your positions, in one place.</h2><p>Connect the wallet you trade with to view holdings and funding payments.</p></>}</div><div className="positions-wallet-actions">{address?<><span className={`positions-feed ${stale?'stale':''}`}><i/>{stale?'Snapshot stale':!visible?'Paused':status==='live'?'Live market feed':'Refreshing every 15s'}</span><button className="secondary" disabled={busy} onClick={()=>refresh()}><RefreshCw size={16} className={busy?'spin':''}/>{busy?'Refreshing…':'Refresh positions'}</button></>:providers.length?providers.map(p=><button className="primary" key={p.info.uuid} disabled={connecting} onClick={()=>connectHere(p.provider)}><Wallet size={16}/>Connect {p.info.name}</button>):<p>Open HEDGED in an EVM wallet browser to connect.</p>}</div></section>
  {error&&<div className="banner error" role="alert">{error}{data&&' Showing the last successful snapshot.'}</div>}
  {address&&!data&&busy&&<section className="panel positions-loading" role="status"><RefreshCw className="spin" size={22}/><p>Reading your positions and funding ledger…</p></section>}
  {data&&<><div className="positions-meta"><span>Account snapshot {Math.max(0,Math.floor((now-data.at)/1000))}s ago · read only</span><span>Next hourly settlement in ~{minutes}m</span></div>
   {data.warnings.length>0&&<div className="banner error" role="alert">{[...new Set(data.warnings)].map(w=><p key={w}>{w}</p>)}</div>}
   <section className="positions-stats" aria-label="Wallet position summary">
    <div className="panel"><span>NET FUNDING · LAST 30 DAYS</span><strong className={tint(payments.net)}>{precise(payments.net)}</strong><small>{payments.available?payments.complete?'Confirmed payments, received minus paid':'Partial history · confirmed payments only':'Funding ledger unavailable'}</small></div>
    <div className="panel"><span>PROJECTED FUNDING / DAY</span><strong className={tint(projection)}>{precise(projection===null?null:projection*24)}</strong><small>Current rate × held position · estimate</small></div>
    <div className="panel"><span>OPEN PERPETUAL P&L</span><strong className={tint(pnl)}>{precise(pnl)}</strong><small>Unrealized price P&L · excludes funding</small></div>
    <div className="panel"><span>MATCHED SPOT VALUE</span><strong>{money(spotValue)}</strong><small>Current reference value · not sale proceeds</small></div>
   </section>
   <div className="positions-section-title"><h2>Active positions <span>{rows.length}</span></h2><p>Balances and position sizes come from the venue.</p></div>
   {rows.length===0?<section className="panel positions-empty"><ShieldCheck size={28}/><h3>{data.positionsComplete?'No active positions':'Position data is incomplete'}</h3><p>{data.positionsComplete?'This wallet has no open perpetuals or supported spot holdings.':'Refresh to retry unavailable sources before relying on the totals.'}</p><button className="secondary" onClick={()=>onTrade('BTC')}>Go to live trading</button></section>:<div className="positions-list">{rows.map(row=><article key={row.id} className="panel position-card" aria-label={`${row.asset} position`}>
    <header><div className="position-identity"><span>{row.asset.slice(0,2)}</span><div><h3>{row.asset}<small>{row.name}</small></h3><p>{row.spotSymbol} / {row.coin}</p></div></div><span className={`position-state ${row.status==='Hedged'?'hedged':'attention'}`}>{row.status}</span></header>
    <div className="position-legs"><div><span>SPOT HOLDING</span><strong>{number(row.spotQuantity)} <small>{row.spotSymbol}</small></strong><p>{money(row.spotValue)} reference value{row.spotHeld>0?` · ${number(row.spotHeld)} held in orders`:''}</p></div><div><span>{row.size<0?'SHORT PERPETUAL':row.size>0?'LONG PERPETUAL':'PERPETUAL'}</span><strong>{number(Math.abs(row.size))} <small>units</small></strong><p>{row.size?`${row.leverage?.type??'—'} ${row.leverage?.value??'—'}× · ${money(row.perpValue)} notional`:'No perpetual position open'}</p></div></div>
    <div className="position-funding"><div><span>Funding / hour</span><strong>{percent(row.fundingRate)}</strong><small>{row.size===0?'Market rate · no payment without a position':row.projectedHourly===null?'Estimate unavailable':row.projectedHourly>=0?'Your position receives at this rate':'Your position pays at this rate'}</small></div><div><span>Projected / hour</span><strong className={tint(row.projectedHourly)}>{precise(row.projectedHourly)}</strong><small>{precise(row.projectedHourly===null?null:row.projectedHourly*24)} / day at current rate</small></div><div><span>Net funding · 30 days</span><strong className={tint(row.fundingReceived)}>{precise(row.fundingReceived)}</strong><small>Settled wallet payments for {row.coin}{!payments.complete?' · partial history':''}</small></div></div>
    <dl className="position-details"><div><dt>Entry / mark</dt><dd>{money(row.entryPrice)} / {money(row.mark)}</dd></div><div><dt>Perpetual P&L</dt><dd className={tint(row.pricePnl)}>{precise(row.pricePnl)}</dd></div><div><dt>Margin / liquidation</dt><dd>{money(row.margin)} / {money(row.liquidation)}</dd></div><div><dt>Residual exposure</dt><dd>{number(row.residual)} units</dd></div></dl>
    <footer>{row.size===0?<p>Spot alone earns no perpetual funding. Open a matching short through Live trading.</p>:<p>Funding settles hourly. Rates and prices can change before settlement.</p>}{ASSETS.some(a=>a.id===row.asset&&a.kind!=='proxy')?<button className="secondary" onClick={()=>onTrade(row.asset)}>Manage in live trading <ArrowUpRight size={14}/></button>:<a href="https://app.hyperliquid.xyz" target="_blank" rel="noreferrer">Manage on Hyperliquid <ExternalLink size={14}/></a>}</footer>
   </article>)}</div>}
   <section className="panel positions-payments"><div className="positions-section-title"><div><span className="eyebrow">CONFIRMED, NOT PROJECTED</span><h2>Funding earnings</h2><p>Last 30 days across this wallet, including closed positions. Positive amounts were received; negative amounts were paid.</p></div><Activity size={22}/></div>
    <div className="positions-payment-totals"><span>Received <b className="positive">{precise(payments.received)}</b></span><span>Paid <b className="negative">{precise(payments.paid)}</b></span><span>Net <b className={tint(payments.net)}>{precise(payments.net)}</b></span></div>
    {payments.available?<><FundingChart records={payments.records} start={payments.start} end={payments.end}/>{payments.records.length>0&&<div className="positions-payment-table" role="table" aria-label="Settled funding payments"><div role="row" className="positions-payment-head"><span role="columnheader">Settlement · UTC</span><span role="columnheader">Market</span><span role="columnheader">Applied rate</span><span role="columnheader">Amount · USDC</span></div>{payments.records.slice(-30).reverse().map(r=><div key={r.id} role="row"><time role="cell">{new Date(r.time).toISOString().slice(0,19).replace('T',' ')}</time><span role="cell">{r.coin}</span><span role="cell">{percent(r.rate)}</span><strong role="cell" className={tint(r.usdc)}>{precise(r.usdc)}</strong></div>)}</div>}{payments.records.length>30&&<p>Showing the latest 30 payments. Totals and chart include all {payments.records.length} loaded payments.</p>}</>:<p className="positions-unavailable">Funding payments could not be loaded. Earnings are unavailable until a successful refresh.</p>}
   </section><p className="positions-footnote">Projected funding uses signed position size, oracle price and the current hourly rate. It excludes trading costs and price P&L. This page reads your account without requesting trading permissions. <a href="https://hyperliquid.gitbook.io/hyperliquid-docs/trading/funding" target="_blank" rel="noreferrer">How funding works</a></p>
  </>}
 </div>;
}
