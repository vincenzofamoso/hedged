import {ExchangeClient,HttpTransport} from '@nktkas/hyperliquid';
import {privateKeyToAccount} from 'viem/accounts';
import {createPublicClient,http,parseAbi,isAddress} from 'viem';
import {coreInfo} from '../../src/core-data.mjs';
import {coreAccount} from '../../src/core-account.mjs';
import {verifyCore,coreOrder} from '../../src/hypercore.mjs';
import {MATCHED_ASSETS} from '../../src/registry.mjs';
import {orderFor,orderOutcome} from '../../src/live-core.mjs';
import {tokenThreshold} from '../../src/premium-policy.mjs';
import {decryptDelegate} from './security.mjs';
import {randomBytes} from 'node:crypto';
const cloid=()=>`0x${randomBytes(16).toString('hex')}`;
const abi=parseAbi(['function totalSupply() view returns (uint256)','function balanceOf(address) view returns (uint256)']);
export function membershipReader({rpc,chainId,token}) {
  if(!rpc||!Number.isSafeInteger(chainId)||!isAddress(token??''))return async()=>({eligible:false,reason:'Official access token is not configured'});
  const client=createPublicClient({transport:http(rpc,{timeout:10000,retryCount:1})});
  return async address=>{
    if(await client.getChainId()!==chainId)throw Error('Token network identity mismatch');
    const blockNumber=await client.getBlockNumber({cacheTime:0}),code=await client.getCode({address:token,blockNumber});if(!code||code==='0x')throw Error('Access token contract missing');
    const [balance,total]=await Promise.all([client.readContract({address:token,abi,functionName:'balanceOf',args:[address],blockNumber}),client.readContract({address:token,abi,functionName:'totalSupply',blockNumber})]);
    return {...tokenThreshold(balance,total),chainId,token,blockNumber:String(blockNumber),checkedAt:Date.now()};
  };
}
export class HyperliquidVenue {
  constructor({funding,store,encryptionKey,enabled=false}){Object.assign(this,{funding,store,encryptionKey,enabled});}
  asset(id){const a=MATCHED_ASSETS.find(a=>a.id===id);if(!a||a.spotVenue!=='hypercore')throw Error('Automatic execution supports verified HyperCore pairs only');return a;}
  async snapshot(id,address){const a=this.asset(id);
    const [spotMeta,spotBook,perpBook,meta,fees]=await Promise.all([coreInfo({type:'spotMeta'},60000),coreInfo({type:'l2Book',coin:a.spotCoin}),coreInfo({type:'l2Book',coin:a.coin}),coreInfo({type:'metaAndAssetCtxs'}),coreInfo({type:'userFees',user:address})]);
    verifyCore(a,spotMeta);const i=meta[0]?.universe?.findIndex(x=>x.name===a.coin&&!x.isDelisted);if(!(i>=0))throw Error('Perpetual unavailable');
    const end=Math.floor(Date.now()/3600000)*3600000;
    return {asset:id,at:Date.now(),spotBook,perpBook,funding:meta[1][i].funding,oracle:Number(meta[1][i].oraclePx),mark:Number(meta[1][i].markPx),szDecimals:meta[0].universe[i].szDecimals,spotFee:fees.userSpotCrossRate==null?NaN:Number(fees.userSpotCrossRate),perpFee:fees.userCrossRate==null?NaN:Number(fees.userCrossRate),history:this.funding.read(id,end-168*3600000,end)};
  }
  async account(id,address){const a=this.asset(id);const [account,state]=await Promise.all([coreAccount(a,address),coreInfo({type:'clearinghouseState',user:address})]);if(!Array.isArray(state.assetPositions)||state.assetPositions.some(p=>p.position.coin!==a.coin&&Number(p.position.szi)!==0))throw Error('Use a dedicated wallet without unrelated perpetual positions');return account;}
  async grant(strategy){const grants=await coreInfo({type:'extraAgents',user:strategy.address});const g=grants.find(g=>g.address?.toLowerCase()===strategy.delegate_address.toLowerCase());if(!g||!Number.isFinite(Number(g.validUntil))||Number(g.validUntil)<Date.now()+30000||Number(g.validUntil)>strategy.policy.expiresAt+1000)throw Error('Trading permission is missing, expired, or exceeds the approved duration');return g;}
  client(strategy){
    if(!this.enabled)throw Error('Live automation is not enabled');
    const saved=this.store.strategy(strategy.user_id,{privateData:true});
    const bytes=decryptDelegate(saved.delegate_envelope,this.encryptionKey,`${strategy.user_id}:${strategy.address}`);
    try{const wallet=privateKeyToAccount(bytes.toString('utf8'));if(wallet.address.toLowerCase()!==strategy.delegate_address.toLowerCase())throw Error('Delegate identity mismatch');return new ExchangeClient({transport:new HttpTransport({timeout:15000}),wallet,defaultExpiresAfter:Date.now()+10000});}finally{bytes.fill(0);}
  }
  async leverage(strategy,id,account){await this.grant(strategy);if(account.active?.leverage?.type==='isolated'&&Number(account.active.leverage.value)===1)return;await this.client(strategy).updateLeverage({asset:account.assetId,isCross:false,leverage:1});const current=await this.account(id,strategy.address);if(current.active?.leverage?.type!=='isolated'||Number(current.active.leverage.value)!==1)throw Error('Isolated 1x leverage not confirmed');}
  makeOrder(id,leg,size,snapshot,account,policy){const a=this.asset(id);if(leg==='short-open'&&(account.active?.leverage?.type!=='isolated'||Number(account.active.leverage.value)!==1))throw Error('Isolated 1x leverage must be confirmed before entry');return leg.startsWith('spot')?coreOrder(a,snapshot.spotBook,{side:leg==='spot-buy'?'buy':'sell',value:String(size),slippage:policy.slippageBps,cloid:cloid()}).order:orderFor({asset:account.assetId,szDecimals:account.szDecimals,book:snapshot.perpBook,size:String(size),close:leg==='short-close',slippage:policy.slippageBps,cloid:cloid()});}
  async send(strategy,asset,leg,order){
    await this.grant(strategy);
    this.store.intent(strategy.user_id,asset,leg,order);
    try{const result=await this.client(strategy).order({orders:[order],grouping:'na'});const outcome=orderOutcome(result,order.s);this.store.outcome(order.c,outcome.state,outcome);return outcome;}
    catch{this.store.outcome(order.c,'unknown',{message:'Submission uncertain; reconcile before another order'});throw Error('Submission uncertain; automatic trading stopped for reconciliation');}
  }
  async reconcile(strategy){const results=[];for(const pending of this.store.unresolved(strategy.user_id)){const r=await coreInfo({type:'orderStatus',user:strategy.address,oid:pending.cloid});results.push({cloid:pending.cloid,status:r.status==='order'?r.order.status:'unknownOid'});}return results;}
}
