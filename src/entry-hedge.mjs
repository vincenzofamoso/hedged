import {formatUnits,parseUnits} from 'viem';
import {hedgeSize,orderFor} from './live-core.mjs';

const ONE=10n**18n;
const ceil=(n,d)=>(n+d-1n)/d;
// Match the existing 1% spot fee reserve. This is a conservative full-fill
// estimate, not a promise that an IOC order will fill completely.
export function coreEntryHedge(a,q,acc,d,slippage=50){
 if(q.kind!=='core-spot'||q.side!=='buy'||q.feeReservePct!==1)throw Error('Fresh spot fee reserve unavailable. Review again.');
 const gross=parseUnits(q.order.s,18),received=gross*99n/100n,held=parseUnits(acc.stock,18);
 const short=String(acc.position?.szi??'0'),existing=short.startsWith('-')?short.slice(1):'0';
 const ratio=d.market.multiplier.value,book=d.book;
 // Validate precision, market freshness and depth through the normal order
 // builder, including when the post-fee holding falls below one whole lot.
 let size;
 try{size=hedgeSize(formatUnits(held+received,18),ratio,acc.szDecimals,existing);}
 catch(e){if(!e.message.includes('No unhedged spot'))throw e;size='0';}
 const best=Number(book?.levels?.[0]?.[0]?.px);
 if(!book||Date.now()-book.time>15000||book.time>Date.now()+5000||!(best>0))throw Error('Fresh short order book unavailable. Review again.');
 if(Number(size)*best<10){
  const bid=parseUnits(String(book.levels[0][0].px),18),perpLot=10n**BigInt(18-acc.szDecimals),spotLot=10n**BigInt(18-a.spotDecimals);
  const minimumShort=ceil(10n*ONE*ONE,bid*perpLot)*perpLot;
  const totalSpot=ceil((parseUnits(existing,18)+minimumShort)*ONE,parseUnits(String(ratio),18));
  const needed=totalSpot>held?totalSpot-held:0n;
  const grossNeeded=ceil(ceil(needed*100n,99n),spotLot)*spotLot;
  const budget=ceil(grossNeeded*parseUnits(q.order.p,18)*101n,100n*10n**30n);
  // Round the displayed estimate UP to cents, never suggest an underfunded size.
  const minimumBudget=Number(ceil(budget,10000n))/100;
  throw Error(`After the 1% spot fee reserve and short-size rounding, the matching short is below the $10 venue minimum. Estimated spot budget: at least $${minimumBudget.toFixed(2)} at this quote, plus separate short collateral. Refresh and review again; partial fills can still leave a smaller holding.`);
 }
 const order=orderFor({asset:acc.assetId,szDecimals:acc.szDecimals,book,size,slippage,cloid:q.order.c});
 return {received:formatUnits(received,18),size:order.s};
}
