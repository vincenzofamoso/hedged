import test from 'node:test';
import assert from 'node:assert/strict';
import {coreEntryHedge} from '../src/entry-hedge.mjs';
import {coreOrder} from '../src/hypercore.mjs';
import {CRYPTO_ASSETS} from '../src/registry.mjs';
const a=CRYPTO_ASSETS.find(a=>a.id==='BTC'),cloid='0x'+'1'.repeat(32);
const book=()=>({time:Date.now(),coin:a.spotCoin,levels:[[{px:'60721',sz:'10'}],[{px:'60723',sz:'10'}]]});
const account=()=>({stock:'0',szDecimals:5,assetId:0,position:null});
const detail=()=>({market:{multiplier:{value:1}},book:book()});
const quote=(budget='11')=>coreOrder(a,book(),{side:'buy',value:budget,slippage:50,cloid});
test('11 USDC BTC buy cannot pass on gross quantity when net rounds below the short minimum',()=>{
 const q=quote();assert.equal(q.order.s,'0.00017');
 assert.throws(()=>coreEntryHedge(a,q,account(),detail()),/After the 1%.*at least \$11\.10/);
});
test('suggested budget crosses the lot boundary; full-fill estimates remain conservative',()=>{
 const q=quote('11.10'),r=coreEntryHedge(a,q,account(),detail());
 assert.equal(r.received,'0.0001782');assert.equal(r.size,'0.00017');
 assert.throws(()=>coreEntryHedge(a,quote('11.09'),account(),detail()),/below the \$10/);
});
test('existing spot and existing shorts are reconciled before sizing the additional hedge',()=>{
 assert.equal(coreEntryHedge(a,quote(),{...account(),stock:'0.00002'},detail()).size,'0.00018');
 assert.equal(coreEntryHedge(a,quote('30'),{...account(),stock:'0.0002',position:{szi:'-0.0002'}},detail()).size,'0.00047');
 assert.throws(()=>coreEntryHedge(a,quote(),{...account(),stock:'0.00017',position:{szi:'-0.00017'}},detail()),/below the \$10/);
});
test('stale books, unavailable fee terms, insufficient depth and invalid exposure fail closed',()=>{
 const d=detail();d.book.time-=16000;assert.throws(()=>coreEntryHedge(a,quote('30'),account(),d),/Fresh short/);
 assert.throws(()=>coreEntryHedge(a,{...quote('30'),feeReservePct:undefined},account(),detail()),/fee reserve/);
 const thin=detail();thin.book.levels[0][0].sz='0.0001';assert.throws(()=>coreEntryHedge(a,quote('30'),account(),thin),/depth/);
 assert.throws(()=>coreEntryHedge(a,quote('30'),{...account(),stock:'not a balance'},detail()));
});
test('conversion to thousand-token perpetual units happens after the spot fee reserve',()=>{
 const bonk=CRYPTO_ASSETS.find(a=>a.id==='BONK');
 const q={kind:'core-spot',side:'buy',feeReservePct:1,order:{s:'1000000',p:'0.00002',c:cloid}};
 const d={market:{multiplier:{value:bonk.ratio}},book:{time:Date.now(),levels:[[{px:'0.02',sz:'100000'}],[{px:'0.021',sz:'100000'}]]}};
 assert.deepEqual(coreEntryHedge(bonk,q,{stock:'0',szDecimals:0,assetId:1},d),{received:'990000',size:'990'});
});
