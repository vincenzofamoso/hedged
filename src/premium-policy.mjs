import {MATCHED_ASSETS} from './registry.mjs';
import {hedgeCapital,HEDGE_RULES} from './hedge-capital.mjs';
import {coreOrder,freshBook} from './hypercore.mjs';
import {HOUR} from './history-model.mjs';
export function premiumPolicy(input, now=Date.now()) {
  if(!input||typeof input!=='object')throw Error('Strategy settings required');
  const read=(key,min,max,defaultValue)=>{const raw=input[key]??defaultValue,n=Number(raw);if(raw===''||!Number.isFinite(n)||n<min||n>max)throw Error(`Invalid ${key}`);return n;};
  const capital=read('capital',35,100000),maxPerMarket=read('maxPerMarket',15,45000,capital*HEDGE_RULES.allocation);
  if(maxPerMarket>capital*HEDGE_RULES.allocation)throw Error('Keep 1x margin and a 10% cash reserve: maximum notional is 45% of capital before costs');
  if(!Array.isArray(input.markets)||!input.markets.length||input.markets.length>17||input.markets.some(id=>!MATCHED_ASSETS.some(a=>a.id===id)))throw Error('Select verified matched markets');
  const expiresAt=read('expiresAt',now+5*60_000,now+30*24*HOUR,now+7*24*HOUR);
  return {version:HEDGE_RULES.version,capital,maxPerMarket,markets:[...new Set(input.markets)],slippageBps:read('slippageBps',10,100,50),depthParticipation:.1,leverage:1,holdHours:read('holdHours',24,168,72),minNetUsd:read('minNetUsd',.01,10000,1),maxLossPct:read('maxLossPct',1,20,5),expiresAt,allocation:HEDGE_RULES.allocation};
}
export function tokenThreshold(balance,totalSupply){
  balance=BigInt(balance);totalSupply=BigInt(totalSupply);
  if(totalSupply<=0n||balance<0n||balance>totalSupply)throw Error('Invalid token supply or balance');
  const required=(totalSupply+999n)/1000n;
  return {eligible:balance>=required,required:required.toString(),balance:balance.toString(),totalSupply:totalSupply.toString(),percentage:.1};
}
export function bookCapacity(book,bps,now=Date.now()) {
  freshBook(book,now);
  const bid=Number(book.levels[0][0].px),ask=Number(book.levels[1][0].px),mid=(bid+ask)/2;
  if((ask-bid)/mid*10000>bps)throw Error('Spread exceeds slippage limit');
  const depth=book.levels.map((side,i)=>side.reduce((n,l)=>{const p=Number(l.px);return n+((i?p<=mid*(1+bps/10000):p>=mid*(1-bps/10000))?p*Number(l.sz):0);},0));
  return {mid,capacity:Math.min(...depth)*.1,spreadBps:(ask-bid)/mid*10000};
}
export function opportunity(snapshot,policy,now=Date.now()) {
  const a=MATCHED_ASSETS.find(a=>a.id===snapshot.asset);
  if(!a||!policy.markets.includes(a.id))throw Error('Market not selected');
  if(!Number.isFinite(snapshot.at)||now-snapshot.at>15000||snapshot.at>now+1000)throw Error('Market snapshot is stale');
  if(a.spotVenue!=='hypercore')throw Error('Equity automation needs a separate approved Elysium signer; use reviewed stock trading');
  if(snapshot.spotBook?.coin!==a.spotCoin||snapshot.perpBook?.coin!==a.coin)throw Error('Market identity mismatch');
  const spot=bookCapacity(snapshot.spotBook,policy.slippageBps,now),perp=bookCapacity(snapshot.perpBook,policy.slippageBps,now);
  if(Math.abs(spot.mid/(perp.mid*a.ratio)-1)>.02)throw Error('Spot and perpetual basis exceeds 2%');
  const latestHour=Math.floor(now/HOUR)*HOUR;
  const hours=new Map((snapshot.history??[]).filter(r=>r.time>latestHour-168*HOUR&&r.time<=latestHour&&r.fundingRate!==null&&r.fundingRate!==''&&Number.isFinite(Number(r.fundingRate))).map(r=>[Math.floor(r.time/HOUR),Number(r.fundingRate)]));
  const recent=[...hours].filter(([h])=>h*HOUR>latestHour-24*HOUR).map(([,r])=>r);
  if(hours.size<160||recent.length<23||!hours.has(latestHour/HOUR))throw Error('Insufficient recent settled funding coverage');
  const average=xs=>xs.reduce((s,r)=>s+r,0)/xs.length;
  const funding=Number(snapshot.funding);
  if(snapshot.funding===null||snapshot.funding===''||!Number.isFinite(funding))throw Error('Funding unavailable');
  const rate=Math.min(funding,average(recent),average([...hours.values()]));
  if(policy.version!==HEDGE_RULES.version||policy.leverage!==1)throw Error('Approve the current 1x strategy before opening a hedge');
  const mark=Number(snapshot.mark),oracle=Number(snapshot.oracle);
  if(!(Number.isFinite(mark)&&mark>0&&Number.isFinite(oracle)&&oracle>0))throw Error('Verified mark and oracle prices required');
  if(Math.abs(mark/perp.mid-1)>.02||Math.abs(oracle/perp.mid-1)>.02)throw Error('Mark or oracle basis exceeds 2%');
  const hedgeDollarRatio=Math.max(mark,Number(snapshot.perpBook.levels[1][0].px))*a.ratio/spot.mid;
  if([snapshot.spotFee,snapshot.perpFee].some(v=>v===null||v===''||v===undefined))throw Error('Verified fee tier unavailable');
  const spotFee=Number(snapshot.spotFee),perpFee=Number(snapshot.perpFee);
  const budget=hedgeCapital({capital:policy.capital,maxNotional:policy.maxPerMarket,hedgeRatio:hedgeDollarRatio,spotCapacity:spot.capacity,perpCapacity:perp.capacity,spotFee,perpFee,slippageBps:policy.slippageBps,spreadBps:spot.spreadBps+perp.spreadBps});
  const size=budget.notional;
  if(size<15)throw Error('Insufficient capital or two-sided depth at your slippage limit');
  const quote=coreOrder(a,snapshot.spotBook,{side:'buy',value:String(size),slippage:policy.slippageBps,cloid:'0x'+'0'.repeat(32),now});
  const decimals=snapshot.szDecimals;
  if(!Number.isInteger(decimals)||decimals<0||decimals>8)throw Error('Verified perpetual size precision required');
  const hedgeQty=Math.floor(Number(quote.order.s)*(1-spotFee)*a.ratio*10**decimals)/10**decimals;
  if(hedgeQty*Math.min(mark,oracle)<10)throw Error('Rounded hedge is below the venue minimum');
  const expectedFunding=hedgeQty*oracle*rate*policy.holdHours,costs=budget.costs,net=expectedFunding-costs;
  if(rate<=0||net<policy.minNetUsd)throw Error('Funding does not cover costs and your minimum return');
  return {asset:a.id,notional:size,hedgeQty,rate,expectedFunding,costs,net,budget,returnPct:net/policy.capital*100,breakEvenHours:costs/(hedgeQty*oracle*rate),capacity:Math.min(spot.capacity,perp.capacity/hedgeDollarRatio),spotMid:spot.mid,perpMid:perp.mid,at:now,expiresAt:now+10000};
}
