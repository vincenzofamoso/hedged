// Isolated Anvil fork only. Refuses any other RPC URL and verifies Anvil identity.
import assert from 'node:assert/strict';
import {createPublicClient,createWalletClient,http,encodeFunctionData,decodeEventLog} from 'viem';
import {CONTRACTS,erc20,permitAbi,quoterAbi,poolKey,swapCall} from '../src/live-core.mjs';
import {verifyContracts} from '../src/live-data.mjs';
import {ASSETS,USDC} from '../src/registry.mjs';
const rpc='http://127.0.0.1:18546',p=createPublicClient({transport:http(rpc)}),w=createWalletClient({transport:http(rpc)}),user='0x1111111111111111111111111111111111111111';
assert.match(await p.request({method:'web3_clientVersion'}),/anvil/i);
await p.request({method:'anvil_impersonateAccount',params:[user]});await p.request({method:'anvil_setBalance',params:[user,'0x56bc75e2d63100000']});
await p.request({method:'anvil_impersonateAccount',params:[CONTRACTS.manager]});await p.request({method:'anvil_setBalance',params:[CONTRACTS.manager,'0x56bc75e2d63100000']});
const send=async(account,to,data)=>{const hash=await w.sendTransaction({account,to,data,chain:null,gas:1000000n,gasPrice:1000000000n});const r=await p.waitForTransactionReceipt({hash});assert.equal(r.status,'success');return r;};
await send(CONTRACTS.manager,USDC,encodeFunctionData({abi:[{type:'function',name:'transfer',stateMutability:'nonpayable',inputs:[{type:'address'},{type:'uint256'}],outputs:[{type:'bool'}]}],functionName:'transfer',args:[user,100000000n]}));
const now=Number((await p.getBlock()).timestamp);
for(const id of ['NVDA','MU']){
 await verifyContracts(p,id);const a=ASSETS.find(x=>x.id===id),key=poolKey(id);let bought;
 for(const side of ['buy','sell']){
 const input=side==='buy'?USDC:a.address,amount=side==='buy'?15000000n:bought;
 const result=await p.simulateContract({address:CONTRACTS.quoter,abi:quoterAbi,functionName:'quoteExactInputSingle',args:[{poolKey:key,zeroForOne:input.toLowerCase()===key.currency0.toLowerCase(),exactAmount:amount,hookData:'0x'}],account:user});
 const q={asset:id,side,amountIn:String(amount),minOut:String(result.result[0]*99n/100n),deadline:now+3600};
 await send(user,input,encodeFunctionData({abi:erc20,functionName:'approve',args:[CONTRACTS.permit2,amount]}));
 await send(user,CONTRACTS.permit2,encodeFunctionData({abi:permitAbi,functionName:'approve',args:[input,CONTRACTS.router,amount,now+3600]}));
 const call=swapCall(q);await p.call({...call,account:user});const receipt=await send(user,call.to,call.data);
 const output=side==='buy'?a.address:USDC;let received=0n;for(const log of receipt.logs){if(log.address.toLowerCase()!==output.toLowerCase())continue;try{const event=decodeEventLog({abi:erc20,data:log.data,topics:log.topics});if(event.eventName==='Transfer'&&event.args.to.toLowerCase()===user.toLowerCase())received+=event.args.value;}catch{}}
 assert.ok(received>=BigInt(q.minOut));if(side==='buy')bought=received;
 // Same-size second execution cannot spend again: approvals were exact.
 await assert.rejects(p.call({...call,account:user}));
 console.log(`${id} ${side}: confirmed fork fill ${received}, exact allowance consumed`);
 }
}
console.log('Both live pool round trips passed on isolated fork; no mainnet broadcasts.');
