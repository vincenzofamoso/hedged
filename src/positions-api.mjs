import {isAddress,formatUnits} from 'viem';
import {ASSETS,CRYPTO_ASSETS,USDC,spotSymbol} from './registry.mjs';
import {erc20} from './live-core.mjs';
import {verifyCore} from './hypercore.mjs';
import {coreInfo} from './core-data.mjs';
import {elysiumClient} from './elysium-client.mjs';
import {numeric,positive,valuePosition,fundingRecord,fundingSummary} from './positions-model.mjs';
const DAY=86400000;
export function positionsAddress(user){if(!isAddress(user)||/^0x0{40}$/i.test(user))throw Error('Invalid wallet address');return user;}
export async function fundingLedger(info,user,start,end,maxPages=20){
 const records=new Map();let cursor=start,complete=false;
 for(let page=0;page<maxPages;page++){
  const raw=await info({type:'userFunding',user,startTime:cursor,endTime:end});
  if(!Array.isArray(raw))throw Error('Funding ledger unavailable');
  for(const item of raw){const row=fundingRecord(item);if(row.time>=start&&row.time<=end)records.set(row.id,row);}
  if(raw.length<500){complete=true;break;}
  const last=Math.max(...raw.map(r=>numeric(r.time)??0));
  // Keep the boundary timestamp and deduplicate; do not drop other markets
  // settling at that exact timestamp when a response reaches its row cap.
  if(last<=cursor)break;cursor=last;
 }
 return {records:[...records.values()].sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id)),complete,start,end};
}
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Price data unavailable');return r.json();}
export async function equityHolding(a,user,client=elysiumClient){
 const quantity=Number(formatUnits(await client.readContract({address:a.address,abi:erc20,functionName:'balanceOf',args:[user]}),18));
 if(!quantity)return {quantity,held:0,price:null,ratio:null};
 const [pairs,m]=await Promise.allSettled([json(`https://api.dexscreener.com/token-pairs/v1/elysium/${a.address}`),json(`https://api.backed.fi/api/v2/public/assets/${a.stock}/multiplier?network=HyperEVM`)]);
 const pair=pairs.status==='fulfilled'&&Array.isArray(pairs.value)?pairs.value.filter(p=>p.baseToken?.address?.toLowerCase()===a.address.toLowerCase()&&p.quoteToken?.address?.toLowerCase()===USDC.toLowerCase()&&numeric(p.priceUsd)>0).sort((x,y)=>Number(y.liquidity?.usd??0)-Number(x.liquidity?.usd??0))[0]:null;
 const ratio=m.status==='fulfilled'&&numeric(m.value.currentMultiplier)>0&&!(Number(m.value.newMultiplier)>0)?Number(m.value.currentMultiplier):null;
 return {quantity,held:0,price:pair?Number(pair.priceUsd):null,ratio};
}
export async function positionSnapshot(user,{info=coreInfo,equity=equityHolding,now=Date.now()}={}){
 positionsAddress(user);const warnings=[];
 const read=async(label,fn)=>{try{return await fn();}catch{warnings.push(`${label} unavailable. Totals may be incomplete.`);return null;}};
 const state=async dex=>{const d=await info({type:'clearinghouseState',user,...(dex?{dex}:{})});if(!Array.isArray(d?.assetPositions))throw Error('Incomplete account');return d;};
 const contexts=async dex=>{const d=await info({type:'metaAndAssetCtxs',...(dex?{dex}:{})},5000);if(!Array.isArray(d?.[0]?.universe)||!Array.isArray(d?.[1]))throw Error('Incomplete prices');return d;};
 const [native,xyz,spot,nativeCtx,xyzCtx,spotCtx,ledger,...equities]=await Promise.all([
  read('Native positions',()=>state('')),read('XYZ positions',()=>state('xyz')),
  read('Spot balances',async()=>{const d=await info({type:'spotClearinghouseState',user});if(!Array.isArray(d?.balances))throw Error('Incomplete balances');return d;}),
  read('Native market prices',()=>contexts('')),read('XYZ market prices',()=>contexts('xyz')),
  read('Spot market prices',async()=>{const d=await info({type:'spotMetaAndAssetCtxs'},5000);if(!Array.isArray(d?.[0]?.tokens)||!Array.isArray(d?.[1]))throw Error('Incomplete spot prices');return d;}),
  read('Funding payments',()=>fundingLedger(info,user,now-30*DAY,now)),
  ...ASSETS.filter(a=>a.kind==='equity').map(a=>read(`${a.id} spot balance`,()=>equity(a,user)))
 ]);
 const positions=new Map();
 for(const [dex,s,ctx] of [['',native,nativeCtx],['xyz',xyz,xyzCtx]])for(const item of s?.assetPositions??[]){
  const p=item.position,size=numeric(p?.szi);if(size===null)throw Error('Incomplete position size');if(size===0)continue;
  const a=ASSETS.find(a=>a.coin===p.coin),i=ctx?.[0].universe.findIndex(u=>u.name===p.coin)??-1,c=i>=0?ctx[1][i]:null;
  const row={id:p.coin,asset:a?.id??p.coin,coin:p.coin,name:a?.name??p.coin,spotSymbol:a?spotSymbol(a):'—',spotCoin:a?.spotCoin??null,dex:dex||'native',size,szDecimals:i>=0?ctx[0].universe[i].szDecimals:null,
   entryPrice:positive(p.entryPx),mark:positive(c?.markPx),oracle:positive(c?.oraclePx),fundingRate:numeric(c?.funding),margin:numeric(p.marginUsed),liquidation:positive(p.liquidationPx),leverage:p.leverage??null,
   spotQuantity:null,spotHeld:null,spotPrice:null,ratio:a?.ratio??null};
  // Unknown markets are shown as unmatched; never claim their wallet holdings are zero.
  positions.set(p.coin,row);
 }
 function holding(a,h){
  const old=positions.get(a.coin);if(!old&&!(h?.quantity>0))return;
  const ctx=a.kind==='crypto'?nativeCtx:xyzCtx,i=ctx?.[0].universe.findIndex(u=>u.name===a.coin)??-1,c=i>=0?ctx[1][i]:null;
  const base=old??{id:a.coin,asset:a.id,coin:a.coin,name:a.name,spotSymbol:spotSymbol(a),spotCoin:a.spotCoin??null,dex:a.kind==='crypto'?'native':'xyz',size:0,szDecimals:i>=0?ctx[0].universe[i].szDecimals:null,entryPrice:null,mark:positive(c?.markPx),oracle:positive(c?.oraclePx),fundingRate:numeric(c?.funding),margin:null,liquidation:null,leverage:null};
  positions.set(a.coin,{...base,spotQuantity:h?.quantity??null,spotHeld:h?.held??null,spotPrice:h?.price??null,ratio:h?.ratio??a.ratio??null});
 }
 for(const a of CRYPTO_ASSETS){
  let h=null;
  if(spot&&spotCtx)try{
   verifyCore(a,spotCtx[0]);const b=spot.balances.find(b=>b.token===a.tokenIndex);
   const quantity=b?numeric(b.total):0,held=b?numeric(b.hold):0;if(quantity===null||held===null||held<0||quantity<held)throw Error('Invalid spot balances');
   // Spot universe order can omit delisted pairs. Contexts identify their
   // own coin; a universe array offset is not a spot-market identifier.
   const c=spotCtx[1].find(c=>c.coin===a.spotCoin);
   h={quantity,held,price:positive(c?.midPx??c?.markPx),ratio:a.ratio};
  }catch{warnings.push(`${a.id} spot identity or balance unavailable.`);}
  holding(a,h);
 }
 ASSETS.filter(a=>a.kind==='equity').forEach((a,i)=>holding(a,equities[i]));
 const rows=[...positions.values()].map(row=>valuePosition({...row,fundingReceived:ledger?fundingSummary(ledger.records.filter(r=>r.coin===row.coin)).net:null}));
 const payments=ledger??{records:[],complete:false,start:now-30*DAY,end:now};
 if(ledger&&!ledger.complete)warnings.push('Funding history reached its pagination limit. Displayed earnings are a partial total.');
 return {address:user,at:now,scope:'Hyperliquid native and XYZ perpetuals; HEDGED matched spot assets',rows,payments:{...payments,available:!!ledger,...(ledger?fundingSummary(ledger.records):{net:null,received:null,paid:null})},warnings,positionsComplete:!!(native&&xyz&&spot&&spotCtx&&equities.every(Boolean)&&!warnings.some(w=>w.includes('spot identity')))};
}
const snapshots=new Map();
export function getPositions(user){
 positionsAddress(user);const key=user.toLowerCase(),old=snapshots.get(key);
 if(old&&(old.pending||old.until>Date.now()))return old.promise;
 if(snapshots.size>=100){for(const [k,v] of snapshots)if(v.until<Date.now())snapshots.delete(k);if(snapshots.size>=100)throw Error('Positions service busy. Try again shortly.');}
 const entry={until:Date.now()+8000,promise:null,pending:true};entry.promise=positionSnapshot(user).then(result=>{entry.pending=false;entry.until=Date.now()+8000;return result;}).catch(e=>{snapshots.delete(key);throw e;});snapshots.set(key,entry);return entry.promise;
}
