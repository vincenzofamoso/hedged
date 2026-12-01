import {formatUnits} from 'viem';
export const setupModes=['default','unifiedAccount','portfolioMargin','dexAbstraction'];
export const accountModeLabel=mode=>({disabled:'Standard',default:'Not configured',unifiedAccount:'Unified',portfolioMargin:'Portfolio margin',dexAbstraction:'DEX abstraction'}[mode]||'Unknown');
export function assertSetupAccount(b,expectedMode){
 if(!setupModes.includes(b?.mode))throw Error(b?.mode==='disabled'?'Standard mode is already enabled. Refresh balances.':'Account mode is unavailable. Refresh balances before setup.');
 if(expectedMode&&b.mode!==expectedMode)throw Error('Account mode changed after review. Cancel and review setup again.');
 if(b.mode==='default'&&!(Number(b.spot)+Number(b.perps)+Number(b.xyz)>0))throw Error('Your Hyperliquid deposit has not arrived yet. Refresh balances after settlement.');
 if(b.hasExposure!==false)throw Error('Close positions and cancel open orders before switching account mode.');
}
export function fundingProgress(b,core){
 if(!b)return null;
 const standard=b.mode==='disabled',spot=Number(core?b.spot:b.elysium),margin=Number(core?b.perps:b.xyz);
 // Unified balances already include collateral; do not count the same USDC twice.
 const hl=standard||b.mode==='default'?Number(b.spot)+Number(b.perps)+Number(b.xyz):Number(b.spot);
 const total=core?hl:spot+hl;
 return {standard,hl,total,spot,margin,funded:hl>0,minimum:24,shortfall:Math.max(0,24-total),ready:standard&&spot>=11&&margin>=13};
}
export function suggestedAllocation(b,core){
 if(b?.mode!=='disabled'||b.hasExposure!==false)return null;
 const micros=v=>{const value=Math.floor(Number(v)*1e6);if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid available USDC balance');return BigInt(value);},perps=micros(b.perps),spot=micros(b.spot);
 if(!core)return perps>0n?{source:'perps',destination:'xyz',amount:formatUnits(perps,6)}:null;
 const total=perps+spot;let target=total*45n/100n;
 if(total>=24000000n)target=target<11000000n?11000000n:target>total-13000000n?total-13000000n:target;
 const delta=target-spot;if(delta===0n)return null;
 return {source:delta>0n?'perps':'spot',destination:delta>0n?'spot':'perps',amount:formatUnits(delta>0n?delta:-delta,6)};
}
