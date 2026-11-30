// Shared by the public calculator and the automatic entry policy. All balances
// are USDC; spot and isolated margin are separate, never counted twice.
export const HEDGE_RULES = Object.freeze({version:2, leverage:1, reserveFraction:.1, allocation:.45, adverseMove:.25, liquidationBuffer:.25});
const number=(n,name,min,max)=>{if(n===null||n===''||typeof n==='boolean'||!Number.isFinite(Number(n))||Number(n)<min||Number(n)>max)throw Error(`Invalid ${name}`);return Number(n);};
export function hedgeCapital({capital,hedgeRatio=1,spotFee=.0007,perpFee=.00045,slippageBps=50,spreadBps=0,maxNotional,spotCapacity=Infinity,perpCapacity=Infinity,fixedCosts=0}) {
  capital=number(capital,'capital',10,1e7);hedgeRatio=number(hedgeRatio,'hedge price ratio',.000001,1e6);
  spotFee=number(spotFee,'spot fee',0,.01);perpFee=number(perpFee,'perpetual fee',0,.01);
  const slip=number(slippageBps,'slippage',0,100)/10000,spread=number(spreadBps,'spread',0,1000)/10000;
  fixedCosts=number(fixedCosts,'fixed costs',0,capital);
  maxNotional=number(maxNotional??capital*HEDGE_RULES.allocation,'maximum notional',0,1e7);
  for(const cap of [spotCapacity,perpCapacity])if(!(cap>=0))throw Error('Invalid liquidity capacity');
  const reserve=capital*HEDGE_RULES.reserveFraction;
  // k uses the higher of mark and order-book prices. Add a price-move buffer
  // to initial margin, reserve the complete round trip, and retain 10% cash.
  const costRate=2*(spotFee+hedgeRatio*perpFee)+2*slip*(1+hedgeRatio)+spread;
  const marginRate=hedgeRatio*(1+slip),cashRate=1.01;
  const capitalLimit=Math.max(0,(capital-reserve-fixedCosts)/(cashRate+marginRate+costRate));
  const notional=Math.floor(Math.min(capitalLimit,maxNotional/Math.max(1,hedgeRatio),spotCapacity,perpCapacity/hedgeRatio)*1e6)/1e6;
  const spotCash=notional*cashRate,margin=notional*marginRate,costs=notional*costRate+fixedCosts;
  return {notional,shortNotional:notional*hedgeRatio,spotCash,margin,costs,reserve,unallocated:Math.max(0,capital-spotCash-margin-costs-reserve),capital,costRate,capitalLimit,leverage:1};
}

// Exit the whole hedge at the earlier price. This is an order trigger, not a
// guaranteed fill or protection against a gap through the liquidation price.
export function hedgeExit({entryPrice,liquidationPrice,mark}) {
  entryPrice=number(entryPrice,'entry price',Number.MIN_VALUE,1e15);
  liquidationPrice=number(liquidationPrice,'liquidation price',Number.MIN_VALUE,1e15);
  mark=number(mark,'mark price',Number.MIN_VALUE,1e15);
  const trigger=Math.min(entryPrice*(1+HEDGE_RULES.adverseMove),liquidationPrice/(1+HEDGE_RULES.liquidationBuffer));
  return {trigger,close:mark>=trigger,liquidationDistance:liquidationPrice/mark-1};
}
