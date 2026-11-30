import {coreInfo,coreSpot} from './core-data.mjs';
import {verifyCore,coreBalance,standardAccount,coreOrder,validateCoreOrder} from './hypercore.mjs';
import {perpAssetId} from './live-core.mjs';
export async function coreAccount(a,user){
 const mode=await coreInfo({type:'userAbstraction',user});standardAccount(mode);
 const [spotMeta,spot,state,orders,meta,active]=await Promise.all([coreInfo({type:'spotMeta'},60000),coreInfo({type:'spotClearinghouseState',user}),coreInfo({type:'clearinghouseState',user}),coreInfo({type:'openOrders',user}),coreInfo({type:'meta'},60000),coreInfo({type:'activeAssetData',user,coin:a.coin})]);
 verifyCore(a,spotMeta);
 if(!Array.isArray(state.assetPositions)||!Array.isArray(orders)||!Number.isFinite(Number(state.withdrawable)))throw Error('Hyperliquid account data incomplete');
 const u=meta.universe.find(x=>x.name===a.coin&&!x.isDelisted);if(!u)throw Error('Perpetual unavailable');
 return {at:Date.now(),address:user,asset:a.id,stock:coreBalance(spot,a.tokenIndex,a.weiDecimals),usdc:coreBalance(spot,0,8),gas:null,position:state.assetPositions.find(p=>p.position.coin===a.coin)?.position??null,orders:orders.filter(o=>[a.coin,a.spotCoin].includes(o.coin)),withdrawable:Number(state.withdrawable),accountValue:Number(state.marginSummary?.accountValue),assetId:perpAssetId([],meta,a.coin),szDecimals:u.szDecimals,active,collateralToken:meta.collateralToken??0,mode,venue:'hypercore'};
}
export async function coreQuote(a,user,side,value,slippage,cloid){const [spot,acc]=await Promise.all([coreSpot(a),coreAccount(a,user)]);const q=coreOrder(a,spot.book,{side,value,slippage:Number(slippage),cloid});return {...q,asset:a.id,address:user,enoughBalance:side==='buy'?Number(value)<=Number(acc.usdc):Number(q.order.s)<=Number(acc.stock),account:acc};}
export async function coreValidate(a,order){const spot=await coreSpot(a);validateCoreOrder(a,spot.book,order);return {ok:true,at:Date.now()};}
