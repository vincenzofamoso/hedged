import {isAddress,formatUnits} from 'viem';
import {USDC} from './registry.mjs';
import {erc20} from './live-core.mjs';
import {elysiumClient as client} from './elysium-client.mjs';
import {NATIVE,CORE_USDC,fundingAmount,validateFundingQuote} from './funding-core.mjs';
const info=async body=>{const r=await fetch('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(14000)});if(!r.ok)throw Error('Hyperliquid funding balances unavailable');return r.json();};
export async function fundingBalances(address){
 if(!isAddress(address))throw Error('Invalid wallet');
 const [gas,cash,mode,perp,spot,xyz,orders,xyzOrders]=await Promise.all([client.getBalance({address}),client.readContract({address:USDC,abi:erc20,functionName:'balanceOf',args:[address]}),info({type:'userAbstraction',user:address}),info({type:'clearinghouseState',user:address}),info({type:'spotClearinghouseState',user:address}),info({type:'clearinghouseState',user:address,dex:'xyz'}),info({type:'openOrders',user:address}),info({type:'openOrders',user:address,dex:'xyz'})]);
 const balance=spot.balances?.find(b=>b.token===0&&b.coin==='USDC');
 for(const s of [perp,xyz])if(!Array.isArray(s.assetPositions)||!Number.isFinite(Number(s.withdrawable)))throw Error('Incomplete collateral balances');
 return {at:Date.now(),address,gas:formatUnits(gas,18),elysium:formatUnits(cash,6),perps:Number(perp.withdrawable),spot:Math.max(0,Number(balance?.total||0)-Number(balance?.hold||0)),xyz:Number(xyz.withdrawable),mode,hasExposure:[...perp.assetPositions,...xyz.assetPositions].some(p=>Number(p.position?.szi)!==0)||orders.length>0||xyzOrders.length>0};
}
const quotes=new Map();
export async function fundingApi(u){
 const address=u.searchParams.get('address');
 if(u.pathname==='/api/live/funding-balances')return fundingBalances(address);
 if(u.pathname==='/api/live/funding-transfers'){
  if(!isAddress(address))throw Error('Invalid wallet');
  const start=Number(u.searchParams.get('start'));if(!Number.isFinite(start)||start<0||start>Date.now())throw Error('Invalid transfer time');
  return info({type:'userNonFundingLedgerUpdates',user:address,startTime:start,endTime:Math.min(start+600000,Date.now())});
 }
 if(u.pathname==='/api/live/funding-status'){
  const id=u.searchParams.get('requestId');if(!/^0x[0-9a-f]{64}$/i.test(id||''))throw Error('Invalid funding request');
  const r=await fetch('https://api.relay.link/intents/status/v3?requestId='+id,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Settlement status unavailable; do not send again');const v=await r.json();return {status:v.status,inTxHashes:v.inTxHashes,txHashes:v.txHashes,originChainId:v.originChainId,destinationChainId:v.destinationChainId,manualRefund:!!v.refundFailReason};
 }
 if(u.pathname==='/api/live/funding-quote'){
  if(!isAddress(address))throw Error('Invalid wallet');
  const amount=fundingAmount(u.searchParams.get('amount')),destination=u.searchParams.get('destination');if(!['elysium','hyperliquid'].includes(destination))throw Error('Unsupported funding destination');
  // Public v2 remains supported until 2027-02-23. Fail closed at sunset; v3
  // requires a server-side Relay API key and a different response adapter.
  if(Date.now()>=Date.parse('2027-02-23T00:00:00Z'))throw Error('Funding quotes paused for the Relay API migration');
  const key=[address.toLowerCase(),amount,destination].join(':');const old=quotes.get(key);if(old&&old.at>Date.now()-5000)return old;
  const r=await fetch('https://api.relay.link/quote/v2',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({user:address,recipient:address,originChainId:99901,destinationChainId:destination==='elysium'?99901:1337,originCurrency:NATIVE,destinationCurrency:destination==='elysium'?USDC:CORE_USDC,amount:String(amount),tradeType:'EXACT_INPUT',slippageTolerance:'50'}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error(r.status===429?'Funding quote provider busy. Wait before retrying.':'No executable funding quote at this size');
  const raw=await r.json(),q=validateFundingQuote(raw,{address,amount,destination});
  // Keep the original response so the browser independently validates it too.
  const result={...q,raw};if(quotes.size>100)quotes.clear();quotes.set(key,result);return result;
 }
 return null;
}
