import test from 'node:test';
import assert from 'node:assert/strict';
import {readOnlyTransport,retryableReadError,isContractRevert} from '../src/rpc-read.mjs';
const rate=()=>Object.assign(Error('RPC Request failed'),{details:'Rate Limit Exceeded. Please get an api key',code:-32000});
test('HTTP-200 JSON-RPC rate limits retry with backoff and coalesce simultaneous identical reads',async()=>{
 let calls=0;const delays=[];const transport=readOnlyTransport(()=>({request:async()=>{if(++calls<3)throw rate();return '0x42';}}),{wait:async ms=>delays.push(ms)})({});
 assert.deepEqual(await Promise.all(Array.from({length:6},()=>transport.request({method:'eth_blockNumber'}))),Array(6).fill('0x42'));assert.equal(calls,3);assert.deepEqual(delays,[700,1400]);
 await transport.request({method:'eth_blockNumber'});assert.equal(calls,4,'completed reads are never cached');
});
test('RPC retry budget is bounded; writes and contract reverts are never retried',async()=>{
 let calls=0;const transport=readOnlyTransport(()=>({request:async()=>{calls++;throw rate();}}),{wait:async()=>{}})({});
 await assert.rejects(transport.request({method:'eth_getBalance',params:['0x1','latest']}));assert.equal(calls,4);
 await assert.rejects(transport.request({method:'eth_sendTransaction'}),/read-only/);assert.equal(calls,4);
 const revert=Object.assign(Error('execution reverted'),{name:'ExecutionRevertedError'});const rt=readOnlyTransport(()=>({request:async()=>{calls++;throw revert;}}),{wait:async()=>{}})({});
 await assert.rejects(rt.request({method:'eth_call'}));assert.equal(calls,5);assert.equal(isContractRevert({cause:revert}),true);assert.equal(retryableReadError({cause:revert}),false);assert.equal(isContractRevert({cause:rate()}),false);
});
test('concurrent read requests are bounded and release slots after errors',async()=>{
 let active=0,peak=0;const transport=readOnlyTransport(()=>({request:async({params})=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,5));active--;if(params[0]===3)throw Error('not retryable');return params[0];}}),{concurrency:2})({});
 const results=await Promise.allSettled(Array.from({length:8},(_,i)=>transport.request({method:'eth_call',params:[i]})));assert.equal(peak,2);assert.equal(results.filter(x=>x.status==='fulfilled').length,7);assert.equal(active,0);
});
test('provider Retry-After delays are honored and long cooldowns fail without retrying early',async()=>{
 let calls=0;const waits=[];const rateWithDelay=()=>Object.assign(rate(),{headers:new Headers({'Retry-After':'2'})});
 const transport=readOnlyTransport(()=>({request:async()=>{if(++calls===1)throw rateWithDelay();return '0x1';}}),{wait:async ms=>waits.push(ms)})({});
 assert.equal(await transport.request({method:'eth_blockNumber'}),'0x1');assert.deepEqual(waits,[2000]);
 let attempts=0;const long=readOnlyTransport(()=>({request:async()=>{attempts++;throw Object.assign(rate(),{headers:new Headers({'Retry-After':'60'})});}}),{wait:async()=>assert.fail('must not retry before long cooldown')})({});
 await assert.rejects(long.request({method:'eth_blockNumber'}));assert.equal(attempts,1);
});
