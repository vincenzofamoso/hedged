export const USDC='0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65';
export const RPC='https://rpc.elysium.kinetiq.xyz';
export const GATEWAY='0x5DC84e4Cb0F9082246E92a5585C5395592B1aF1f';
// HyperCore spotMeta evmContract -> Elysium canonical gateway calculation,
// checked against deployed code on 2026-11-28. This identifies the bridge token;
// it is not an audit or a promise of legal redemption rights.
export const ASSETS=[
 {id:'NVDA',name:'NVIDIA',coin:'xyz:NVDA',stock:'NVDAx',address:'0x11265018bF2d5a99fb71EFaE73aD670203C1dF44',parent:'0xa8ddb5cd96b5222afe198316e9a57caa642850d5',kind:'equity',color:'#a9cf76'},
 {id:'MU',name:'Micron Technology',coin:'xyz:MU',stock:'MUx',address:'0xD4012d8b8095345cF3a83a7C118BbCf58F617079',parent:'0xe2047ee3bddb5c99ae428ab83df63f8730698e30',kind:'equity',color:'#98bdf2'},
 {id:'SPY',name:'S&P 500 ETF',coin:'xyz:SP500',stock:'SPYx',address:'0x437c847644ff22Cbcf0eA56896aA25504Aad93b4',parent:'0xe7e553cd128f0011777323a0b44a7b96ea1cb540',kind:'proxy',color:'#bdacf1'},
 {id:'QQQ',name:'Nasdaq 100 ETF',coin:'xyz:XYZ100',stock:'QQQx',address:'0x9039Ebd84eE2a0e198EB265E692390762995872C',parent:'0x4c1ae29c159838fc1b224636e28e086eb69101f7',kind:'proxy',color:'#f0b58b'}
];
export const LINKS={hyperliquid:'https://app.hyperliquid.xyz',issuer:'https://xstocks.com/news/xstocks-goes-live-on-hyperliquid-bringing-the-markets-deepest-tokenized-equities-framework-to-traders',data:'https://elysium.kinetiq.xyz/docs/hypercore-market-data',execution:'https://elysium.kinetiq.xyz/docs/trading-on-hypercore-from-elysium'};
