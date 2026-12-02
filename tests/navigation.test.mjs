import test from 'node:test';
import assert from 'node:assert/strict';
import {routeFromHash,routeHash,workspaceRoute} from '../src/navigation.mjs';
test('all workspace pages and pinned market selections survive a URL round trip',()=>{
 for(const page of ['markets','positions','live','scanner','history','token','method'])for(const asset of ['BTC','BONK','NVDA']){
  assert.deepEqual(routeFromHash(routeHash(page,asset)),workspaceRoute(page,asset));
 }
 assert.equal(routeFromHash('#positions').page,'positions');
});
test('unknown pages, markets and research-only live routes fall back safely',()=>{
 assert.equal(routeFromHash('#unknown?asset=EVIL').page,'markets');
 assert.equal(routeFromHash('#live?asset=SPY').asset,'NVDA');
 assert.equal(routeFromHash('#history?asset=SPY').asset,'SPY');
 assert.equal(routeFromHash('#live?asset=%3Cscript%3E').asset,'NVDA');
});
test('prepared funding links keep their wallet, budget and cap without becoming transactions',()=>{
 const r=routeFromHash('#funding=hyperliquid&asset=BTC&wallet=0x1111111111111111111111111111111111111111&budget=0.15&cap=10');
 assert.equal(r.page,'live');assert.equal(r.asset,'BTC');assert.equal(r.funding.budget,'0.15');assert.equal(r.funding.capUsd,10);
 assert.equal(r.funding.data,undefined);assert.ok(routeFromHash('#funding=wrong').funding.error);
});
