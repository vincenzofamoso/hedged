import test from 'node:test';import assert from 'node:assert/strict';
import {coreAccount} from '../src/core-account.mjs';import {CRYPTO_ASSETS} from '../src/registry.mjs';import {CORE_USDC} from '../src/hypercore.mjs';
const a=CRYPTO_ASSETS.find(a=>a.id==='BTC');
test('native account uses exact token balances, native perp metadata and both spot/perp orders',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let mode='disabled';
 globalThis.fetch=async(url,opts)=>{const b=JSON.parse(opts.body);assert.equal(url,'https://api.hyperliquid.xyz/info');assert.equal(b.dex,undefined);let data;
 switch(b.type){case 'spotMeta':data={tokens:[{index:0,name:'USDC',tokenId:CORE_USDC},{index:a.tokenIndex,name:a.stock,tokenId:a.tokenId,szDecimals:a.spotDecimals,weiDecimals:a.weiDecimals}],universe:[{index:a.spotIndex,name:a.spotCoin,tokens:[a.tokenIndex,0]}]};break;
 case 'spotClearinghouseState':data={balances:[{coin:'UBTC',token:197,total:'1.23456789',hold:'0.1'},{coin:'USDC',token:0,total:'123.45',hold:'23.45'},{coin:'UBTC',token:666,total:'999999',hold:'0'}]};break;
 case 'clearinghouseState':data={assetPositions:[{position:{coin:'BTC',szi:'-1'}}],withdrawable:'25',marginSummary:{accountValue:'125'}};break;
 case 'openOrders':data=[{coin:'@142',oid:1},{coin:'BTC',oid:2},{coin:'ETH',oid:3}];break;
 case 'meta':data={universe:[{name:'BTC',szDecimals:5}],collateralToken:0};break;
 case 'activeAssetData':data={coin:'BTC',leverage:{type:'isolated',value:2},maxTradeSzs:['1','1']};break;
 case 'userAbstraction':data=mode;break;default:throw Error('Unexpected request');}
 return Response.json(data);
 };
 const user='0x'+'1'.repeat(40),acc=await coreAccount(a,user);assert.equal(acc.stock,'1.13456789');assert.equal(acc.usdc,'100');assert.equal(acc.withdrawable,25);assert.equal(acc.assetId,0);assert.equal(acc.position.szi,'-1');assert.equal(acc.orders.length,2);assert.equal(acc.gas,null);
 for(const value of ['unifiedAccount','portfolioMargin','default','dexAbstraction']){mode=value;await assert.rejects(()=>coreAccount(a,user),/Standard account mode/);}
});
