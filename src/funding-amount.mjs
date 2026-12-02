import {parseUnits} from 'viem';
const check=(v,m)=>{if(!v)throw Error(m);};
export function fundingAmount(value){check(/^\d{1,8}(\.\d{1,18})?$/.test(String(value)),'Enter a HYPE amount with up to 18 decimals');const n=parseUnits(String(value),18);check(n>0n&&n<=100000n*10n**18n,'HYPE amount is out of range');return n;}
