// Funding ledger amounts are signed receipts. Projections use oracle notionals,
// not mark prices; neither projections nor price P&L are settled funding.
export const numeric=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
export const positive=v=>numeric(v)>0?Number(v):null;
export function valuePosition(row){
 const {size,mark,oracle,fundingRate,spotQuantity,spotPrice,ratio,entryPrice}=row;
 const short=size<0?-size:0,spotExposure=spotQuantity===0?0:spotQuantity!==null&&ratio!==null?spotQuantity*ratio:null;
 const residual=spotExposure===null?null:spotExposure+size;
 const tolerance=Math.max(Math.max(Math.abs(size),Math.abs(spotExposure??0))*.01,1e-12);
 const status=spotQuantity===null?'Spot unavailable':size>0?'Long perpetual':short===0?'Spot only':spotExposure===null?'Hedge ratio unavailable':spotExposure===0?'Short only':Math.abs(residual)<=tolerance?'Hedged':residual>0?'Partially hedged':'Overhedged';
 return {...row,status,residual,spotExposure,spotValue:spotQuantity===0?0:spotQuantity!==null&&spotPrice!==null?spotQuantity*spotPrice:null,perpValue:mark!==null?Math.abs(size)*mark:null,
  pricePnl:size===0?0:mark!==null&&entryPrice!==null?size*(mark-entryPrice):null,
  projectedHourly:size===0?0:oracle!==null&&fundingRate!==null?-size*oracle*fundingRate:null};
}
export function applyPositionContext(rows,coin,ctx){
 return rows.map(row=>{
  if(row.coin===coin)return valuePosition({...row,mark:numeric(ctx.markPx)>0?numeric(ctx.markPx):null,oracle:numeric(ctx.oraclePx)>0?numeric(ctx.oraclePx):null,fundingRate:numeric(ctx.funding)});
  if(row.spotCoin===coin)return valuePosition({...row,spotPrice:numeric(ctx.midPx??ctx.markPx)>0?numeric(ctx.midPx??ctx.markPx):null});
  return row;
 });
}
export function fundingSummary(rows){return {net:rows.reduce((n,r)=>n+r.usdc,0),received:rows.reduce((n,r)=>n+Math.max(0,r.usdc),0),paid:rows.reduce((n,r)=>n+Math.max(0,-r.usdc),0)};}
export function fundingRecord(r){
 const d=r?.delta,time=numeric(r?.time),usdc=numeric(d?.usdc),rate=numeric(d?.fundingRate),size=numeric(d?.szi);
 if(d?.type!=='funding'||typeof d.coin!=='string'||time===null||usdc===null||rate===null||size===null)throw Error('Malformed funding ledger response');
 return {id:[r.hash??'',time,d.coin,d.szi,d.usdc].join(':'),time,coin:d.coin,usdc,rate,size,hash:r.hash??null};
}
