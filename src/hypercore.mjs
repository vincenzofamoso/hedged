// Pinned identities prevent ticker collisions; metadata is verified again before quoting.
import {units} from './live-core.mjs';
import {formatUnits,parseUnits} from 'viem';
export const CORE_USDC='0x6d1e7cde53ba9467b783cb7c530ce054';
export function verifyCore(a,meta){
 const token=meta?.tokens?.find(t=>t.index===a.tokenIndex),cash=meta?.tokens?.find(t=>t.index===0),pair=meta?.universe?.find(p=>p.index===a.spotIndex);
 if(!token||token.name!==a.stock||token.tokenId?.toLowerCase()!==a.tokenId||token.szDecimals!==a.spotDecimals||token.weiDecimals!==a.weiDecimals||cash?.name!=='USDC'||cash?.tokenId?.toLowerCase()!==CORE_USDC||pair?.name!==a.spotCoin||pair.tokens.length!==2||pair.tokens[0]!==a.tokenIndex||pair.tokens[1]!==0)throw Error('Spot token or USDC market identity changed; trading blocked');
 return true;
}
export function freshBook(book,now=Date.now()){
 if(!book||!Number.isFinite(book.time)||now-book.time>15000||book.time>now+5000||!book.levels?.[0]?.length||!book.levels?.[1]?.length)throw Error('Fresh two-sided spot depth unavailable');
 for(const side of book.levels)for(const l of side)if(!(Number(l.px)>0&&Number(l.sz)>0))throw Error('Malformed spot book');
 if(Number(book.levels[0][0].px)>=Number(book.levels[1][0].px))throw Error('Crossed spot book');
}
export function coreReference(a,book){freshBook(book);const bid=Number(book.levels[0][0].px),ask=Number(book.levels[1][0].px),price=(bid+ask)/2;
 const depths=book.levels.map((levels,i)=>levels.reduce((n,l)=>n+((i?Number(l.px)<=price*1.01:Number(l.px)>=price*.99)?Number(l.px)*Number(l.sz):0),0));
 return {price,depthUsd:Math.min(...depths),paperLimit:Math.min(...depths)*.1,book,liquidity:null,at:book.time,type:'orderbook',pair:a.spotCoin,dex:'HyperCore',url:`https://app.hyperliquid.xyz/trade/${encodeURIComponent(a.spotCoin)}`};
}
export function coreBalance(state,index,decimals){const rows=state?.balances;if(!Array.isArray(rows))throw Error('Spot balances unavailable');const b=rows.find(b=>b.token===index);if(!b)return '0';const exact=v=>{const s=String(v);if(!/^\d+(\.\d+)?$/.test(s)||(s.split('.')[1]?.length??0)>decimals)throw Error('Invalid balance precision');return parseUnits(s,decimals);};const total=exact(b.total),hold=exact(b.hold);if(total<0n||hold<0n||hold>total)throw Error('Invalid available spot balance');return formatUnits(total-hold,decimals);}
export function standardAccount(mode){if(mode==='disabled')return;const message=mode==='default'?'Trading requires Hyperliquid Standard account mode. Complete account setup in the funding panel before trading.':'Trading currently requires Hyperliquid Standard account mode; unified/portfolio balances need separate margin handling. Manage account mode on Hyperliquid.';throw Object.assign(Error(message),{code:'ACCOUNT_MODE_REQUIRED',mode});}
export function coreOrder(a,book,{side,value,slippage=50,cloid,now=Date.now()}){
 freshBook(book,now);if(book.coin!==a.spotCoin)throw Error('Wrong spot order book');
 if(!['buy','sell'].includes(side)||!Number.isInteger(slippage)||slippage<10||slippage>100||!/^0x[0-9a-f]{32}$/i.test(cloid))throw Error('Invalid spot order');
 const buy=side==='buy',levels=book.levels[buy?1:0],best=Number(levels[0].px),bound=best*(1+(buy?1:-1)*slippage/10000),dec=Math.min(8-a.spotDecimals,Math.max(0,4-Math.floor(Math.log10(bound)))),scale=10**dec;
 const price=(buy?Math.floor(bound*scale):Math.ceil(bound*scale))/scale;if(!(price>0))throw Error('Price below venue precision');
 // Reserve 1% for fees. Integer sizing keeps the complete worst-case buy below the reviewed USDC budget.
 const budget=units(value,buy?6:a.weiDecimals),price18=parseUnits(String(price),18),lot=10n**BigInt(18-a.spotDecimals);
 const quantity=buy?(budget*10n**30n*100n/(price18*101n)/lot)*lot:(parseUnits(String(value),18)/lot)*lot;
 const s=formatUnits(quantity,18),size=Number(s);if(!(size>0)||size*best<10)throw Error('Spot opening/sale is below the $10 venue minimum');
 let remaining=size,notional=0;for(const l of levels){const px=Number(l.px);if(buy?px>price:px<price)break;const take=Math.min(remaining,Number(l.sz));remaining-=take;notional+=take*px;}
 if(remaining>size*1e-12)throw Error('Insufficient spot depth inside the slippage limit');
 let reverse=size,reverseUsd=0;for(const l of book.levels[buy?0:1]){const take=Math.min(reverse,Number(l.sz));reverse-=take;reverseUsd+=take*Number(l.px);}
 if(reverse>size*1e-12)throw Error('Spot exit depth cannot cover this size');
 return {order:{a:10000+a.spotIndex,b:buy,p:String(price),s,r:false,t:{limit:{tif:'Ioc'}},c:cloid},outputAmount:buy?s:String(notional*.99),minimum:buy?'0':String(size*price*.99),roundTripReference:buy?String(reverseUsd*.99):null,budget:String(value),maxSpend:buy?size*price*1.01:null,feeReservePct:1,at:now,expiresAt:now+60000,side,kind:'core-spot',step:buy?'spot-buy':'spot-sell'};
}
export function validateCoreOrder(a,book,order){freshBook(book);if(book.coin!==a.spotCoin||order.a!==10000+a.spotIndex||order.r!==false||order.t?.limit?.tif!=='Ioc')throw Error('Spot order identity mismatch');let size=Number(order.s);for(const l of book.levels[order.b?1:0]){if(order.b?Number(l.px)>Number(order.p):Number(l.px)<Number(order.p))break;size-=Math.min(size,Number(l.sz));}if(size>Number(order.s)*1e-12)throw Error('Spot price/depth moved outside the reviewed limit. Review again.');}
