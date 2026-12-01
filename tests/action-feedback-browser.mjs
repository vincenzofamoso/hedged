import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const address='0x1111111111111111111111111111111111111111',url=process.env.TEST_URL||'http://127.0.0.1:18957/equic/';
const browser=await chromium.launch({headless:true,executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'}),page=await browser.newPage({viewport:{width:1280,height:812}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
let standard=false,setupMode='default',fundingFailure=false,delay=false,release=null,checks=0;const failedAccountReads=[];page.on('response',r=>{if(r.url().includes('/api/live/account')&&r.status()>=400)failedAccountReads.push(r.status());});
const check=(v,m)=>{assert.ok(v,m);checks++;};
const market=()=>({id:'BTC',name:'Bitcoin',coin:'BTC',stock:'UBTC',kind:'crypto',available:true,bridgeVerified:true,multiplier:{value:1,valid:true,at:Date.now()},perp:{mark:60000,funding:.00001,szDecimals:5,at:Date.now()},spot:{price:60000,depthUsd:1000000,at:Date.now()}});
const account=()=>({at:Date.now(),address,asset:'BTC',stock:'0',usdc:'0',gas:null,position:null,orders:[],withdrawable:0,accountValue:0,assetId:0,szDecimals:5,mode:'disabled',collateralToken:0,active:{leverage:{type:'cross',value:10},maxTradeSzs:['10','10']}});
await page.route('**/api/**',async route=>{const p=new URL(route.request().url()).pathname.replace('/equic','');let out;
 if(p==='/api/markets')out={at:Date.now(),markets:[market()]};
 else if(p==='/api/detail')out={at:Date.now(),market:market(),history:[],book:{time:Date.now(),levels:[[{px:'59999',sz:'100'}],[{px:'60001',sz:'100'}]]}};
 else if(p==='/api/live/funding-balances'){if(fundingFailure)return route.fulfill({status:503,json:{error:'Funding balances temporarily unavailable'}});out={address,at:Date.now(),gas:'0.27',elysium:'0',perps:standard?100:0,spot:standard?100:0,xyz:0,mode:standard?'disabled':setupMode,hasExposure:false};}
 else if(p==='/api/live/account'){if(delay)await new Promise(r=>release=r);out=standard?account():{at:Date.now(),address,asset:'BTC',state:'setup-required',tradingReady:false,mode:setupMode,message:setupMode==='default'?'Trading requires Hyperliquid Standard account mode. Complete account setup on Hyperliquid before trading.':'Trading currently requires Hyperliquid Standard account mode; unified/portfolio balances need separate margin handling. Manage account mode on Hyperliquid.'};}
 else if(p==='/api/live/core-quote')out={enoughBalance:false};
 else throw Error('Unexpected request '+p);
 return route.fulfill({json:out});
});
await page.route('https://api.hyperliquid.xyz/**',()=>{throw Error('No exchange signatures or submissions are allowed in this regression test');});
await page.addInitScript(({address})=>{window.walletCalls=[];window.ethereum={on(){},removeListener(){},request:async({method})=>{window.walletCalls.push(method);if(['eth_accounts','eth_requestAccounts'].includes(method)){if(window.rejectWalletCheck&&method==='eth_accounts')throw Error('Unlock your wallet to continue');return[address];}if(method==='eth_chainId')return'0x1863d';throw Error('Unexpected signing or transaction request '+method);}};},{address});
const onScreen=async locator=>locator.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;});
// Test actual new-tab navigation without connecting a wallet or submitting to the venue.
await page.context().route('https://app.hyperliquid.xyz/**',route=>route.fulfill({contentType:'text/html',body:'<title>Hyperliquid</title><h1>Hyperliquid account settings</h1>'}));
async function opensHyperliquid(link){const before=page.url();await expect(link).toHaveAttribute('href','https://app.hyperliquid.xyz');await expect(link).toHaveAttribute('target','_blank');const popupPromise=page.waitForEvent('popup');await link.click();const popup=await popupPromise;try{await popup.waitForLoadState('domcontentloaded');check(new URL(popup.url()).origin==='https://app.hyperliquid.xyz','setup link actually opens Hyperliquid');check(await popup.evaluate(()=>window.opener===null),'external setup has no access to the funding tab');check(page.url()===before,'opening setup preserves the prepared wallet, budget and cap');}finally{await popup.close();}}
try{
 await page.goto(url+'#funding=hyperliquid&asset=BTC&wallet='+address+'&budget=0.15&cap=10');
 await expect(page.getByRole('region',{name:'Spot trading'})).toContainText('Connect your wallet above');checks++;
 await page.getByRole('button',{name:'Connect Browser wallet'}).click();await expect(page.getByRole('note',{name:'Account setup required'})).toContainText('Standard account mode');check(await page.getByRole('status').count()===0,'expected setup state does not create a background error banner');await expect(page.locator('.live-controls')).toContainText('Account setup required');checks++;
 const spot=page.getByRole('region',{name:'Spot trading'}),perp=page.getByRole('region',{name:'Short hedge'});
 await expect(spot.getByRole('button',{name:'Review spot purchase'})).toBeDisabled();standard=true;await page.getByRole('button',{name:'Refresh balances',exact:true}).click();
 delay=true;await spot.getByRole('button',{name:'Review spot purchase'}).scrollIntoViewIfNeeded();await spot.getByRole('button',{name:'Review spot purchase'}).click();
 await expect(spot.getByRole('button',{name:'Checking spot…'})).toBeDisabled();await expect(spot.getByRole('status')).toContainText('Checking spot balances');checks+=2;
 await expect.poll(()=>!!release).toBe(true);delay=false;standard=false;release();
 await expect(spot.getByRole('status')).toContainText('Standard account mode');check(await onScreen(spot.getByRole('status')),'spot failure stays in the visible viewport');check(await spot.getByRole('status').evaluate(e=>e===document.activeElement),'spot failure receives accessible focus');check(await page.getByRole('status').count()===1,'one announcement, no duplicate global error');
 await opensHyperliquid(spot.getByRole('status').getByRole('link',{name:'Complete account setup on Hyperliquid',exact:true}));
 await expect(perp.getByRole('button',{name:'Review short hedge'})).toBeDisabled();
 for(const source of[page.getByRole('note',{name:'Account setup required'}),perp.locator('.live-disabled-reason')])await opensHyperliquid(source.getByRole('link',{name:'Complete account setup on Hyperliquid',exact:true}));
 await opensHyperliquid(page.getByRole('region',{name:'Fund from Elysium HYPE'}).getByRole('link',{name:'complete account setup on Hyperliquid',exact:true}));
 const setupButton=page.getByRole('button',{name:'Review Standard account setup'});
 await perp.getByRole('button',{name:'Open funding panel'}).click();check(await page.locator('.live-funding-anchor').evaluate(e=>e===document.activeElement),'funding shortcut focuses the panel when setup is disabled');
 await expect(page.getByRole('dialog',{name:'Funding review'})).toHaveCount(0);check((await page.evaluate(()=>window.walletCalls)).every(m=>['eth_accounts','eth_requestAccounts','eth_chainId'].includes(m)),'setup links navigate without requesting a signature');
 await page.setViewportSize({width:390,height:844});await opensHyperliquid(perp.locator('.live-disabled-reason').getByRole('link',{name:'Complete account setup on Hyperliquid',exact:true}));await page.setViewportSize({width:1280,height:812});
 // The destination must work even when the funding panel cannot load or has no setup button.
 fundingFailure=true;await page.reload();await page.getByRole('button',{name:'Connect Browser wallet'}).click();await expect(page.getByRole('note',{name:'Account setup required'})).toBeVisible();await expect(page.getByRole('region',{name:'Fund from Elysium HYPE'}).getByRole('status')).toContainText('Funding balances temporarily unavailable');await expect(setupButton).toHaveCount(0);await opensHyperliquid(page.getByRole('note',{name:'Account setup required'}).getByRole('link',{name:'Complete account setup on Hyperliquid',exact:true}));fundingFailure=false;
 for(const mode of['unifiedAccount','portfolioMargin','dexAbstraction']){setupMode=mode;await page.getByRole('button',{name:'Refresh balances',exact:true}).click();await expect(page.getByRole('note',{name:'Account setup required'})).toContainText('unified/portfolio');await page.getByRole('button',{name:'Refresh funding balances'}).click();await expect(setupButton).toBeDisabled();await opensHyperliquid(page.getByRole('note',{name:'Account setup required'}).getByRole('link',{name:'Complete account setup on Hyperliquid',exact:true}));}
 standard=true;await page.getByRole('button',{name:'Refresh balances',exact:true}).click();await perp.getByRole('button',{name:'Review short hedge'}).click();await expect(perp.getByRole('status')).toContainText('No spot holdings to hedge');check(await page.locator('.live-review').count()===0,'zero holdings do not ask for an unnecessary leverage authorization');
 await spot.getByRole('button',{name:'Review spot purchase'}).click();await expect(spot.getByRole('status')).toContainText('Insufficient available spot balance');check(await onScreen(spot.getByRole('status')),'insufficient balance is visible by the spot button');
 await page.evaluate(()=>window.rejectWalletCheck=true);await spot.getByRole('button',{name:'Review spot purchase'}).click();await expect(spot.getByRole('status')).toContainText('Unlock your wallet');check(await onScreen(spot.getByRole('status')),'wallet failure is visible rather than appearing above the funding panel');
 check((await page.evaluate(()=>window.walletCalls)).every(m=>['eth_accounts','eth_requestAccounts','eth_chainId'].includes(m)),'blocked flows never request a signature or broadcast');
 for(const width of[320,390,768,1280]){await page.setViewportSize({width,height:812});await spot.getByRole('button',{name:'Review spot purchase'}).click();await expect(spot.getByRole('status')).toContainText('Unlock your wallet');check(await onScreen(spot.getByRole('status')),'feedback on screen at '+width);check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no overflow at '+width);}
 check(failedAccountReads.length===0,'onboarding and repeated reads do not produce account HTTP errors');check(errors.length===0,errors.join('\n'));console.log(`${checks} action feedback browser checks passed; no signatures or mainnet transactions.`);
}finally{await browser.close();}
