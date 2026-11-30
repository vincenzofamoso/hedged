import {MATCHED_ASSETS} from './registry.mjs';
import {createPublicClient,createWalletClient,http,custom,defineChain,encodeFunctionData,decodeEventLog,formatUnits,isAddress} from 'viem';
import {ExchangeClient,HttpTransport} from '@nktkas/hyperliquid';
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';
import {RPC} from './registry.mjs';
import {readOnlyTransport} from './rpc-read.mjs';
import {CONTRACTS,erc20,permitAbi,swapCall,assertReview,orderOutcome} from './live-core.mjs';
export const chain=defineChain({id:99901,name:'Elysium',nativeCurrency:{name:'HYPE',symbol:'HYPE',decimals:18},rpcUrls:{default:{http:[RPC]}},blockExplorers:{default:{name:'Elysium',url:'https://elysium.kinetiq.xyz/explorer'}}});
export const rpc=createPublicClient({chain,transport:readOnlyTransport(http(RPC,{timeout:5000,retryCount:0}))});
export async function getLive(path,params={}){const r=await fetch(`${import.meta.env.BASE_URL}api/${path}?${new URLSearchParams(params)}`,{signal:AbortSignal.timeout(30000)});const v=await r.json();if(!r.ok)throw Error(v.error||'Live data unavailable');return v;}
const ledgerKey='equity-carry.live.v1';
export function ledger(){const v=JSON.parse(localStorage.getItem(ledgerKey)||'[]');if(!Array.isArray(v)||v.length>1000||v.some(x=>!x||typeof x.id!=='string'||!isAddress(x.address)||!MATCHED_ASSETS.some(a=>a.id===x.asset)||!['evm','perp','core-spot','funding','transfer'].includes(x.kind)||typeof x.state!=='string'||!Number.isFinite(x.at)))throw Error('Live history cannot be read; recover it before trading');return v;}
export function record(entry){const rows=ledger();const index=rows.findIndex(x=>x.id===entry.id);if(index<0)rows.push(entry);else rows[index]={...rows[index],...entry};localStorage.setItem(ledgerKey,JSON.stringify(rows));window.dispatchEvent(new Event('equic-ledger'));return rows.find(x=>x.id===entry.id);}
export const unresolved=entry=>['signing','pending','unknown'].includes(entry.state);
export async function assertWallet(provider,address){const accounts=await provider.request({method:'eth_accounts'});if(accounts[0]?.toLowerCase()!==address.toLowerCase())throw Error('Wallet changed. Connect and review again.');}
export async function switchChain(provider){try{await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x1863d'}]});}catch(e){if(e.code!==4902)throw e;await provider.request({method:'wallet_addEthereumChain',params:[{chainId:'0x1863d',chainName:'Elysium',nativeCurrency:chain.nativeCurrency,rpcUrls:[RPC],blockExplorerUrls:['https://elysium.kinetiq.xyz/explorer']}]});}}
export async function exclusive(address,fn){if(!navigator.locks)throw Error('This browser lacks safe multi-tab trading locks. Use a current Chrome, Safari or Firefox.');return navigator.locks.request(`equic-trade-${address.toLowerCase()}`,{ifAvailable:true},async lock=>{if(!lock)throw Error('Another tab is trading with this wallet');if(ledger().some(x=>x.address.toLowerCase()===address.toLowerCase()&&unresolved(x)))throw Error('Reconcile the pending operation before submitting another');return fn();});}
export function transactionFor(q,step){if(step==='approve')return {to:q.input,data:encodeFunctionData({abi:erc20,functionName:'approve',args:[CONTRACTS.permit2,BigInt(q.amountIn)]}),value:0n};if(step==='permit')return {to:CONTRACTS.permit2,data:encodeFunctionData({abi:permitAbi,functionName:'approve',args:[q.input,CONTRACTS.router,BigInt(q.amountIn),q.deadline]}),value:0n};if(step!=='swap')throw Error('Invalid step');return swapCall(q);}
export async function sendSpot(provider,q,step){assertReview(q,q.address);await assertWallet(provider,q.address);if(Number(await provider.request({method:'eth_chainId'}))!==99901)throw Error('Switch the wallet to Elysium, then review again');const call=transactionFor(q,step);await rpc.call({...call,account:q.address});const gas=await rpc.estimateGas({...call,account:q.address});assertReview(q,q.address);await assertWallet(provider,q.address);
 const entry={id:crypto.randomUUID(),kind:'evm',asset:q.asset,address:q.address,step,side:q.side,output:q.output,minimum:q.minOut,at:Date.now(),state:'signing',to:call.to,data:call.data,nonce:await rpc.getTransactionCount({address:q.address,blockTag:'pending'})};record(entry);
 try{const hash=await provider.request({method:'eth_sendTransaction',params:[{from:q.address,to:call.to,data:call.data,value:'0x0',gas:`0x${(gas*120n/100n).toString(16)}`,nonce:`0x${entry.nonce.toString(16)}`,chainId:'0x1863d'}]});record({...entry,hash,state:'pending'});return await reconcileEvm({...entry,hash,state:'pending'},true);}catch(e){const latest=ledger().find(x=>x.id===entry.id);if(!latest.hash)record({...entry,state:e.code===4001?'rejected':'unknown',message:e.code===4001?'Wallet request rejected':'Submission uncertain. Reconcile with the wallet transaction hash.'});throw e;}
}
export async function reconcileEvm(entry,wait=false,manualHash){const hash=manualHash||entry.hash;if(!/^0x[a-f0-9]{64}$/i.test(hash||''))throw Error('Paste this operation’s transaction hash from your wallet');const tx=await rpc.getTransaction({hash});if(tx.from.toLowerCase()!==entry.address.toLowerCase()||tx.nonce!==entry.nonce)throw Error('This transaction does not match the wallet and nonce of the reviewed operation');const replaced=tx.to?.toLowerCase()!==entry.to.toLowerCase()||tx.input!==entry.data||tx.value!==0n;
 const receipt=wait?await rpc.waitForTransactionReceipt({hash,confirmations:2,timeout:90000,pollingInterval:1000}):await rpc.getTransactionReceipt({hash});if(await rpc.getBlockNumber({cacheTime:0})<receipt.blockNumber+1n)throw Error('Waiting for a second confirmation');const canonical=await rpc.getBlock({blockNumber:receipt.blockNumber});if(canonical.hash!==receipt.blockHash)throw Error('Receipt is not canonical');if(replaced)return record({...entry,hash,state:'replaced',message:'Another confirmed transaction consumed this nonce. Inspect the receipt and refresh balances before reviewing again.'});let received=0n;
 for(const log of receipt.logs){if(entry.step!=='swap'||log.address.toLowerCase()!==entry.output.toLowerCase())continue;try{const e=decodeEventLog({abi:erc20,data:log.data,topics:log.topics});if(e.eventName==='Transfer'){if(e.args.to.toLowerCase()===entry.address.toLowerCase())received+=e.args.value;if(e.args.from.toLowerCase()===entry.address.toLowerCase())received-=e.args.value;}}catch{}}
 if(receipt.status==='success'&&entry.step==='swap'&&received<BigInt(entry.minimum))throw Error('Receipt output does not match the approved minimum. Manual investigation required');
 return record({...entry,hash,state:receipt.status==='success'?'confirmed':'reverted',received:entry.step==='swap'?formatUnits(received,entry.side==='buy'?18:6):undefined,gasCost:formatUnits(receipt.gasUsed*receipt.effectiveGasPrice,18)});
}
export async function sendPerp(provider,review,preflight=async()=>{}){
 assertReview(review,review.address);await assertWallet(provider,review.address);
 const initialChain=await provider.request({method:'eth_chainId'});
 const guard=async()=>{assertReview(review,review.address);await assertWallet(provider,review.address);if(await provider.request({method:'eth_chainId'})!==initialChain)throw Error('Network changed. Review again.');};
 const wallet=createWalletClient({account:review.address,transport:custom(provider,{retryCount:0})});
 let temporary=privateKeyToAccount(generatePrivateKey()),broadcast=false;
 const agentExpiresAt=Date.now()+300000;
 let entry={id:crypto.randomUUID(),kind:'perp',asset:review.asset,address:review.address,step:'authorize',at:Date.now(),expiresAt:agentExpiresAt,state:'signing',agentAddress:temporary.address,agentExpiresAt};record(entry);
 const raw=new HttpTransport({timeout:20000});
 const transport={isTestnet:false,async request(endpoint,payload,signal){await guard();broadcast=true;record({...entry,state:'pending'});return raw.request(endpoint,payload,signal);}};
 const checkedWallet={...wallet,async signTypedData(args){await guard();return wallet.signTypedData(args);}};
 try{
  // MetaMask requires typed-data chain ID to match its active chain. ApproveAgent
  // uses that chain, while the one-use API wallet signs the required 1337 domain.
  const master=new ExchangeClient({transport,wallet:checkedWallet});
  await master.approveAgent({agentAddress:temporary.address,agentName:`HEDGED valid_until ${agentExpiresAt}`});
  record({...entry,state:'confirmed',message:'Temporary API wallet authorized for this reviewed action; key is never persisted.'});
  const registered=await getLive('live/agents',{address:review.address});
  const grant=registered.find(x=>x.address?.toLowerCase()===temporary.address.toLowerCase());
  if(!grant||!Number.isFinite(Number(grant.validUntil))||Number(grant.validUntil)>agentExpiresAt+1000||Number(grant.validUntil)<Date.now())throw Error('Temporary API-wallet expiration could not be verified. No trade sent. Manage permissions in Hyperliquid.');
  await guard();await preflight();
  entry={id:crypto.randomUUID(),kind:review.kind==='core-spot'?'core-spot':'perp',asset:review.asset,address:review.address,step:review.step,at:Date.now(),expiresAt:review.expiresAt,state:'signing',cloid:review.order?.c,size:review.order?.s,agentAddress:temporary.address};broadcast=false;record(entry);
  const ex=new ExchangeClient({transport,wallet:temporary,defaultExpiresAfter:review.expiresAt});
  const response=review.step==='leverage'?await ex.updateLeverage({asset:review.assetId,isCross:false,leverage:1}):await ex.order({orders:[review.order],grouping:'na'});
  const outcome=review.step==='leverage'?{state:'confirmed'}:orderOutcome(response,review.order.s);return record({...entry,...outcome});
 }catch(e){
  const saved=ledger().find(x=>x.id===entry.id);if(saved?.state==='confirmed')throw e;
  const rejected=!broadcast||e.name==='ApiRequestError';return record({...entry,state:rejected?'rejected':'unknown',message:rejected?(e.shortMessage||e.message||'Signature cancelled').slice(0,180):'Response uncertain. Reconcile before another operation.'});
 }finally{temporary=null;}
}
export async function reconcilePerp(entry){if(entry.step==='authorize'){const grants=await getLive('live/agents',{address:entry.address});const found=grants.find(g=>g.address?.toLowerCase()===entry.agentAddress.toLowerCase());if(found)return record({...entry,state:'confirmed',message:'Authorization confirmed. The one-use key was discarded; review a new action.'});if(Date.now()>entry.agentExpiresAt+30000)return record({...entry,state:'expired',message:'Authorization expired; no reusable key was stored.'});throw Error('Authorization not yet found. Wait for confirmation or expiration.');}if(entry.step==='leverage'){const a=await getLive('live/account',{asset:entry.asset,address:entry.address});if(a.active?.leverage?.type==='isolated'&&Number(a.active.leverage.value)===1)return record({...entry,state:'confirmed'});if(Date.now()>entry.expiresAt+30000)return record({...entry,state:'expired',message:'Settings request expired. A fresh leverage review is required before opening.'});throw Error('Waiting for leverage confirmation');}
 const r=await getLive('live/order',{address:entry.address,cloid:entry.cloid});if(r.status==='unknownOid')throw Error('Order not indexed yet. Submission remains unresolved; do not resubmit. Check Hyperliquid order history.');const o=r.order;if(!o||o.order?.cloid!==entry.cloid)throw Error('Order identity mismatch');if(o.status==='open')throw Error('Order is still open; manage it in Hyperliquid before proceeding');const terminal=['filled','canceled','rejected','marginCanceled','vaultWithdrawalCanceled','openInterestCapCanceled','selfTradeCanceled','reduceOnlyCanceled','siblingFilledCanceled','delistedCanceled','scheduledCancel'];if(!terminal.includes(o.status))throw Error(`Venue status ${o.status}; manual review needed`);return record({...entry,state:o.status,message:'Reconciled with Hyperliquid. Refresh balances for actual remaining exposure.'});}
