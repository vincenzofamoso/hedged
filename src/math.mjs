import {MATCHED_ASSETS} from './registry.mjs';
export const HOUR=3600000;
export function finite(n,label='Value',min=-Infinity,max=Infinity){if(n===null||n===undefined||n===''||typeof n==='boolean')throw new Error(`${label} is required`);n=Number(n);if(!Number.isFinite(n)||n<min||n>max)throw new Error(`${label} must be between ${min} and ${max}`);return n;}
export function bookFill(levels,qty){qty=finite(qty,'Quantity',0.00000001);let remaining=qty,value=0;for(const l of levels??[]){const p=Number(l.px),size=Number(l.sz);if(!(Number.isFinite(p)&&Number.isFinite(size)&&p>0&&size>0))continue;const take=Math.min(size,remaining);value+=take*p;remaining-=take;if(remaining<=1e-9)break;}return {complete:remaining<=1e-9,filled:qty-remaining,average:qty>remaining?value/(qty-remaining):null,unfilled:Math.max(remaining,0)};}
export function plan(market,input,book){
 const capital=finite(input.capital,'Capital',10,1e7),allocation=finite(input.allocation,'Spot allocation',10,85)/100,days=finite(input.days,'Days',1,30);
 const spotFee=finite(input.spotFeeBps,'Spot fee',0,1000)/1e4,perpFee=finite(input.perpFeeBps,'Perp fee',0,1000)/1e4,slip=finite(input.slippageBps,'Spot slippage',0,2000)/1e4,gas=finite(input.gas,'Round-trip gas',0,1000);
 const spot=finite(market.spot?.price,'Spot reference',0.000000001),perp=finite(market.perp?.mark,'Perpetual mark',0.00001),mult=finite(market.multiplier?.value,'Wrapper multiplier',0.000001);
 const amount=capital*allocation,tokenQty=amount/(spot*(1+slip)),precision=10**finite(market.perp.szDecimals??4,'Size precision',0,8),hedgeQty=Math.floor(tokenQty*mult*precision)/precision,notional=hedgeQty*perp;
 if(!(hedgeQty>0))throw Error('Position is below the perpetual minimum size precision');
 const maxLeverage=finite(market.perp.maxLeverage,'Market leverage',1,100);
 const fresh=Date.now()-(market.perp.at??0)<90000&&Date.now()-(market.spot.at??0)<90000&&Date.now()-(book?.time??0)<60000;
 const sell=bookFill(book?.levels?.[0],hedgeQty),buy=bookFill(book?.levels?.[1],hedgeQty);
 const costs=amount-tokenQty*spot*(1-slip)+(amount+tokenQty*spot*(1-slip))*spotFee+hedgeQty*((sell.average??perp)+(buy.average??perp))*perpFee+gas+(sell.complete&&buy.complete?(buy.average-sell.average)*hedgeQty:0);
 const hourly=finite(market.perp.funding,'Funding',-1,1),gross=notional*hourly*24*days,net=gross-costs,margin=Math.max(0,Math.min(notional,capital-amount-costs-capital*.1));
 const leverage=notional/margin,maintenance=notional/(maxLeverage*2),shockRoom=(margin-maintenance)/(notional+maintenance)*100;
 const core=market.spotVenue==='hypercore',spotLimit=core?market.spot?.paperLimit??0:(market.spot?.liquidity??0)*.02;
 const spotBuy=core?bookFill(market.spot?.book?.levels?.[1],tokenQty):null,spotSell=core?bookFill(market.spot?.book?.levels?.[0],tokenQty):null;
 const spotCovered=!core||(spotBuy.complete&&spotSell.complete&&spotBuy.average<=spot*(1+slip)&&spotSell.average>=spot*(1-slip));
 const warnings=[];
 if(!fresh)warnings.push('Market data is stale. Refresh before interpreting this model.');
 if(!['equity','crypto'].includes(market.kind))warnings.push('ETF/index proxy: exposure does not match. Research only.');
 if(!market.multiplier?.valid)warnings.push('Wrapper ratio is unavailable or a corporate action is pending.');
 if(!market.bridgeVerified)warnings.push('Bridge mapping could not be verified.');
 if(!spotLimit)warnings.push('Spot liquidity unavailable.');
 if(amount>spotLimit)warnings.push(core?'Position exceeds 10% of observed two-sided spot depth within 1%. Reduce size.':'Position exceeds 2% of reported pool liquidity. Reduce size.');
 if(!spotCovered)warnings.push('Spot book cannot cover both legs within modeled slippage.');
 if(notional<10)warnings.push('Perpetual notional is below the $10 venue minimum.');
 if(!sell.complete||!buy.complete)warnings.push('Observed perpetual book cannot cover both entry and exit.');
 if(leverage>1)warnings.push('Budget cannot cover 1x margin, full modeled costs and a 10% cash reserve. Reduce spot allocation.');
 if(shockRoom<15)warnings.push('Short margin has less than 15% indicative upside room.');
 if(hourly<=0)warnings.push('Funding currently costs the short.');
 if(net<=0)warnings.push('Projected funding does not cover modeled round-trip costs.');
 return {spotReference:spot,perpReference:perp,multiplier:mult,maxLeverage,capital,allocation,days,amount,tokenQty,hedgeQty,notional,margin,leverage,shockRoom,costs,gross,net,annualizedNet:net/capital*365/days,breakEvenHours:hourly>0?costs/(notional*hourly):null,entryPerp:sell.average,exitPerp:buy.average,spotEntry:spot*(1+slip),spotExit:spot*(1-slip),warnings,fresh,residualExposure:(tokenQty*mult-hedgeQty)*perp,paperAllowed:notional>=10&&fresh&&['equity','crypto'].includes(market.kind)&&market.multiplier?.valid&&market.bridgeVerified&&sell.complete&&buy.complete&&margin>0&&amount<=spotLimit&&spotCovered&&leverage<=1&&shockRoom>=15,assumptions:{spotFee,perpFee,slip,gas},hourly};
}
export function fundingAccrual(position,records,end=Date.now()){
 const start=position.openedAt,latest=Math.min(end,position.closedAt??end);const first=(Math.floor(start/HOUR)+1)*HOUR,last=Math.floor(latest/HOUR)*HOUR;
 const expected=last<first?0:Math.floor((last-first)/HOUR)+1,seen=new Set(),used=[];
 for(const r of records??[]){const t=Number(r.time),bucket=Math.round(t/HOUR)*HOUR,rate=Number(r.fundingRate);if(t>latest||bucket<first||bucket>last||seen.has(bucket)||!Number.isFinite(rate)||Math.abs(t-bucket)>60000)continue;seen.add(bucket);used.push({time:t,rate});}
 used.sort((a,b)=>a.time-b.time);
 // Fixed entry notional is deliberate: fundingHistory lacks historical oracle
 // notionals. Never label this approximation as actual account funding.
 return {amount:used.reduce((s,r)=>s+position.plan.notional*r.rate,0),count:used.length,expected,missing:Math.max(0,expected-used.length),records:used};
}
export function markPosition(position,market,book,records,now=Date.now()){
 const p=position.plan,a=p.assumptions,exit=bookFill(book?.levels?.[1],p.hedgeQty);
 const core=market.spotVenue==='hypercore',spotExit=core?bookFill(market.spot?.book?.levels?.[0],p.tokenQty):null;
 if(!exit.complete||!(market.spot?.price>0)||(core&&(!spotExit.complete||spotExit.average<market.spot.price*(1-a.slip)||Date.now()-(market.spot?.at??0)>60000)))return {unavailable:true,error:'Exit price/depth unavailable'};
 const funding=fundingAccrual(position,records,now),spotPnl=p.tokenQty*(market.spot.price*(1-a.slip)-p.spotEntry),perpPnl=p.hedgeQty*(p.entryPerp-exit.average);
 const fees=p.amount*a.spotFee+p.tokenQty*market.spot.price*(1-a.slip)*a.spotFee+p.hedgeQty*(p.entryPerp+exit.average)*a.perpFee+a.gas;
 const net=spotPnl+perpPnl+funding.amount-fees,shortEquity=p.margin+perpPnl+funding.amount,maintenance=p.hedgeQty*exit.average/(market.perp.maxLeverage*2);
 const ratioChanged=!market.multiplier?.valid||Math.abs(market.multiplier.value/position.multiplier-1)>1e-8;
 return {funding,spotPnl,perpPnl,fees,net,equity:p.capital+net,shortEquity,maintenance,marginBreach:shortEquity<=maintenance,ratioChanged,exitPerp:exit.average,exitSpot:market.spot.price*(1-a.slip),at:now,complete:funding.missing===0&&!ratioChanged&&shortEquity>maintenance};
}
export function validatePortfolio(value){
 if(!Array.isArray(value)||value.length>100)throw Error('Backup must contain at most 100 positions');const ids=new Set();
 for(const p of value){
 if(p.version!==1||!MATCHED_ASSETS.some(a=>a.id===p.asset)||typeof p.id!=='string'||!p.id.length||p.id.length>80||ids.has(p.id)||!['open','closed'].includes(p.status))throw Error('Invalid or duplicate position');ids.add(p.id);
 if(typeof p.openedAt!=='number'||typeof p.multiplier!=='number')throw Error('Invalid position numbers');
 finite(p.openedAt,'Open timestamp',0,Date.now()+60000);finite(p.multiplier,'Multiplier',.000001,1e6);
 for(const k of ['capital','amount','tokenQty','hedgeQty','notional','margin','entryPerp','spotEntry']){if(typeof p.plan?.[k]!=='number')throw Error('Invalid plan numbers');finite(p.plan[k],k,.00000001,1e10);}
 for(const k of ['spotFee','perpFee','slip','gas'])if(typeof p.plan?.assumptions?.[k]!=='number')throw Error('Invalid cost numbers');
 for(const k of ['spotFee','perpFee','slip'])finite(p.plan?.assumptions?.[k],k,0,1);finite(p.plan?.assumptions?.gas,'Gas',0,1000);
 if(p.status==='closed'){if(typeof p.closedAt!=='number'||typeof p.closeResult?.funding?.amount!=='number')throw Error('Invalid close');for(const k of ['net','spotPnl','perpPnl','fees'])if(typeof p.closeResult?.[k]!=='number')throw Error('Invalid close values');finite(p.closedAt,'Close timestamp',p.openedAt,Date.now()+60000);for(const k of ['net','spotPnl','perpPnl','fees'])finite(p.closeResult?.[k],k,-1e12,1e12);finite(p.closeResult?.funding?.amount,'Funding',-1e12,1e12);}
 }return value;
}
