import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {ASSETS} from '../src/registry.mjs';
const browser=await chromium.launch({headless:true,executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'});
const page=await browser.newPage(),base=process.env.TEST_URL||'http://127.0.0.1:18957/equic/';
let checks=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/**',route=>{
 const u=new URL(route.request().url()),a=ASSETS.find(a=>a.id===u.searchParams.get('asset'))||ASSETS[0];
 const d={at:Date.now(),market:{...a,bridgeVerified:true,multiplier:{value:1,valid:true,at:Date.now()},spot:{price:60000,liquidity:100000,at:Date.now()},perp:{mark:60000,funding:.00001,szDecimals:5,maxLeverage:10}},book:{time:Date.now(),levels:[[{px:'59999',sz:'10'}],[{px:'60001',sz:'10'}]]},history:[]};
 return route.fulfill({json:u.pathname.endsWith('/markets')?{at:Date.now(),markets:ASSETS.map(a=>({...d.market,...a}))}:u.pathname.endsWith('/detail')?d:{records:[]}});
});
await page.addInitScript(()=>{window.walletCalls=[];window.ethereum={on(){},removeListener(){},request:async({method})=>{window.walletCalls.push(method);throw Error('Navigation must not request wallet access');}};});
const nav=async label=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:label,exact:true}).click();
try{
 await page.goto(base);await page.getByRole('button',{name:'Research BTC',exact:true}).click();await expect(page).toHaveURL(/#markets\?asset=BTC$/);checks++;
 await page.reload();await expect(page.getByRole('button',{name:'Research BTC',exact:true})).toHaveAttribute('aria-pressed','true');checks++;
 await nav('Positions');await expect(page).toHaveURL(/#positions\?asset=BTC$/);await page.reload();await expect(page.getByRole('heading',{name:'Track the hedge. See the earnings.'})).toBeVisible();checks++;
 await nav('Live trading');await expect(page.getByLabel('Live pair')).toHaveValue('BTC');await page.getByLabel('Live pair').selectOption('SOL');await expect(page).toHaveURL(/#live\?asset=SOL$/);checks++;
 await page.goBack();await expect(page.getByLabel('Live pair')).toHaveValue('BTC');await page.goForward();await expect(page.getByLabel('Live pair')).toHaveValue('SOL');checks+=2;
 await page.reload();await expect(page.getByLabel('Live pair')).toHaveValue('SOL');checks++;
 await nav('Funding history');await expect(page.getByLabel('History market')).toHaveValue('SOL');await page.getByLabel('History market').selectOption('MU');await expect(page).toHaveURL(/#history\?asset=MU$/);await page.reload();await expect(page.getByLabel('History market')).toHaveValue('MU');checks++;
 await page.goBack();await expect(page.getByLabel('History market')).toHaveValue('SOL');checks++;
 for(const [label,route] of [['Scanner','scanner'],['HEDGED','token'],['Method & sources','method'],['Markets','markets']]){await nav(label);await expect(page).toHaveURL(new RegExp('#'+route+'\\?asset=SOL$'));await page.reload();await expect(page.getByRole('navigation').getByRole('button',{name:label,exact:true})).toHaveClass(/active/);checks++;}
 await page.goto(base+'#positions');await expect(page.getByRole('heading',{name:'Track the hedge. See the earnings.'})).toBeVisible();checks++;
 const funding='#funding=hyperliquid&asset=BTC&wallet=0x1111111111111111111111111111111111111111&budget=0.15&cap=10';
 await page.goto(base+funding);await expect(page.getByLabel('Live pair')).toHaveValue('BTC');assert.equal(new URL(page.url()).hash,funding);await page.reload();assert.equal(new URL(page.url()).hash,funding);checks++;
 assert.deepEqual(await page.evaluate(()=>window.walletCalls),[]);assert.deepEqual(errors,[]);checks+=2;
 console.log(`${checks} navigation browser checks passed; reload, market selection, history, Back/Forward and prepared funding links; no wallet calls.`);
}finally{await browser.close();}
