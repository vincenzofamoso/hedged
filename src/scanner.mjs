import {plan,finite} from './math.mjs';
import {MATCHED_ASSETS} from './registry.mjs';
export const SCAN_ASSETS=MATCHED_ASSETS.map(a=>a.id);
export function scanSettings(value){return {capital:finite(value.capital,'Scanner capital',10,1e7),minReturn:finite(value.minReturn,'Minimum net return',0,100)};}
export function scanMarkets(details,settings,costs){
 const {capital,minReturn}=scanSettings(settings),results=[];
 for(const id of SCAN_ASSETS){const d=details[id];if(!d?.market||!d?.book||d.market.id!==id||!['equity','crypto'].includes(d.market.kind)||!Number.isFinite(d.at)||d.at>Date.now()+5000||Date.now()-d.at>90000){results.push({asset:id,error:'Current market data unavailable',rows:[]});continue;}
 const rows=[];let failure='';for(const allocation of [30,40,45])for(const days of [7,14,30]){try{const input={...costs,capital,allocation,days},p=plan(d.market,input,d.book),returnPct=p.net/capital*100;rows.push({asset:id,input,net:p.net,gross:p.gross,costs:p.costs,returnPct,eligible:p.paperAllowed,matches:p.paperAllowed&&p.net>0&&returnPct>=minReturn,warnings:p.warnings});}catch(e){failure=e.message;}}
 rows.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.returnPct-a.returnPct);
 const history=[...new Map((d.history??[]).filter(r=>Number.isFinite(r.time)&&r.time<=Date.now()&&r.time>=Date.now()-7*86400000&&r.fundingRate!==null&&r.fundingRate!==''&&Number.isFinite(Number(r.fundingRate))).map(r=>[Math.floor(r.time/3600000),r])).values()];
 results.push({asset:id,rows,best:rows[0]??null,error:rows.length?'':failure||'Incomplete market data',at:d.at,hourly:d.market.perp?.funding,historyHours:history.length,observedHourly:history.length?history.reduce((s,r)=>s+Number(r.fundingRate),0)/history.length:null});
 }
 return {at:Date.now(),settings:{capital,minReturn},results,total:results.reduce((s,r)=>s+r.rows.length,0),matches:results.flatMap(r=>r.rows.filter(x=>x.matches))};
}
export function newMatches(snapshot,seen=new Set()){return snapshot.matches.filter(r=>!seen.has(`${r.asset}:${r.input.allocation}:${r.input.days}`));}
