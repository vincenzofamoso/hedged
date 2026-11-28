export function fundingSlots(records,hours){
 const clean=[...new Map((records??[]).filter(r=>Number.isFinite(r.time)&&r.fundingRate!==null&&r.fundingRate!==''&&Number.isFinite(Number(r.fundingRate))).map(r=>[Math.round(r.time/3600000),r])).values()].sort((a,b)=>a.time-b.time);
 if(!clean.length)return [];
 const last=Math.round(clean.at(-1).time/3600000),byHour=new Map(clean.map(r=>[Math.round(r.time/3600000),r]));
 return Array.from({length:hours},(_,i)=>{const hour=last-hours+1+i,r=byHour.get(hour);return {time:hour*3600000,rate:r?Number(r.fundingRate):null};});
}
