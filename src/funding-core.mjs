import {isAddress,parseUnits,formatUnits,decodeFunctionData,parseAbi} from 'viem';
import {USDC} from './registry.mjs';
export const NATIVE='0x0000000000000000000000000000000000000000';
export const CORE_USDC='0x00000000000000000000000000000000';
export const RELAY_ROUTER='0x0729e2a4716d9f7dd17858d5d504426d228697f7';
const DEPOSITORY='0x4cd00e387622c35bddb9b4c962c136462338bc31',SWAPPER='0x0000000000001ff3684f28c67538d4d072c22734';
const abi=parseAbi(['function multicall((address target,bool allowFailure,uint256 value,bytes callData)[] calls,address refundTo,address nftRecipient,bytes metadata)','function cleanupErc20s(address[] tokens,address[] recipients,uint256[] amounts,bytes metadata)','function cleanupErc20sViaCall(address[] tokens,address[] tos,bytes[] datas,uint256[] amounts)','function cleanupNative(uint256 amount,address recipient,bytes metadata)']);
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const check=(v,m)=>{if(!v)throw Error(m);};
export function fundingAmount(value){check(/^\d{1,8}(\.\d{1,18})?$/.test(String(value)),'Enter a HYPE amount with up to 18 decimals');const n=parseUnits(String(value),18);check(n>0n&&n<=100000n*10n**18n,'HYPE amount is out of range');return n;}
export function validateFundingQuote(q,{address,amount,destination},now=Date.now()){
 check(isAddress(address)&&['elysium','hyperliquid'].includes(destination),'Invalid funding destination');
 const chain=destination==='elysium'?99901:1337,token=chain===99901?USDC:CORE_USDC,d=q.details;
 check(d&&eq(d.sender,address)&&eq(d.recipient,address),'Funding quote recipient mismatch');
 check(d.currencyIn?.currency?.chainId===99901&&eq(d.currencyIn.currency.address,NATIVE)&&d.currencyIn.currency.decimals===18&&BigInt(d.currencyIn.amount)===BigInt(amount),'Funding input mismatch');
 const out=d.currencyOut;
 check(out?.currency?.chainId===chain&&eq(out.currency.address,token)&&out.currency.decimals===(chain===99901?6:8),'Funding output mismatch');
 check(/^\d+$/.test(out.minimumAmount)&&BigInt(out.minimumAmount)>0n&&BigInt(out.minimumAmount)<=BigInt(out.amount),'Invalid minimum output');
 check(Number(d.slippageTolerance?.total)<=50&&Number(d.slippageTolerance?.total)>=0,'Slippage exceeds 0.50%');
 check(q.steps?.length===1&&q.steps[0].kind==='transaction'&&q.steps[0].items?.length===1,'Unsupported funding route; no transaction sent');
 const item=q.steps[0].items[0],tx=item.data,requestId=q.requestId;
 check(/^0x[0-9a-f]{64}$/i.test(requestId)&&item.check?.endpoint===`/intents/status/v3?requestId=${requestId}`&&item.check.method==='GET','Invalid settlement tracking');
 check(tx?.chainId===99901&&eq(tx.from,address)&&eq(tx.to,RELAY_ROUTER)&&BigInt(tx.value)===BigInt(amount),'Funding transaction mismatch');
 check(/^0x[0-9a-f]+$/i.test(tx.data)&&tx.data.length<50000,'Invalid funding calldata');
 const decoded=decodeFunctionData({abi,data:tx.data});check(decoded.functionName==='multicall','Unsupported funding call');
 const [calls,refund,nft]=decoded.args;
 check((eq(refund,NATIVE)||eq(refund,address))&&eq(nft,NATIVE),'Unexpected refund recipient');
 check(calls.length>=2&&calls.length<=3&&calls.every(c=>!c.allowFailure),'Unsupported route calls');
 const swap=calls.find(c=>eq(c.target,SWAPPER));check(swap&&swap.callData.startsWith('0x2213bc0b')&&swap.value>0n&&swap.value<=BigInt(amount),'Unsupported swap adapter');
 for(const c of calls){if(c===swap)continue;check(eq(c.target,RELAY_ROUTER)&&c.value===0n,'Unexpected funding target');}
 if(calls.length===3){const fee=decodeFunctionData({abi,data:calls[0].callData});check(fee.functionName==='cleanupNative'&&fee.args[0]+swap.value===BigInt(amount)&&fee.args[0]<=BigInt(amount)/100n,'Unexpected native fee');}
 const last=decodeFunctionData({abi,data:calls.at(-1).callData});
 if(chain===99901){check(last.functionName==='cleanupErc20s'&&last.args[0].length===1&&eq(last.args[0][0],USDC)&&last.args[1].length===1&&eq(last.args[1][0],address)&&last.args[2].length===1&&last.args[2][0]===0n,'Swap payout mismatch');}
 else {
  const p=q.protocol?.v2,o=p?.orderData,output=o?.output;
  check(output?.chainId==='hyperliquid'&&output.payments?.length===1&&output.calls?.length===0,'Unsupported bridge order');
  const payment=output.payments[0];check(eq(payment.recipient,address)&&eq(payment.currency,CORE_USDC)&&payment.minimumAmount===out.minimumAmount,'Bridge payout mismatch');
  check(Number(output.deadline)*1000>now+60000&&o.inputs?.length===1&&o.inputs[0].refunds?.every(r=>eq(r.recipient,address)),'Bridge expiry or refund mismatch');
  const a=last.args;check(last.functionName==='cleanupErc20sViaCall'&&a[0].length===1&&eq(a[0][0],USDC)&&a[1].length===1&&eq(a[1][0],DEPOSITORY)&&a[2].length===1&&a[3].length===1&&a[3][0]===0n,'Bridge deposit mismatch');
  const deposit='0x5a1ee3ac'+address.slice(2).toLowerCase().padStart(64,'0')+USDC.slice(2).toLowerCase().padStart(64,'0')+String(p.orderId).slice(2).toLowerCase();check(eq(a[2][0],deposit),'Bridge deposit recipient mismatch');
 }
 const inputUsd=Number(d.currencyIn.amountUsd),feeUsd=Number(q.fees?.relayer?.amountUsd),gas=BigInt(q.fees?.gas?.amount||0);
 check(inputUsd>0&&Number.isFinite(inputUsd)&&feeUsd>=0&&Number.isFinite(feeUsd)&&gas>0n,'Funding costs unavailable');
 return {address,amount:String(amount),destination,requestId,tx:{from:address,to:RELAY_ROUTER,data:tx.data,value:String(amount),chainId:99901},expected:formatUnits(BigInt(out.amount),out.currency.decimals),minimum:formatUnits(BigInt(out.minimumAmount),out.currency.decimals),inputUsd,feeUsd,gas:String(gas),gasHype:formatUnits(gas,18),gasUsd:Number(q.fees.gas.amountUsd),at:now,expiresAt:now+45000};
}
export function fundingSplit(value,core){const budget=fundingAmount(value),reserve=budget/100n>10000000000000000n?budget/100n:10000000000000000n;check(budget>reserve,'Keep at least 0.01 HYPE for the gas budget');const spend=budget-reserve;return {budget:String(budget),reserve:String(reserve),routes:core?[{destination:'hyperliquid',amount:String(spend)}]:[{destination:'hyperliquid',amount:String(spend*52n/100n)},{destination:'elysium',amount:String(spend-spend*52n/100n)}]};}
export function fundingMinimum(quotes,core){const hl=Number(quotes.find(q=>q.destination==='hyperliquid')?.minimum||0),spot=core?hl*.45:Number(quotes.find(q=>q.destination==='elysium')?.minimum||0),margin=core?hl*.55:hl;return {spot,margin,ready:spot>=11&&margin>=13,message:'A full hedge needs at least 11 USDC for spot and 13 USDC for 1× collateral and buffers, after routing fees. Smaller budgets can test funding only.'};}
export function fundingSettlement(status,entry){check(status.originChainId===99901&&status.destinationChainId===(entry.destination==='elysium'?99901:1337),'Settlement chain mismatch');check(status.inTxHashes?.some(h=>eq(h,entry.hash)),'Relay has not indexed this deposit yet');if(status.status==='success'&&status.txHashes?.length)return 'settled';if(status.status==='refund'&&status.txHashes?.length)return 'refunded';return 'pending';}
