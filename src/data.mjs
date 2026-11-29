import {retryableReadError} from './rpc-read.mjs';
import {coreSpot,coreInfo} from './core-data.mjs';
import {liveApi} from './live-data.mjs';
import {parseAbi} from 'viem';
import {elysiumClient as client} from './elysium-client.mjs';
import { ASSETS, RPC, GATEWAY, USDC } from './registry.mjs';
const cache = new Map();
export async function cached(key, ttl, fn) {
 if(cache.size>150){for(const [k,v] of cache){if(!v.pending)cache.delete(k);if(cache.size<100)break;}}
 const old=cache.get(key); if(old&&old.until>Date.now())return old.value;
 if(old?.pending)return old.pending;
 const pending=fn().then(value=>{cache.set(key,{value,until:Date.now()+ttl});return value;}).catch(e=>{cache.delete(key);throw e;});
 cache.set(key,{pending,until:0}); return pending;
}
async function json(url, body){const r=await fetch(url,{method:body?'POST':'GET',headers:{'accept':'application/json',...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(14000)});if(!r.ok)throw Error(`Data provider returned ${r.status}`);return r.json();}
const info=body=>json('https://api.hyperliquid.xyz/info',body);
const gatewayAbi=parseAbi(['function calculateL2TokenAddress(address) view returns (address)']);
const num=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x))?Number(x):null;
const safe=async(fn,fallback)=>{try{return await fn();}catch{return fallback;}};
export function asset(id){const a=ASSETS.find(a=>a.id===id);if(!a)throw Error('Unknown market');return a;}
async function bridge(a){return cached(`bridge:${a.id}`,600000,async()=>{
 const mapped=await client.readContract({address:GATEWAY,abi:gatewayAbi,functionName:'calculateL2TokenAddress',args:[a.parent]});
 if(mapped.toLowerCase()!==a.address.toLowerCase())return false;
 const code=await client.getCode({address:a.address});return !!code&&code!=='0x';
});}
async function spot(a){return cached(`spot:${a.id}`,45000,async()=>{
 const pairs=await json(`https://api.dexscreener.com/token-pairs/v1/elysium/${a.address}`);
 if(!Array.isArray(pairs))throw Error('Malformed spot response');
 const p=pairs.filter(p=>p.chainId==='elysium'&&p.baseToken?.address?.toLowerCase()===a.address.toLowerCase()&&p.quoteToken?.address?.toLowerCase()===USDC.toLowerCase()&&Number(p.priceUsd)>0&&Number(p.liquidity?.usd)>0).sort((a,b)=>Number(b.liquidity.usd)-Number(a.liquidity.usd))[0];
 if(!p)return null;
 return {price:num(p.priceUsd),liquidity:num(p.liquidity.usd),volume24h:num(p.volume?.h24),pair:p.pairAddress,url:`https://dexscreener.com/elysium/${p.pairAddress}`,dex:p.dexId,at:Date.now(),type:'indexed-reference'};
});}
async function multiplier(a){return cached(`mult:${a.id}`,60000,async()=>{
 const r=await json(`https://api.backed.fi/api/v2/public/assets/${a.stock}/multiplier?network=HyperEVM`);
 const value=num(r.currentMultiplier),pending=Number(r.newMultiplier)>0;
 return {value,valid:value>0&&!pending,pending,at:Date.now()};
});}
export async function markets(){return cached('markets',30000,async()=>{
 const [xyz,native]=await Promise.all([safe(()=>info({type:'metaAndAssetCtxs',dex:'xyz'}),null),safe(()=>coreInfo({type:'metaAndAssetCtxs'},15000),null)]);
 const rows=await Promise.all(ASSETS.map(async a=>{
 const core=a.spotVenue==='hypercore',meta=core?native:xyz;
 const [s,m,b]=core?await (async()=>{const s=await safe(()=>coreSpot(a),null);return [s,{value:a.ratio,valid:!!s,at:Date.now()},!!s];})():await Promise.all([safe(()=>spot(a),null),safe(()=>multiplier(a),{value:null,valid:false}),safe(()=>bridge(a),false)]);
 const i=meta?.[0]?.universe?.findIndex(x=>x.name===a.coin)??-1,ctx=i>=0?meta[1][i]:null,u=i>=0?meta[0].universe[i]:null;
 const perp=ctx&&!u.isDelisted?{mark:num(ctx.markPx),oracle:num(ctx.oraclePx),funding:num(ctx.funding),volume24h:num(ctx.dayNtlVlm),openInterest:num(ctx.openInterest),maxLeverage:num(u.maxLeverage),szDecimals:u.szDecimals,at:Date.now()}:null;
 return {...a,spot:s,multiplier:m,bridgeVerified:b,perp,available:!!(s&&perp&&m.valid&&b)};
 }));return {at:Date.now(),markets:rows};
});}
export async function history(id,start,end=Date.now()){
 const a=asset(id),now=Date.now();start=Math.floor(Number(start));end=Math.floor(Number(end));
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<now-30*86400000||end>now+60000||end<start)throw Error('History must fall within the last 30 days');
 const rounded=Math.floor(start/3600000)*3600000,roundedEnd=Math.ceil(end/3600000)*3600000;
 const all=await cached(`funding:${id}:${rounded}:${roundedEnd}`,60000,async()=>{
 const rows=[];let cursor=rounded;
 for(let page=0;page<3;page++){
 const data=await info({type:'fundingHistory',coin:a.coin,startTime:cursor,endTime:roundedEnd});
 if(!Array.isArray(data))throw Error('Malformed funding response');
 rows.push(...data.filter(r=>r.coin===a.coin&&Number.isFinite(Number(r.fundingRate))));
 if(data.length<500)break;
 const last=Math.max(...data.map(r=>Number(r.time)));if(last<cursor||!Number.isFinite(last))break;cursor=last+1;
 }
 return [...new Map(rows.map(r=>[r.time,{time:Number(r.time),fundingRate:Number(r.fundingRate)}])).values()].sort((a,b)=>a.time-b.time);
 });return all.filter(r=>r.time>=start&&r.time<=end);
}
export async function detail(id){const a=asset(id);const [m,book,h]=await Promise.all([markets(),safe(()=>cached(`book:${id}`,5000,()=>info({type:'l2Book',coin:a.coin})),null),safe(()=>history(id,Date.now()-7*86400000),null)]);return {at:Date.now(),market:m.markets.find(x=>x.id===id),book,history:h,historyError:h===null?'Funding history temporarily unavailable':null};}
const headers={'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
export async function api(request){
 const u=new URL(request.url);if(!u.pathname.startsWith('/api/'))return null;
 if(request.method!=='GET')return Response.json({error:'Read-only data API; transactions are signed in the browser'},{status:405,headers});
 try{let value;
 if(u.pathname==='/api/health')value={ok:true,mode:'wallet-trading',version:'2.0.0'};
 else if(u.pathname.startsWith('/api/live/')){value=await liveApi(u);if(value===null)return Response.json({error:'Not found'},{status:404,headers});}
 else if(u.pathname==='/api/markets')value=await markets();
 else if(u.pathname==='/api/detail')value=await detail(u.searchParams.get('asset'));
 else if(u.pathname==='/api/history')value={records:await history(u.searchParams.get('asset'),u.searchParams.get('start'),u.searchParams.has('end')?u.searchParams.get('end'):Date.now())};
 else return Response.json({error:'Not found'},{status:404,headers});
 return Response.json(value,{headers});
 }catch(e){return Response.json({error:u.pathname.startsWith('/api/live/')?(retryableReadError(e)?'Elysium data provider is busy. Wait a few seconds, then refresh balances or request a new quote.':(e.shortMessage||e.message).slice(0,180)):e.message==='Unknown market'||e.message.startsWith('History must')?e.message:'Market data is temporarily unavailable. Try again shortly.'},{status:retryableReadError(e)?503:400,headers:retryableReadError(e)?{...headers,'retry-after':'3'}:headers});}
}
