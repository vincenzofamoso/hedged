import test from 'node:test';import assert from 'node:assert/strict';
import {HyperliquidVenue} from '../server/premium/venue.mjs';
test('venue confirms isolated 1x after applying settings and refuses an unconfirmed setting',async()=>{
 const venue=new HyperliquidVenue({}),calls=[];venue.grant=async()=>{};venue.client=()=>({updateLeverage:async request=>calls.push(request)});venue.account=async()=>({active:{leverage:{type:'isolated',value:1}}});
 await venue.leverage({address:'wallet'},'BTC',{assetId:0,active:{leverage:{type:'isolated',value:2}}});assert.deepEqual(calls,[{asset:0,isCross:false,leverage:1}]);
 venue.account=async()=>({active:{leverage:{type:'isolated',value:2}}});await assert.rejects(()=>venue.leverage({address:'wallet'},'BTC',{assetId:0}),/1x leverage not confirmed/);
});
test('order builder prevents opening a 2x hedge but permits a reduce-only exit',()=>{
 const venue=new HyperliquidVenue({}),book={time:Date.now(),levels:[[{px:'99.99',sz:'100'}],[{px:'100.01',sz:'100'}]]},account={assetId:0,szDecimals:5,active:{leverage:{type:'isolated',value:2}}};
 assert.throws(()=>venue.makeOrder('BTC','short-open',1,{perpBook:book},account,{slippageBps:50}),/1x leverage/);
 const close=venue.makeOrder('BTC','short-close',1,{perpBook:book},account,{slippageBps:50});assert.equal(close.r,true);assert.equal(close.b,true);
});
