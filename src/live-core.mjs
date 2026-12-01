import {encodeAbiParameters,parseAbiParameters,encodeFunctionData,parseAbi,parseUnits,formatUnits,keccak256} from 'viem';
import {formatSize} from '@nktkas/hyperliquid/utils';
import {ASSETS,USDC} from './registry.mjs';
export const CHAIN_ID=99901;
export const CONTRACTS={manager:'0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1',quoter:'0x379F556c5a748BD7Cc9baF0F7A344094Ac1814f5',router:'0xA13f7611115752DEB2B13813BDDE16A5073e4b45',permit2:'0x000000000022D473030F116dDEE9F6B43aC78BA3'};
export const HASHES={manager:'0xbb5fb2091cfd38e71f56d14a2b6b5e71a22ac2b8e5881faa422ccf92b40df7a1',quoter:'0x469aa0c619f9e32d2e75aaf4e6d86c2d3ddeb43349936a912b4e0bd49fef7e9f',router:'0x1a7af429c3883cbf53ec7e54fad35a99232faffe04505efb971a799a993ca6a8',hook:'0x570238f1099aa7a39ff554ca9067cad1b151fa08d7a68d299aa82ad35a52cfec'};
export const POOLS={NVDA:{id:'0x6547eea17cc285cac8310de7e87f41e0b172b8609c17e38fbfd81cd30c81f7bc',hook:'0xd4410c4cB192892320fA370367aF7A98510e3dE3',block:5490894},MU:{id:'0xdd4d197cf328fd3866401b49cdbe5b61e5aca0f314a6f2e0dd8d03f4144641f9',hook:'0xB1ac6691CB40351Fcaa26003D663abA27e8a7dE3',block:5492022}};
export const keyType='(address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks)';
export const erc20=parseAbi(['function balanceOf(address) view returns(uint256)','function allowance(address,address) view returns(uint256)','function approve(address,uint256) returns(bool)','function decimals() view returns(uint8)','event Transfer(address indexed from,address indexed to,uint256 value)']);
export const permitAbi=parseAbi(['function allowance(address,address,address) view returns(uint160 amount,uint48 expiration,uint48 nonce)','function approve(address token,address spender,uint160 amount,uint48 expiration)']);
export const routerAbi=parseAbi(['function execute(bytes commands,bytes[] inputs,uint256 deadline) payable']);
export const quoterAbi=parseAbi([`function quoteExactInputSingle((${keyType} poolKey,bool zeroForOne,uint128 exactAmount,bytes hookData) params) returns(uint256 amountOut,uint256 gasEstimate)`]);
export function liveAsset(id){const a=ASSETS.find(x=>x.id===id&&['equity','crypto'].includes(x.kind));if(!a||a.kind==='equity'&&!POOLS[id])throw Error('Only verified matched assets support live trading');return a;}
export function poolKey(id){const a=liveAsset(id),p=POOLS[id];if(!p)throw Error('This asset uses HyperCore spot');const c=[a.address,USDC].sort((a,b)=>BigInt(a)<BigInt(b)?-1:1);const key={currency0:c[0],currency1:c[1],fee:8388608,tickSpacing:50,hooks:p.hook};if(keccak256(encodeAbiParameters(parseAbiParameters(keyType),[key]))!==p.id)throw Error('Pool identity mismatch');return key;}
export function units(value,decimals){if(!/^\d+(\.\d+)?$/.test(String(value))||String(value).split('.')[1]?.length>decimals)throw Error(`Enter a positive amount with at most ${decimals} decimals`);const n=parseUnits(String(value),decimals);if(n<=0n||n>=2n**128n)throw Error('Amount is outside supported bounds');return n;}
export function slipBps(v){const n=Number(v);if(!Number.isInteger(n)||n<10||n>100)throw Error('Slippage must be 10–100 basis points');return n;}
export function assertSpotRoundTrip(q,amount){
 // HyperCore buys round down to whole lots. Cash left outside the order is
 // retained, so measure the loss against its maximum spend, including fees.
 const budget=Number(amount),spend=q.kind==='core-spot'?Number(q.maxSpend):budget,proceeds=Number(q.roundTripReference);
 if(!(Number.isFinite(budget)&&budget>0&&Number.isFinite(spend)&&spend>0&&spend<=budget+1e-10&&Number.isFinite(proceeds)&&proceeds>0))throw Error('Spot round-trip quote unavailable. Request a fresh quote.');
 if(proceeds<spend*.95)throw Error('The spot round-trip quote loses over 5% before hedge costs. Reduce the amount.');
}
export function swapCall(q){const a=liveAsset(q.asset),key=poolKey(a.id),buy=q.side==='buy';if(!['buy','sell'].includes(q.side))throw Error('Invalid swap side');const amount=BigInt(q.amountIn),min=BigInt(q.minOut);if(amount<=0n||min<=0n||amount>=2n**128n||min>=2n**128n)throw Error('Invalid swap bounds');const input=buy?USDC:a.address,output=buy?a.address:USDC;
 const params=[encodeAbiParameters(parseAbiParameters(`(${keyType} poolKey,bool zeroForOne,uint128 amountIn,uint128 amountOutMinimum,uint256 minHopPriceX36,bytes hookData)`),[{poolKey:key,zeroForOne:input.toLowerCase()===key.currency0.toLowerCase(),amountIn:amount,amountOutMinimum:min,minHopPriceX36:min*10n**36n/amount,hookData:'0x'}]),encodeAbiParameters(parseAbiParameters('address,uint256'),[input,amount]),encodeAbiParameters(parseAbiParameters('address,uint256'),[output,min])];
 return {to:CONTRACTS.router,data:encodeFunctionData({abi:routerAbi,functionName:'execute',args:['0x10',[encodeAbiParameters(parseAbiParameters('bytes,bytes[]'),['0x060c0f',params])],BigInt(q.deadline)]}),value:0n};}
export function perpAssetId(dexs,meta,coin){const name=coin.includes(':')?coin.split(':')[0]:null,i=meta.universe.findIndex(x=>x.name===coin&&!x.isDelisted);if(i<0||i>=10000)throw Error('Hyperliquid market identity unavailable');if(!name)return i;const d=dexs.findIndex(x=>x?.name===name);if(d<1)throw Error('Hyperliquid market identity unavailable');return 100000+d*10000+i;}
export function hedgeSize(balance,multiplier,decimals,existingShort='0'){
 if(!Number.isInteger(decimals)||decimals<0||decimals>6)throw Error('Invalid lot precision');
 const scaled=v=>{const s=String(v);if(!/^\d+(\.\d+)?$/.test(s)||s.split('.')[1]?.length>18)throw Error('Invalid exposure precision');return parseUnits(s,18);};
 const ratio=scaled(multiplier);if(ratio<=0n)throw Error('Invalid wrapper ratio');
 const remaining=scaled(balance)*ratio-scaled(existingShort)*10n**18n;
 const lots=remaining/10n**BigInt(36-decimals);if(lots<=0n)throw Error('No unhedged spot remains above the venue lot size');return formatUnits(lots,decimals);
}
export function orderFor({asset,szDecimals,book,size,close=false,slippage=50,cloid,now=Date.now()}){const bps=slipBps(slippage),s=formatSize(String(size),szDecimals);if(!(Number(s)>0)||!Number.isInteger(asset)||(asset<0||(asset>=10000&&asset<110000))||!/^0x[0-9a-f]{32}$/i.test(cloid))throw Error('Invalid order');if(!book||now-book.time>15000||book.time>now+5000)throw Error('Order book is stale');const levels=book.levels?.[close?1:0];if(!levels?.length)throw Error('Order book unavailable');const best=Number(levels[0].px);if(!(best>0))throw Error('Invalid book price');const bound=best*(close?1+bps/10000:1-bps/10000),dec=Math.min(6-szDecimals,Math.max(0,4-Math.floor(Math.log10(bound)))),scale=10**dec;
 // Round toward the current market, never beyond the approved slippage boundary.
 const p=String((close?Math.floor(bound*scale):Math.ceil(bound*scale))/scale);let depth=0;
 for(const l of levels){const px=Number(l.px),sz=Number(l.sz);if(!(px>0&&sz>=0))throw Error('Malformed book');if(close?px<=Number(p):px>=Number(p))depth+=sz;}
 if(depth+1e-10<Number(s))throw Error('Insufficient depth inside the slippage limit');if(!close&&Number(s)*best<10)throw Error('Hyperliquid minimum opening order is $10');return {a:asset,b:close,p,s,r:close,t:{limit:{tif:'Ioc'}},c:cloid};}
export function orderOutcome(result,requested){const s=result?.response?.data?.statuses;if(result?.status!=='ok'||!Array.isArray(s)||s.length!==1)throw Error('Unknown order response; reconcile before retrying');if(s[0].error)return {state:'rejected',message:String(s[0].error)};const f=s[0].filled;if(f&&Number(f.totalSz)>0&&Number(f.totalSz)<=Number(requested)+1e-10&&Number(f.avgPx)>0)return {state:Number(f.totalSz)+1e-10<Number(requested)?'partial':'filled',filled:f.totalSz,price:f.avgPx,oid:f.oid};throw Error('Order result needs reconciliation before another order');}
export function assertReview(r,address,now=Date.now()){if(!r||r.address.toLowerCase()!==address?.toLowerCase()||now>r.expiresAt)throw Error('Review expired or wallet changed. Review again.');}
