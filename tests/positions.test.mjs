import test from 'node:test';
import assert from 'node:assert/strict';
import {ASSETS,CRYPTO_ASSETS} from '../src/registry.mjs';
import {CORE_USDC} from '../src/hypercore.mjs';
import {positionSnapshot,fundingLedger,positionsAddress} from '../src/positions-api.mjs';
import {valuePosition,applyPositionContext,fundingSummary} from '../src/positions-model.mjs';
import {api} from '../src/data.mjs';
const address='0x1111111111111111111111111111111111111111',now=Date.now(),btc=CRYPTO_ASSETS[0];
const payment=(coin,time,usdc,hash='same')=>({time,hash,delta:{type:'funding',coin,usdc:String(usdc),szi:'-0.00017',fundingRate:'0.00001'}});
function fixture(){
 const data={native:{assetPositions:[]},xyz:{assetPositions:[]},spot:{balances:[{token:197,coin:'UBTC',total:'0.0001698811',hold:'0'}]},ledger:[payment('BTC',now-3600000,.001),payment('BTC',now-1800000,-.0004),payment('xyz:NVDA',now-900000,.3)],fail:new Set()};
 const spotMeta={tokens:[{index:0,name:'USDC',tokenId:CORE_USDC},...CRYPTO_ASSETS.map(a=>({index:a.tokenIndex,name:a.stock,tokenId:a.tokenId,szDecimals:a.spotDecimals,weiDecimals:a.weiDecimals}))],universe:CRYPTO_ASSETS.map(a=>({index:a.spotIndex,name:a.spotCoin,tokens:[a.tokenIndex,0]}))};
 const info=async b=>{
  if(data.fail.has(b.type+(b.dex??'')))throw Error('upstream unavailable');
  if(b.type==='clearinghouseState')return b.dex?data.xyz:data.native;
  if(b.type==='spotClearinghouseState')return data.spot;
  if(b.type==='userFunding')return data.ledger;
  if(b.type==='metaAndAssetCtxs'){const assets=b.dex?ASSETS.filter(a=>a.kind==='equity'):CRYPTO_ASSETS;return [{universe:assets.map(a=>({name:a.coin,szDecimals:5}))},assets.map(a=>({markPx:a.id==='BTC'?'60000':'100',oraclePx:a.id==='BTC'?'61000':'101',funding:'0.00001'}))];}
  if(b.type==='spotMetaAndAssetCtxs')return [spotMeta,[{coin:'@fake',midPx:'0.000001'},...CRYPTO_ASSETS.map(a=>({coin:a.spotCoin,midPx:a.id==='BTC'?'60723':'1'})).reverse()]];
  throw Error('Unexpected request '+b.type);
 };
 const equity=async a=>({quantity:a.id==='NVDA'?.1:0,held:0,price:100,ratio:1});
 return {data,info,equity,now};
}
const position=(coin='BTC',szi='-0.00017')=>({position:{coin,szi,entryPx:coin==='BTC'?'59000':'99',marginUsed:'11',liquidationPx:'120000',leverage:{type:'isolated',value:1}}});
test('wallet snapshot shows actual spot-only holdings with correctly identified prices and no funding projection',async()=>{
 const f=fixture(),s=await positionSnapshot(address,f),row=s.rows.find(r=>r.coin==='BTC');
 assert.equal(row.spotQuantity,.0001698811);assert.equal(row.spotPrice,60723);assert.equal(row.status,'Spot only');assert.equal(row.size,0);assert.equal(row.projectedHourly,0);assert.equal(row.pricePnl,0);assert(Math.abs(row.spotValue-10.3156900353)<1e-8);
 assert.equal(s.positionsComplete,true);assert.equal(s.warnings.length,0);assert.equal(s.payments.available,true);assert(Math.abs(s.payments.net-.3006)<1e-12);
});
test('native and XYZ short positions match spot by identity and project funding using oracle prices',async()=>{
 const f=fixture();f.data.native.assetPositions=[position()];f.data.xyz.assetPositions=[position('xyz:NVDA','-0.1')];
 const s=await positionSnapshot(address,f),b=s.rows.find(r=>r.coin==='BTC'),n=s.rows.find(r=>r.coin==='xyz:NVDA');
 assert.equal(b.status,'Hedged');assert.equal(b.projectedHourly,.00017*61000*.00001);assert.equal(b.pricePnl,-.17);assert.equal(n.status,'Hedged');assert.equal(n.spotQuantity,.1);assert.equal(n.fundingReceived,.3);assert(Math.abs(b.fundingReceived-.0006)<1e-12);
 assert.equal(s.payments.records.length,3);assert.equal(s.payments.paid,.0004);assert.equal(s.payments.received,.301);
});
test('longs pay positive funding; BONK conversions, excess short and missing prices remain explicit',()=>{
 const base={size:-1,spotQuantity:1000,ratio:.001,spotPrice:.1,spotHeld:0,entryPrice:100,mark:110,oracle:120,fundingRate:.001,szDecimals:0};
 const hedged=valuePosition(base);assert.equal(hedged.status,'Hedged');assert.equal(hedged.residual,0);assert.equal(hedged.projectedHourly,.12);
 const long=valuePosition({...base,size:1});assert.equal(long.status,'Long perpetual');assert.equal(long.projectedHourly,-.12);assert.equal(long.pricePnl,10);
 assert.equal(valuePosition({...base,size:-3}).status,'Overhedged');assert.equal(valuePosition({...base,oracle:null}).projectedHourly,null);
 assert.equal(valuePosition({...base,spotQuantity:100}).status,'Overhedged');assert.equal(valuePosition({...base,spotQuantity:0,ratio:null}).status,'Short only');
 assert.equal(valuePosition({...base,spotQuantity:null}).status,'Spot unavailable');
 const updated=applyPositionContext([hedged],'BTC',{markPx:'200',oraclePx:'220',funding:'-0.001'});
 // Unrelated markets never receive an update by symbol coincidence.
 assert.equal(updated[0].mark,110);
 const btc={...hedged,coin:'BTC',spotCoin:'@142'};
 assert.equal(applyPositionContext([btc],'BTC',{markPx:'200',oraclePx:'220',funding:'-0.001'})[0].projectedHourly,-.22);
 assert.equal(applyPositionContext([btc],'@142',{midPx:'2'})[0].spotValue,2000);
});
test('unavailable ledger and balance sources produce unknown values and incomplete status, not fabricated zeros',async()=>{
 const f=fixture();f.data.fail.add('userFunding');f.data.fail.add('clearinghouseStatexyz');
 const s=await positionSnapshot(address,f);assert.equal(s.positionsComplete,false);assert.equal(s.payments.available,false);assert.equal(s.payments.net,null);assert.equal(s.rows[0].fundingReceived,null);assert(s.warnings.some(w=>w.startsWith('XYZ positions')));assert(s.warnings.some(w=>w.startsWith('Funding payments')));
});
test('empty wallets have no fake positions and unknown perpetual markets are preserved as unmatched',async()=>{
 const f=fixture();f.data.spot.balances=[];f.data.ledger=[];f.equity=async()=>({quantity:0,held:0,price:null,ratio:null});
 assert.deepEqual((await positionSnapshot(address,f)).rows,[]);
 f.data.native.assetPositions=[position('UNKNOWN','2')];const s=await positionSnapshot(address,f);assert.equal(s.rows.length,1);assert.equal(s.rows[0].coin,'UNKNOWN');assert.equal(s.rows[0].spotQuantity,null);assert.equal(s.rows[0].projectedHourly,null);
});
test('funding pagination keeps same-timestamp markets, deduplicates overlap and reports capped or malformed histories',async()=>{
 const first=Array.from({length:500},(_,i)=>payment('BTC',now-1000+i,.01,String(i))),boundary=first.at(-1),extra=payment('ETH',boundary.time,.2,'extra');let calls=0;
 const result=await fundingLedger(async b=>{calls++;assert.equal(b.user,address);if(calls===1)return first;assert.equal(b.startTime,boundary.time);return [boundary,extra];},address,now-2000,now);
 assert.equal(result.records.length,501);assert.equal(result.complete,true);assert.equal(calls,2);assert(Math.abs(fundingSummary(result.records).net-5.2)<1e-10);
 const capped=await fundingLedger(async()=>first,address,now-2000,now,1);assert.equal(capped.complete,false);
 await assert.rejects(fundingLedger(async()=>[{time:now,delta:{type:'funding',coin:'BTC',usdc:'bad'}}],address,now-1,now),/Malformed/);
});
test('positions endpoint rejects invalid wallet addresses and writes before any upstream access',async()=>{
 for(const input of [null,'bad','0x'+'0'.repeat(40)]){assert.throws(()=>positionsAddress(input));const u=new URL('https://test/api/live/positions');if(input)u.searchParams.set('address',input);const r=await api(new Request(u));assert.equal(r.status,400);assert.match((await r.json()).error,/wallet address/);}
 assert.equal((await api(new Request('https://test/api/live/positions?address='+address,{method:'POST'}))).status,405);
});
