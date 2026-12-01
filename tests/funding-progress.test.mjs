import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSetupAccount,fundingProgress,suggestedAllocation} from '../src/funding-progress.mjs';
const balances=(overrides={})=>({mode:'unifiedAccount',spot:8.368042,perps:0,xyz:0,elysium:'0',hasExposure:false,...overrides});
test('funded Unified account can review Standard setup while a $10 balance remains below hedge minimum',()=>{
 const b=balances();assert.doesNotThrow(()=>assertSetupAccount(b,'unifiedAccount'));const p=fundingProgress(b,true);assert.equal(p.funded,true);assert.equal(p.standard,false);assert.equal(p.total,8.368042);assert.equal(p.ready,false);assert.equal(suggestedAllocation(b,true),null);
 const duplicated=balances({perps:8.368042,xyz:8.368042});assert.equal(fundingProgress(duplicated,true).total,8.368042,'Unified collateral is not counted multiple times');
});
test('mode changes, unknown state, existing exposure and unfunded accounts stop setup',()=>{
 for(const mode of ['default','unifiedAccount','portfolioMargin','dexAbstraction'])assert.doesNotThrow(()=>assertSetupAccount(balances({mode}),mode));
 for(const b of [balances({mode:'disabled'}),balances({mode:'unknown'}),balances({hasExposure:true}),balances({hasExposure:undefined}),balances({mode:'default',spot:0})])assert.throws(()=>assertSetupAccount(b));
 assert.throws(()=>assertSetupAccount(balances({mode:'portfolioMargin'}),'unifiedAccount'),/changed after review/);
});
test('suggested allocation uses deposited USDC in either direction and never rounds above spendable cash',()=>{
 for(const spot of [0,8.368042,8.36804299,24,24.1,100])for(const perps of [0,8.368042,24,100]){
  const b=balances({mode:'disabled',spot,perps}),q=suggestedAllocation(b,true);if(!q)continue;
  assert.ok(Number(q.amount)>0);assert.ok(Number(q.amount)<=b[q.source]);assert.ok((q.amount.split('.')[1]?.length??0)<=6);
  const after={...b,[q.source]:b[q.source]-Number(q.amount),[q.destination]:b[q.destination]+Number(q.amount)};
  assert.ok(Math.abs(after.spot+after.perps-spot-perps)<1e-8);if(spot+perps>=24){assert.ok(after.spot>=11-1e-6);assert.ok(after.perps>=13-1e-6);}
 }
 assert.equal(suggestedAllocation(balances({mode:'disabled',hasExposure:true}),true),null);
 const p=fundingProgress(balances({mode:'disabled',spot:11,perps:13}),true);assert.equal(p.ready,true);
 assert.equal(fundingProgress(balances({mode:'disabled',elysium:11,xyz:13}),false).ready,true);
});
