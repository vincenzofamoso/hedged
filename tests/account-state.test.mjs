import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../src/data.mjs';
import {account} from '../src/live-data.mjs';
import {coreAccount} from '../src/core-account.mjs';
import {CRYPTO_ASSETS} from '../src/registry.mjs';
const address='0x1111111111111111111111111111111111111111';
test('setup-required account snapshots are readable without treating them as trading balances',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let mode='default',upstreamFailure=false,calls=[];
 globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.hyperliquid.xyz/info');const body=JSON.parse(options.body);calls.push(body.type);assert.equal(body.type,'userAbstraction','unsupported modes must stop before requesting balances or trading metadata');if(upstreamFailure)throw Error('Upstream unavailable');return Response.json(mode);};
 for(const asset of['BTC','NVDA'])for(const value of['default','unifiedAccount','portfolioMargin','dexAbstraction']){
  mode=value;const response=await api(new Request(`https://test/api/live/account?asset=${asset}&address=${address}`));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');const result=await response.json();assert.equal(result.state,'setup-required');assert.equal(result.tradingReady,false);assert.equal(result.mode,value);assert.equal(result.address,address);assert.equal(result.asset,asset);assert.match(result.message,/Standard account mode/);for(const field of['stock','usdc','withdrawable','active'])assert.equal(result[field],undefined,'no fabricated trading balances');
 }
 mode='default';await assert.rejects(account('NVDA',address),e=>e.code==='ACCOUNT_MODE_REQUIRED');await assert.rejects(coreAccount(CRYPTO_ASSETS.find(a=>a.id==='BTC'),address),e=>e.code==='ACCOUNT_MODE_REQUIRED');
 mode=null;assert.equal((await api(new Request(`https://test/api/live/account?asset=NVDA&address=${address}`))).status,400,'unknown mode remains a real error');
 upstreamFailure=true;assert.equal((await api(new Request(`https://test/api/live/account?asset=NVDA&address=${address}`))).status,400,'upstream failures are not disguised as setup success');
 assert.equal((await api(new Request('https://test/api/live/account?asset=BTC&address=invalid'))).status,400);assert.equal((await api(new Request(`https://test/api/live/account?asset=unknown&address=${address}`))).status,400);
 assert.ok(calls.length>0);
});
