import {isAddress} from 'viem';
import {MATCHED_ASSETS} from './registry.mjs';
import {fundingAmount} from './funding-amount.mjs';
// URL fragments stay in the browser. Links contain review preferences, never
// calldata, approvals or permission to connect, sign or submit automatically.
export function signingRequest(hash=''){
 const params=new URLSearchParams(hash.replace(/^#/,''));if(!params.has('funding'))return null;
 try{
  const destination=params.get('funding'),address=params.get('wallet'),asset=params.get('asset')||'BTC',budget=params.get('budget')||'0.15',capUsd=Number(params.get('cap')||'10');
  if(!['elysium','hyperliquid'].includes(destination))throw Error('Unsupported funding destination');
  if(!isAddress(address)||/^0x0{40}$/i.test(address))throw Error('Invalid signing wallet in link');
  if(!MATCHED_ASSETS.some(a=>a.id===asset))throw Error('Invalid market in signing link');
  fundingAmount(budget);
  if(!Number.isFinite(capUsd)||capUsd<=0||capUsd>10000)throw Error('Invalid spending cap in link');
  return {address,asset,budget,destination,capUsd,id:`prepared-funding:${address.toLowerCase()}:${destination}:${capUsd}`};
 }catch(e){return {error:e.message};}
}
export function assertFundingCap(quote,gasWei,capUsd){
 if(capUsd===null||capUsd===undefined)return;
 const amount=BigInt(quote.amount),inputUsd=Number(quote.inputUsd);
 if(amount<=0n||!Number.isFinite(inputUsd)||!(inputUsd>0)||gasWei<0n||!(Number(capUsd)>0))throw Error('Funding cap could not be verified');
 const maximumUsd=inputUsd*(1+Number(gasWei)/Number(amount));
 if(maximumUsd>Number(capUsd))throw Error(`This transaction could cost $${maximumUsd.toFixed(2)}, above the $${Number(capUsd).toFixed(2)} cap. Reduce the HYPE budget and request a new quote.`);
 return maximumUsd;
}
