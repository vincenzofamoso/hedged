import test from 'node:test';
import assert from 'node:assert/strict';
import {signingRequest,assertFundingCap} from '../src/signing-request.mjs';
const address='0x3b65722916515Fd799f3b0061B0510674E559da8';
const hash=`#funding=hyperliquid&asset=BTC&wallet=${address}&budget=0.15&cap=10`;
test('prepared link sets review preferences without accepting transaction payloads',()=>{
 const r=signingRequest(hash+'&to=0x1111111111111111111111111111111111111111&data=0xdeadbeef');assert.equal(r.address,address);assert.equal(r.asset,'BTC');assert.equal(r.budget,'0.15');assert.equal(r.capUsd,10);assert.equal(r.destination,'hyperliquid');assert.equal(r.data,undefined);assert.equal(r.to,undefined);assert.equal(signingRequest(''),null);assert.equal(signingRequest('#other=x'),null);
});
for(const [name,changed]of [['wallet',hash.replace(address,'invalid')],['zero wallet',hash.replace(address,'0x'+'0'.repeat(40))],['market',hash.replace('BTC','XYZ')],['budget',hash.replace('0.15','1e10')],['destination',hash.replace('hyperliquid','attacker')],['cap',hash.replace('cap=10','cap=-1')],['infinite cap',hash.replace('cap=10','cap=Infinity')]])test(`invalid ${name} produces visible error, no prepared transaction`,()=>assert.ok(signingRequest(changed).error));
test('cap includes maximum gas and rejects price rises or invalid prices',()=>{
 const q={amount:'140000000000000000',inputUsd:9};assert.ok(assertFundingCap(q,500000000000000n,10)<10);assert.throws(()=>assertFundingCap({...q,inputUsd:10},500000000000000n,10),/above/);assert.throws(()=>assertFundingCap(q,20000000000000000n,10),/above/);assert.throws(()=>assertFundingCap({...q,inputUsd:NaN},0n,10));assert.throws(()=>assertFundingCap({...q,amount:'0'},0n,10));assert.throws(()=>assertFundingCap(q,-1n,10));assert.equal(assertFundingCap(q,0n,undefined),undefined);
});
