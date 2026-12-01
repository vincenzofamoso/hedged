import test from 'node:test';import assert from 'node:assert/strict';
import {positionStream} from '../src/positions-stream.mjs';
const address='0x1111111111111111111111111111111111111111';
test('position stream subscribes to the master wallet, filters updates and tears down without signing',()=>{
 const sockets=[],contexts=[],statuses=[];let invalidated=0;
 class Socket{constructor(url){assert.equal(url,'wss://api.hyperliquid.xyz/ws');this.sent=[];this.readyState=1;sockets.push(this);}send(s){this.sent.push(JSON.parse(s));}close(){this.closed=true;}message(channel,data){this.onmessage?.({data:JSON.stringify({channel,data})});}}
 const stop=positionStream({address,coins:['BTC','@142'],Socket,onContext:(...args)=>contexts.push(args),onStatus:s=>statuses.push(s),onInvalidate:()=>invalidated++});
 const s=sockets[0];s.onopen();assert.equal(s.sent.length,7);assert(s.sent.some(r=>r.subscription.type==='userFundings'&&r.subscription.user===address));assert(s.sent.every(r=>r.method==='subscribe'));
 s.message('activeAssetCtx',{coin:'BTC',ctx:{markPx:'61000',oraclePx:'61001',funding:'0.001'}});assert.equal(contexts.length,1);assert.equal(statuses.at(-1),'live');
 s.message('activeAssetCtx',{coin:'ETH',ctx:{markPx:'1'}});assert.equal(contexts.length,1);
 s.message('activeSpotAssetCtx',{coin:'@142',ctx:{markPx:'60723',midPx:'60721'}});assert.equal(contexts.length,2);
 s.message('userFundings',{user:address,isSnapshot:true,fundings:[]});assert.equal(invalidated,0);
 s.message('userFundings',{user:'0x2222222222222222222222222222222222222222',isSnapshot:false});assert.equal(invalidated,0);
 s.message('userFundings',{user:address,isSnapshot:false});assert.equal(invalidated,1);
 s.message('clearinghouseState',{user:address,dex:'xyz'});assert.equal(invalidated,2);
 stop();assert(s.closed);assert.equal(s.onmessage,null);assert.equal(s.onclose,null);
});
test('unavailable websocket support retains polling fallback',()=>{const statuses=[];const stop=positionStream({address,coins:[],Socket:null,onStatus:s=>statuses.push(s),onContext(){},onInvalidate(){}});assert.deepEqual(statuses,['polling']);stop();});
