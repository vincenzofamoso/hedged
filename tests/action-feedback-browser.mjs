import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const address='0x1111111111111111111111111111111111111111',url=process.env.TEST_URL||'http://127.0.0.1:18957/equic/';
const browser=await chromium.launch({headless:true,executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'}),page=await browser.newPage({viewport:{width:1280,height:812}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
let standard=false,delay=false,release=null,checks=0;const failedAccountReads=[];page.on('response',r=>{if(r.url().includes('/api/live/account')&&r.status()>=400)failedAccountReads.push(r.status());});
const check=(v,m)=>{assert.ok(v,m);checks++;};
const market=()=>({id:'BTC',name:'Bitcoin',coin:'BTC',stock:'UBTC',kind:'crypto',available:true,bridgeVerified:true,multiplier:{value:1,valid:true,at:Date.now()},perp:{mark:60000,funding:.00001,szDecimals:5,at:Date.now()},spot:{price:60000,depthUsd:1000000,at:Date.now()}});
const account=()=>({at:Date.now(),address,asset:'BTC',stock:'0',usdc:'0',gas:null,position:null,orders:[],withdrawable:0,accountValue:0,assetId:0,szDecimals:5,mode:'disabled',collateralToken:0,active:{leverage:{type:'cross',value:10},maxTradeSzs:['10','10']}});
await page.route('**/api/**',async route=>{const p=new URL(route.request().url()).pathname.replace('/equic','');let out;
 if(p==='/api/markets')out={at:Date.now(),markets:[market()]};
 else if(p==='/api/detail')out={at:Date.now(),market:market(),history:[],book:{time:Date.now(),levels:[[{px:'59999',sz:'100'}],[{px:'60001',sz:'100'}]]}};
 else if(p==='/api/live/funding-balances')out={address,at:Date.now(),gas:'0.27',elysium:'0',perps:0,spot:0,xyz:0,mode:standard?'disabled':'default',hasExposure:false};
 else if(p==='/api/live/account'){if(delay)await new Promise(r=>release=r);out=standard?account():{at:Date.now(),address,asset:'BTC',state:'setup-required',tradingReady:false,mode:'default',message:'Trading currently requires Hyperliquid Standard account mode. Complete account setup.'};}
 else if(p==='/api/live/core-quote')out={enoughBalance:false};
 else throw Error('Unexpected request '+p);
 return route.fulfill({json:out});
});
await page.route('https://api.hyperliquid.xyz/**',()=>{throw Error('No exchange signatures or submissions are allowed in this regression test');});
await page.addInitScript(({address})=>{window.walletCalls=[];window.ethereum={on(){},removeListener(){},request:async({method})=>{window.walletCalls.push(method);if(['eth_accounts','eth_requestAccounts'].includes(method)){if(window.rejectWalletCheck&&method==='eth_accounts')throw Error('Unlock your wallet to continue');return[address];}if(method==='eth_chainId')return'0x1863d';throw Error('Unexpected signing or transaction request '+method);}};},{address});
const onScreen=async locator=>locator.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;});
try{
 await page.goto(url+'#funding=hyperliquid&asset=BTC&wallet='+address+'&budget=0.15&cap=10');
 await expect(page.getByRole('region',{name:'Spot trading'})).toContainText('Connect your wallet above');checks++;
 await page.getByRole('button',{name:'Connect Browser wallet'}).click();await expect(page.getByRole('note',{name:'Account setup required'})).toContainText('Standard account mode');check(await page.getByRole('status').count()===0,'expected setup state does not create a background error banner');await expect(page.locator('.live-controls')).toContainText('Account setup required');checks++;
 const spot=page.getByRole('region',{name:'Spot trading'}),perp=page.getByRole('region',{name:'Short hedge'});
 delay=true;await spot.getByRole('button',{name:'Review spot purchase'}).scrollIntoViewIfNeeded();await spot.getByRole('button',{name:'Review spot purchase'}).click();
 await expect(spot.getByRole('button',{name:'Checking spot…'})).toBeDisabled();await expect(spot.getByRole('status')).toContainText('Checking spot balances');checks+=2;
 await expect.poll(()=>!!release).toBe(true);delay=false;release();
 await expect(spot.getByRole('status')).toContainText('Standard account mode');check(await onScreen(spot.getByRole('status')),'spot failure stays in the visible viewport');check(await spot.getByRole('status').evaluate(e=>e===document.activeElement),'spot failure receives accessible focus');check(await page.getByRole('status').count()===1,'one announcement, no duplicate global error');
 await perp.getByRole('button',{name:'Review short hedge'}).scrollIntoViewIfNeeded();await perp.getByRole('button',{name:'Review short hedge'}).click();await expect(perp.getByRole('status')).toContainText('Standard account mode');check(await onScreen(perp.getByRole('status')),'hedge error is beside the clicked button and on screen');check(await spot.getByRole('status').count()===0,'old action message is cleared when another action starts');
 await perp.getByRole('button',{name:'Open funding & account setup'}).click();check(await page.locator('.live-funding-anchor').evaluate(e=>e===document.activeElement),'setup shortcut focuses funding controls');check(await onScreen(page.getByRole('heading',{name:'One wallet. Fund both sides.'})),'setup heading becomes visible');
 standard=true;await perp.getByRole('button',{name:'Review short hedge'}).click();await expect(perp.getByRole('status')).toContainText('No spot holdings to hedge');check(await page.locator('.live-review').count()===0,'zero holdings do not ask for an unnecessary leverage authorization');
 await spot.getByRole('button',{name:'Review spot purchase'}).click();await expect(spot.getByRole('status')).toContainText('Insufficient available spot balance');check(await onScreen(spot.getByRole('status')),'insufficient balance is visible by the spot button');
 await page.evaluate(()=>window.rejectWalletCheck=true);await spot.getByRole('button',{name:'Review spot purchase'}).click();await expect(spot.getByRole('status')).toContainText('Unlock your wallet');check(await onScreen(spot.getByRole('status')),'wallet failure is visible rather than appearing above the funding panel');
 check((await page.evaluate(()=>window.walletCalls)).every(m=>['eth_accounts','eth_requestAccounts','eth_chainId'].includes(m)),'blocked flows never request a signature or broadcast');
 for(const width of[320,390,768,1280]){await page.setViewportSize({width,height:812});await spot.getByRole('button',{name:'Review spot purchase'}).click();await expect(spot.getByRole('status')).toContainText('Unlock your wallet');check(await onScreen(spot.getByRole('status')),'feedback on screen at '+width);check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no overflow at '+width);}
 check(failedAccountReads.length===0,'onboarding and repeated reads do not produce account HTTP errors');check(errors.length===0,errors.join('\n'));console.log(`${checks} action feedback browser checks passed; no signatures or mainnet transactions.`);
}finally{await browser.close();}
