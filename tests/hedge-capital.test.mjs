import test from 'node:test';
import assert from 'node:assert/strict';
import {hedgeCapital,hedgeExit} from '../src/hedge-capital.mjs';
import {fundingEstimate,HOUR} from '../src/history-model.mjs';
test('capital is conserved across separate spot cash, 1x margin, costs and reserve',()=>{
 for(const capital of [35,100,1000,100000])for(const hedgeRatio of [.98,1,1.02])for(const slippageBps of [10,50,100]){
  const b=hedgeCapital({capital,hedgeRatio,slippageBps});
  assert(b.margin>=b.shortNotional);assert(b.notional<=capital*.45);assert(b.shortNotional<=capital*.45);
  assert(b.spotCash+b.margin+b.costs+b.reserve<=capital+1e-8);assert.equal(b.reserve,capital*.1);
  assert(Math.abs(b.spotCash+b.margin+b.costs+b.reserve+b.unallocated-capital)<1e-8);
 }
});
test('thin exit depth caps exposure on either leg and unused cash stays unallocated',()=>{
 const b=hedgeCapital({capital:10000,hedgeRatio:1.02,spotCapacity:300,perpCapacity:102});assert.equal(b.notional,100);assert.equal(b.shortNotional,102);assert(b.unallocated>8700);
 assert.equal(hedgeCapital({capital:1000,spotCapacity:0}).notional,0);
});
test('cost increases reduce the affordable size, and malformed inputs fail closed',()=>{
 assert(hedgeCapital({capital:1000,slippageBps:100}).notional<hedgeCapital({capital:1000,slippageBps:10}).notional);
 for(const input of [{capital:NaN},{capital:1000,spotFee:null},{capital:1000,perpFee:-1},{capital:1000,hedgeRatio:Infinity},{capital:1000,spotCapacity:NaN}])assert.throws(()=>hedgeCapital(input));
});
test('exit triggers at a 25% rally before a 1x short reaches maintenance',()=>{
 assert.equal(hedgeExit({entryPrice:100,liquidationPrice:195,mark:124.99}).close,false);
 const r=hedgeExit({entryPrice:100,liquidationPrice:195,mark:125});assert.equal(r.close,true);assert.equal(r.trigger,125);
 // At 125 the original $100 collateral has $75 equity; 2.5% maintenance is $3.125.
 assert(100-(125-100)>125*.025);
});
test('funding losses or margin changes bring the venue liquidation trigger forward',()=>{
 const r=hedgeExit({entryPrice:100,liquidationPrice:140,mark:112});assert.equal(r.trigger,112);assert(r.close);
 for(const liquidationPrice of [null,undefined,0,NaN])assert.throws(()=>hedgeExit({entryPrice:100,liquidationPrice,mark:110}));
});
test('historical returns cannot reuse short collateral as spot cash',()=>{
 const b=fundingEstimate([{time:2*HOUR,fundingRate:.001}],{start:HOUR,end:2*HOUR,capital:1000,allocation:45,spotFeeBps:30,perpFeeBps:5,slippageBps:50,fixedCosts:1});
 assert(b.notional<450);assert(Math.abs(2*b.notional+b.costs+100-1000)<1e-8);
 assert(Math.abs(b.gross-b.notional*.001)<1e-8);assert(Math.abs(b.returnPct-b.net/1000*100)<1e-8);
});
