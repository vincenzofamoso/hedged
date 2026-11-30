export const HOUR = 3_600_000;
export function historyWindow(start, end, now = Date.now()) {
  start = Number(start); end = Number(end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < now - 366 * 24 * HOUR || end > now || end <= start || end - start < HOUR)
    throw Error('Choose a window of at least one hour within the last 365 days.');
  return {start: Math.floor(start), end: Math.floor(end)};
}
export function cleanFunding(records, start, end) {
  return [...new Map(records.filter(r => Number.isSafeInteger(r.time) && r.time > start && r.time <= end && r.fundingRate !== null && r.fundingRate !== '' && Number.isFinite(Number(r.fundingRate))).map(r => [r.time, {time:r.time, fundingRate:Number(r.fundingRate)}])).values()].sort((a,b)=>a.time-b.time);
}
// Constant-dollar notional sensitivity, not a fixed-quantity or executable strategy backtest.
export function fundingEstimate(records, {start, end, capital, allocation=45, spotFeeBps=30, perpFeeBps=5, slippageBps=50, fixedCosts=0}) {
  const values={capital,allocation,spotFeeBps,perpFeeBps,slippageBps,fixedCosts};
  for(const [key,value] of Object.entries(values)) if(value==='' || !Number.isFinite(Number(value)) || Number(value)<0) throw Error(`Invalid ${key}`);
  capital=Number(capital); allocation=Number(allocation);
  if(capital<10||capital>1e7||allocation<10||allocation>45||spotFeeBps>1000||perpFeeBps>1000||slippageBps>1000||fixedCosts>capital) throw Error('Inputs exceed model bounds.');
  const rows=cleanFunding(records,start,end),costRate=(2*Number(spotFeeBps)+2*Number(perpFeeBps)+4*Number(slippageBps))/10000;
  if(Number(fixedCosts)>=capital*.9)throw Error('Fixed costs leave no capital for the hedge and reserve.');
  const notional=Math.min(capital*allocation/100,(capital*.9-Number(fixedCosts))/(2+costRate));
  const costs=notional*costRate+Number(fixedCosts);
  const expected=Math.floor(end/HOUR)-Math.floor(start/HOUR);
  const hours=new Set(rows.map(r=>Math.floor(r.time/HOUR)));
  let total=0;
  const curve=rows.map(r=>{total+=notional*r.fundingRate;return {...r,gross:total,net:total-costs};});
  return {notional,capital,costs,gross:total,net:total-costs,returnPct:(total-costs)/capital*100,expected,observed:hours.size,missing:Math.max(0,expected-hours.size),coverage:expected?Math.min(1,hours.size/expected):0,positiveHours:rows.filter(r=>r.fundingRate>0).length,negativeHours:rows.filter(r=>r.fundingRate<0).length,curve};
}
