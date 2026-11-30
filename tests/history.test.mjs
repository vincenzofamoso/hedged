import test from 'node:test';
import assert from 'node:assert/strict';
import {FundingStore} from '../server/funding-store.mjs';
import {fundingEstimate,historyWindow,HOUR} from '../src/history-model.mjs';
const now=Date.now(),end=Math.floor(now/HOUR)*HOUR;
test('funding estimate sums positive and negative settlements, excludes entry boundary and charges all four executions',()=>{
 const model=fundingEstimate([{time:end-2*HOUR,fundingRate:.5},{time:end-HOUR,fundingRate:.001},{time:end,fundingRate:-.0002}],{start:end-2*HOUR,end,capital:1000,allocation:40,spotFeeBps:10,perpFeeBps:5,slippageBps:10,fixedCosts:1});
 assert(Math.abs(model.gross-.32)<1e-12);assert(Math.abs(model.costs-3.8)<1e-12);assert.equal(model.observed,2);assert.equal(model.missing,0);assert.equal(model.negativeHours,1);
});
test('gaps never become fabricated zero-rate observations and duplicates are idempotent',()=>{
 const model=fundingEstimate([{time:end,fundingRate:.001},{time:end,fundingRate:.001}],{start:end-3*HOUR,end,capital:1000});assert.equal(model.observed,1);assert.equal(model.missing,2);assert.equal(model.curve.length,1);
 assert.throws(()=>historyWindow(0,now));assert.throws(()=>historyWindow(now,now+HOUR));assert.throws(()=>fundingEstimate([],{start:0,end,capital:'',allocation:40}));
});
test('archive validates identities, persists ordered unique rows and rolls back malformed pages',t=>{
 const store=new FundingStore(':memory:');t.after(()=>store.close());
 store.insert('BTC',[{coin:'BTC',time:end,fundingRate:'0.00001'}]);store.insert('BTC',[{coin:'BTC',time:end,fundingRate:'-0.00001'}]);
 assert.deepEqual(store.read('BTC',end-HOUR,end).map(r=>({...r})),[{time:end,fundingRate:-.00001}]);
 assert.throws(()=>store.insert('BTC',[{coin:'BTC',time:end-HOUR,fundingRate:0},{coin:'ETH',time:end-2*HOUR,fundingRate:0}]));assert.equal(store.status().markets[0].records,1);
});
test('history pagination continues beyond 500 and advances strictly',async t=>{
 const calls=[],a={id:'BTC',coin:'BTC'},start=end-600*HOUR;
 const store=new FundingStore(':memory:',{fetcher:async(_url,opts)=>{const p=JSON.parse(opts.body);calls.push(p.startTime);return Response.json(calls.length===1?Array.from({length:500},(_,i)=>({coin:'BTC',time:start+i*HOUR,fundingRate:0})):[{coin:'BTC',time:end,fundingRate:.001}]);}});t.after(()=>store.close());
 const r=await store.syncMarket(a,start,end);assert.equal(r.complete,true);assert.equal(calls[1],start+499*HOUR+1);assert.equal(store.status().markets[0].records,501);
});
test('millisecond-offset settlements are labeled by UTC hour without losing the latest payment',t=>{
 const store=new FundingStore(':memory:',{now:()=>end+5000});t.after(()=>store.close());store.insert('BTC',[{coin:'BTC',time:end+34,fundingRate:.0001}]);assert.deepEqual(store.read('BTC',end-HOUR,end).map(r=>({...r})),[{time:end,fundingRate:.0001}]);assert.equal(store.db.prepare('SELECT time FROM funding').get().time,end+34);
});
