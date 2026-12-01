import {assertFundingCap} from './signing-request.mjs';
import {assertSetupAccount} from './funding-progress.mjs';
import {createWalletClient,custom,formatUnits,parseUnits,keccak256} from 'viem';
import {ExchangeClient,HttpTransport} from '@nktkas/hyperliquid';
import {rpc,getLive,assertWallet,record,ledger} from './live-wallet.mjs';
import {validateFundingQuote,fundingSettlement} from './funding-core.mjs';
// Pinned Elysium runtime code, verified at block 13874654. Route metadata from
// Relay /chains and ABI from relayprotocol/relay-periphery (MIT).
const FUNDING_CODE={
 '0x0729e2a4716d9f7dd17858d5d504426d228697f7':'0x2c4c1b3111251359e5b023c8dee4e02cbbbb7136f1497f8b1088fe04f07df516',
 '0x0000000000001ff3684f28c67538d4d072c22734':'0x99f5e8edaceacfdd183eb5f1da8a7757b322495b80cf7928db289a1b1a09f799',
 '0x4cd00e387622c35bddb9b4c962c136462338bc31':'0x55cb0d107426ad25378b07e24b7af7a03a6e10faca8e9eef07369d94a53019e3'
};
const guard=async(provider,q)=>{await assertWallet(provider,q.address);if(Number(await provider.request({method:'eth_chainId'}))!==99901)throw Error('Switch to Elysium and review again');if(Date.now()>q.expiresAt)throw Error('Funding review expired. Request a fresh quote');};
export async function sendFunding(provider,q,asset){
 await guard(provider,q);
 const checked=validateFundingQuote(q.raw,{address:q.address,amount:q.amount,destination:q.destination},q.at);
 if(JSON.stringify(checked.tx)!==JSON.stringify(q.tx))throw Error('Funding review changed');
 if(q.signingRequestId&&ledger().some(e=>e.signingRequestId===q.signingRequestId&&e.state!=='rejected'))throw Error('This prepared request already has a transaction. Reconcile it before continuing');
 if(ledger().some(e=>e.requestId===q.requestId))throw Error('This funding quote was already submitted. Check its status');
 if(await rpc.getChainId()!==99901)throw Error('Wrong Elysium RPC chain');
 for(const [contract,hash] of Object.entries(FUNDING_CODE))if(keccak256(await rpc.getCode({address:contract})||'0x')!==hash)throw Error('Funding contract changed; execution paused for review');
 const before=await getLive('live/funding-balances',{address:q.address});
 const call={account:q.address,to:q.tx.to,data:q.tx.data,value:BigInt(q.amount)};
 await rpc.call(call);const gas=await rpc.estimateGas(call),price=await rpc.getGasPrice();
 const gasLimit=gas*130n/100n,maxFee=price*2n;
 const reserve=5000000000000000n;
 assertFundingCap(q,gasLimit*maxFee,q.capUsd);
 if(!/^\d+$/.test(q.gasBudget||'')||gasLimit*maxFee>BigInt(q.gasBudget))throw Error('Gas exceeds the reviewed funding budget. Request a new plan; no transaction sent.');
 if(parseUnits(before.gas,18)<call.value+gasLimit*maxFee+reserve)throw Error('Insufficient HYPE: keep 0.005 HYPE plus the transaction gas limit');
 await guard(provider,q);
 const entry={id:crypto.randomUUID(),kind:'funding',asset,address:q.address,step:'fund '+q.destination,signingRequestId:q.signingRequestId,capUsd:q.capUsd,destination:q.destination,requestId:q.requestId,minimum:q.minimum,before:before[q.destination==='elysium'?'elysium':'perps'],amount:q.amount,to:q.tx.to,data:q.tx.data,nonce:await rpc.getTransactionCount({address:q.address,blockTag:'pending'}),at:Date.now(),state:'signing'};
 record(entry);let requested=false;
 try{
  await guard(provider,q);requested=true;
  const hash=await provider.request({method:'eth_sendTransaction',params:[{from:q.address,to:q.tx.to,data:q.tx.data,value:'0x'+BigInt(q.amount).toString(16),gas:'0x'+gasLimit.toString(16),maxFeePerGas:'0x'+maxFee.toString(16),maxPriorityFeePerGas:'0x0',nonce:'0x'+entry.nonce.toString(16),chainId:'0x1863d'}]});
  record({...entry,hash,state:'pending'});return await reconcileFunding({...entry,hash},true);
 }catch(e){if(!ledger().find(x=>x.id===entry.id)?.hash)record({...entry,state:e.code===4001||!requested?'rejected':'unknown',message:e.code===4001||!requested?'Funding signature rejected or review expired':'Funding submission uncertain. Recover using the wallet transaction hash.'});throw e;}
}
export async function reconcileFunding(entry,wait=false,manualHash){
 const hash=manualHash||entry.hash;if(!/^0x[0-9a-f]{64}$/i.test(hash||''))throw Error('Enter the original or replacement funding transaction hash');
 const tx=await rpc.getTransaction({hash});if(tx.from.toLowerCase()!==entry.address.toLowerCase()||tx.nonce!==entry.nonce)throw Error('Funding wallet or nonce mismatch');
 const receipt=wait?await rpc.waitForTransactionReceipt({hash,confirmations:2,timeout:60000,pollingInterval:1500}):await rpc.getTransactionReceipt({hash});
 if(await rpc.getBlockNumber({cacheTime:0})<receipt.blockNumber+1n||(await rpc.getBlock({blockNumber:receipt.blockNumber})).hash!==receipt.blockHash)throw Error('Waiting for canonical funding confirmations');
 if(tx.to?.toLowerCase()!==entry.to.toLowerCase()||tx.input!==entry.data||tx.value!==BigInt(entry.amount))return record({...entry,hash,state:'replaced',message:'Funding transaction replaced. Refresh balances before a new review.'});
 if(receipt.status!=='success')return record({...entry,hash,state:'reverted'});
 record({...entry,hash,state:'pending',gasCost:formatUnits(receipt.gasUsed*receipt.effectiveGasPrice,18)});
 const status=await getLive('live/funding-status',{requestId:entry.requestId}),state=fundingSettlement(status,{...entry,hash});
 if(state==='refunded')return record({...entry,hash,state:'refunded',message:'Relay reports a refund. Check Elysium USDC; refunds may be USDC rather than HYPE.'});
 if(state!=='settled')throw Error(status.manualRefund?'Bridge needs manual refund assistance. Do not resend; retain the request ID.':'Deposit confirmed; waiting for Relay settlement. Check status again; do not resend.');
 const balances=await getLive('live/funding-balances',{address:entry.address}),balance=Number(balances[entry.destination==='elysium'?'elysium':'perps']);
 if(balance+0.000001<Number(entry.before)+Number(entry.minimum))throw Error('Relay reports settlement; destination balance increase is not verified. Do not resend.');
 return record({...entry,hash,state:'confirmed',received:String(balance-Number(entry.before)),message:'Funding settled and destination balance verified.'});
}
export function transferParams(address,source,destination,amount){
 if(!['perps','spot','xyz'].includes(source)||!['perps','spot','xyz'].includes(destination)||source===destination||!/^\d+(\.\d{1,6})?$/.test(amount)||!(Number(amount)>0))throw Error('Invalid USDC allocation');
 return {destination:address,sourceDex:source==='perps'?'':source,destinationDex:destination==='perps'?'':destination,token:'USDC:0x6d1e7cde53ba9467b783cb7c530ce054',amount,fromSubAccount:''};
}
function operationError(error){let cause=error;for(let i=0;cause&&i<8;i++,cause=cause.cause)if(cause.code===4001||cause.name==='UserRejectedRequestError')return 'User rejected signature';return error.shortMessage||error.message||'Wallet request rejected';}
export async function transferFunding(provider,r,asset){
 await guard(provider,r);const setup=r.source==='setup',params=setup?null:transferParams(r.address,r.source,r.destination,r.amount),b=await getLive('live/funding-balances',{address:r.address});
 if(setup)assertSetupAccount(b,r.fromMode);else if(b.mode!=='disabled')throw Error('Use Hyperliquid Standard account mode before allocating USDC');
 if(b.hasExposure)throw Error('Close positions and cancel orders before reallocating collateral');
 if(!setup&&Number(b[r.source])+0.0000001<Number(r.amount))throw Error('Insufficient available USDC for this transfer');
 await guard(provider,r);
 let broadcast=false;const entry={id:crypto.randomUUID(),kind:'transfer',asset,address:r.address,step:`${r.source} to ${r.destination}`,source:r.source,destination:r.destination,amount:r.amount,at:Date.now(),state:'signing'};record(entry);
 const raw=new HttpTransport({timeout:20000});
 const wallet=createWalletClient({account:r.address,transport:custom(provider,{retryCount:0})});
 const transport={isTestnet:false,async request(endpoint,payload,signal){await guard(provider,r);const fresh=await getLive('live/funding-balances',{address:r.address});if(setup)assertSetupAccount(fresh,r.fromMode);if(fresh.hasExposure||(!setup&&(fresh.mode!=='disabled'||Number(fresh[r.source])<Number(r.amount))))throw Error('Account changed while signing. Review again.');broadcast=true;record({...entry,state:'pending',nonce:payload.nonce});return raw.request(endpoint,payload,signal);}};
 const checked={...wallet,async signTypedData(args){await guard(provider,r);return wallet.signTypedData(args);}};
 try{const ex=new ExchangeClient({transport,wallet:checked});
  if(setup){await ex.userSetAbstraction({user:r.address,abstraction:'disabled'});const verified=await getLive('live/funding-balances',{address:r.address});if(verified.mode!=='disabled')throw Error('Standard mode confirmation is pending. Refresh and reconcile before trying again.');}else await ex.sendAsset(params);
  return record({...entry,state:'confirmed',message:setup?'Standard mode verified. No trade was placed. Next, review your USDC allocation.':'Hyperliquid confirmed the USDC transfer. Refresh balances before trading.'});
 }catch(e){return record({...entry,state:!broadcast||e.name==='ApiRequestError'?'rejected':'unknown',message:!broadcast||e.name==='ApiRequestError'?`${setup?'Account setup':'USDC allocation'} rejected: ${operationError(e)}. No confirmed change.`:'Response uncertain. Do not repeat; verify the operation in Hyperliquid account history.'});}
}

export async function reconcileTransfer(entry,hash){
 if(entry.source==='setup'){const b=await getLive('live/funding-balances',{address:entry.address});if(b.mode==='disabled')return record({...entry,state:'confirmed',message:'Standard account mode verified.'});throw Error('Standard account mode not yet confirmed. Check account settings on Hyperliquid.');}
 if(!/^0x[0-9a-f]{64}$/i.test(hash||''))throw Error('Enter the Hyperliquid transfer hash from your account history');
 const updates=await getLive('live/funding-transfers',{address:entry.address,start:entry.at-1000});
 const found=updates.find(r=>r.hash?.toLowerCase()===hash.toLowerCase());
 if(!found||found.time<entry.at-1000||found.time>entry.at+600000)throw Error('Transfer not found in the expected time window');
 const d=found.delta,p=transferParams(entry.address,entry.source,entry.destination,entry.amount);
 if(d.type!=='send'||d.nonce!==entry.nonce||d.user?.toLowerCase()!==entry.address.toLowerCase()||d.destination?.toLowerCase()!==entry.address.toLowerCase()||d.sourceDex!==p.sourceDex||d.destinationDex!==p.destinationDex||!['USDC',p.token].includes(d.token)||Number(d.amount)!==Number(entry.amount))throw Error('Transfer does not match this reviewed allocation');
 return record({...entry,state:'confirmed',venueHash:hash,message:'Recovered the exact transfer from Hyperliquid history.'});
}
