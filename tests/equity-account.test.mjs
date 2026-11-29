import test from 'node:test';
import assert from 'node:assert/strict';
import {account} from '../src/live-data.mjs';
import {elysiumClient} from '../src/elysium-client.mjs';
const user='0x1111111111111111111111111111111111111111';
test('equity execution rejects shared-collateral account modes before RPC reads',async t=>{
 const originalFetch=globalThis.fetch,originalRead=elysiumClient.readContract,originalBalance=elysiumClient.getBalance;
 t.after(()=>{globalThis.fetch=originalFetch;elysiumClient.readContract=originalRead;elysiumClient.getBalance=originalBalance;});
 let mode='disabled',rpcReads=0;
 elysiumClient.readContract=async()=>{rpcReads++;return 0n;};elysiumClient.getBalance=async()=>{rpcReads++;return 0n;};
 globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.hyperliquid.xyz/info');const body=JSON.parse(options.body);switch(body.type){
  case 'userAbstraction':return Response.json(mode);
  case 'clearinghouseState':return Response.json({assetPositions:[],withdrawable:'20',marginSummary:{accountValue:'20'}});
  case 'openOrders':return Response.json([]);
  case 'meta':return Response.json({universe:[{name:'xyz:NVDA',szDecimals:3}],collateralToken:0});
  case 'perpDexs':return Response.json([null,{name:'xyz'}]);
  case 'activeAssetData':return Response.json({leverage:{type:'isolated',value:2},maxTradeSzs:['1','1']});
  default:throw Error('Unexpected account request');
 }};
 for(const value of ['unifiedAccount','portfolioMargin','dexAbstraction','default',null]){mode=value;await assert.rejects(account('NVDA',user),/Standard account mode/);assert.equal(rpcReads,0);}
 mode='disabled';const data=await account('NVDA',user);assert.equal(data.mode,'disabled');assert.equal(data.withdrawable,20);assert.equal(data.assetId,110000);assert.equal(rpcReads,3);
});
