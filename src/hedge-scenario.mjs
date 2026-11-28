import {finite} from './math.mjs';
// A scenario, not an execution quote. Wrapper ratio and absolute book spread stay
// fixed. Funding uses entry notional, matching the planner's stated convention.
export function hedgeScenario(calc,{stockMove=0,basisChange=0,fundingFactor=1,day=calc.days}={}){
 const move=finite(stockMove,'Stock move',-50,50)/100,change=finite(basisChange,'Basis change',-100,100)/100;
 const t=finite(day,'Scenario day',0,calc.days),progress=t/calc.days;
 const s=calc.spotReference,m=calc.multiplier,p=calc.perpReference,a=calc.assumptions;
 if(![s,m,p,calc.entryPerp,calc.exitPerp].every(x=>Number.isFinite(x)&&x>0))throw Error('Complete spot and perpetual references are required');
 const underlying=s/m,entryBasis=p/underlying-1,exitUnderlying=underlying*(1+move*progress),exitBasis=entryBasis+change*progress;
 const futureSpot=exitUnderlying*m,futurePerp=exitUnderlying*(1+exitBasis),exitAsk=calc.exitPerp+futurePerp-p;
 if(!(futurePerp>0&&exitAsk>0))throw Error('This gap assumption implies a nonpositive perpetual price');
 const stockPnl=calc.tokenQty*(futureSpot-s),shortPnl=calc.hedgeQty*(p-futurePerp);
 const funding=calc.notional*calc.hourly*24*t*finite(fundingFactor,'Funding factor',-1,1);
 const spotExit=calc.tokenQty*futureSpot*(1-a.slip);
 const spotSlippage=calc.tokenQty*(s+futureSpot)*a.slip,spotFees=(calc.amount+spotExit)*a.spotFee;
 const spread=calc.hedgeQty*(calc.exitPerp-calc.entryPerp),perpFees=calc.hedgeQty*(calc.entryPerp+exitAsk)*a.perpFee;
 const costs=spotSlippage+spotFees+spread+perpFees+a.gas,net=stockPnl+shortPnl+funding-costs;
 const stockOnly=stockPnl-spotSlippage-spotFees-a.gas;
 const basisPnl=calc.hedgeQty*((p-underlying)-(futurePerp-exitUnderlying));
 const residualPnl=(calc.tokenQty*m-calc.hedgeQty)*(exitUnderlying-underlying);
 const shortEquity=calc.margin+calc.hedgeQty*(calc.entryPerp-futurePerp)+funding;
 const maintenance=calc.hedgeQty*futurePerp/(calc.maxLeverage*2);
 return {day:t,stockPnl,shortPnl,funding,costs,net,stockOnly,hedgeImpact:net-stockOnly,basisPnl,residualPnl,entryBasis:entryBasis*100,exitBasis:exitBasis*100,futureSpot,futurePerp,marginBreach:shortEquity<=maintenance,
 costRows:[['Spot fees',spotFees,'#7761e3'],['Spot slippage',spotSlippage,'#a293e7'],['Perp fees',perpFees,'#46a6b6'],['Book spread',spread,'#99cbd2'],['Bridge + gas',a.gas,'#b4b8c7']]};
}

// Thresholds hold the chosen end prices/funding assumptions fixed; they are not
// estimates of future rates or probabilities. No automatic trade or target fill.
export function profitMetrics(calc,result){
 const pricePnl=result.stockPnl+result.shortPnl,income=pricePnl+result.funding;
 const shortfall=Math.max(0,-result.net),fundingNeeded=Math.max(0,result.costs-pricePnl);
 const requiredHourly=result.day>0&&calc.notional>0?fundingNeeded/(calc.notional*24*result.day):null;
 const endUnderlying=result.futureSpot/calc.multiplier;
 const sensitivity=calc.hedgeQty*endUnderlying*(1+calc.assumptions.perpFee)/100;
 const additionalNarrowing=sensitivity>0?shortfall/sensitivity:null;
 return {pricePnl,income,shortfall,requiredHourly,additionalNarrowing,returnPct:result.net/calc.capital*100,coverage:result.costs>0?income/result.costs*100:null,
 status:Math.abs(result.net)<.005?'break-even':result.net>0?'profit':'loss'};
}
