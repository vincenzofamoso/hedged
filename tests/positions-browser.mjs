import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {valuePosition,fundingSummary} from '../src/positions-model.mjs';
const address='0x1111111111111111111111111111111111111111',other='0x2222222222222222222222222222222222222222';
const browser=await chromium.launch({headless:true,executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'});
const page=await browser.newPage({viewport:{width:1440,height:1100}});let checks=0,requests=0,mode='spot',ledger=[],fail=false,holdFirst=false;
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const check=(v,m)=>{assert(v,m);checks++;};
function snapshot(user){
 const rows=user===other||mode==='empty'?[]:[valuePosition({id:'BTC',asset:'BTC',coin:'BTC',name:'Bitcoin',spotSymbol:'UBTC',spotCoin:'@142',dex:'native',size:mode==='spot'?0:-.00017,szDecimals:5,entryPrice:60000,mark:61000,oracle:62000,fundingRate:.00001,margin:11,liquidation:120000,leverage:{type:'isolated',value:1},spotQuantity:.0001698811,spotHeld:0,spotPrice:60723,ratio:1,fundingReceived:fundingSummary(ledger).net})];
 const payments=user===other?[]:ledger;
 return {address:user,at:Date.now(),rows,payments:{records:payments,available:true,complete:true,start:Date.now()-30*86400000,end:Date.now(),...fundingSummary(payments)},warnings:[],positionsComplete:true};
}
await page.route('**/api/**',async route=>{
 const u=new URL(route.request().url());if(u.pathname.endsWith('/live/positions')){
  requests++;if(fail)return route.fulfill({status:503,json:{error:'Positions temporarily unavailable'}});
  const data=snapshot(u.searchParams.get('address'));if(holdFirst){holdFirst=false;await new Promise(r=>setTimeout(r,1500));}
  return route.fulfill({json:data});
 }
 if(u.pathname.endsWith('/live/account'))return route.fulfill({json:{address,asset:'BTC',at:Date.now(),stock:'0.0001698811',usdc:'1.13',withdrawable:14,orders:[],szDecimals:5,mode:'disabled',position:null,active:{leverage:{type:'isolated',value:1}},collateralToken:0}});
 if(u.pathname.endsWith('/funding-balances'))return route.fulfill({json:{address,at:Date.now(),mode:'disabled',spot:1.13,perps:14,xyz:0,elysium:'0',gas:'.08',hasExposure:false}});
 if(u.pathname.endsWith('/markets'))return route.fulfill({json:{at:Date.now(),markets:[]}});
 if(u.pathname.endsWith('/detail'))return route.fulfill({json:{at:Date.now(),market:null,book:null,history:[]}});
 throw Error('Unexpected request '+u.pathname);
});
await page.addInitScript(({address,other})=>{
 const listeners={};window.walletCalls=[];window.currentAddress=address;
 window.ethereum={on:(k,f)=>(listeners[k]??=[]).push(f),removeListener:(k,f)=>{listeners[k]=(listeners[k]??[]).filter(x=>x!==f);},request:async({method})=>{window.walletCalls.push(method);if(['eth_accounts','eth_requestAccounts'].includes(method))return [window.currentAddress];if(method==='eth_chainId')return '0x1863d';throw Error('Positions must not sign: '+method);}};
 window.changeWallet=()=>{window.currentAddress=other;for(const f of listeners.accountsChanged??[])f([other]);};
 window.disconnectWallet=()=>{for(const f of listeners.disconnect??[])f();};
 const RealSocket=window.WebSocket;window.sockets=[];window.WebSocket=class{
  constructor(url,protocols){if(!String(url).includes('api.hyperliquid.xyz'))return new RealSocket(url,protocols);this.url=url;this.readyState=1;this.sent=[];window.sockets.push(this);setTimeout(()=>this.onopen?.(),0);}
  send(s){const message=JSON.parse(s);this.sent.push(message);if(message.method==='subscribe'&&message.subscription.type==='activeAssetCtx')this.emit('activeAssetCtx',{coin:message.subscription.coin,ctx:message.subscription.coin==='BTC'?{markPx:'61000',oraclePx:'62000',funding:'0.00001'}:{markPx:'60723',midPx:'60723'}});}
  emit(channel,data){this.onmessage?.({data:JSON.stringify({channel,data})});}close(){this.closed=true;}
 };
},{address,other});
try{
 const url=process.env.TEST_URL||'http://127.0.0.1:18957/';await page.goto(url+'#positions');
 await expect(page.getByRole('heading',{name:'Track the hedge. See the earnings.'})).toBeVisible();check(requests===0,'no wallet data fetched before connection');
 await page.getByRole('button',{name:'Connect Browser wallet'}).click();await expect(page.getByRole('article',{name:'BTC position'})).toContainText('Spot only');
 const card=page.getByRole('article',{name:'BTC position'});await expect(card).toContainText('No perpetual position open');await expect(card).toContainText('$10.32');check(await page.getByText('No funding payments in the last 30 days.').count()===1,'empty ledger does not invent funding');
 await expect(card).toContainText('0.001%');check((await page.evaluate(()=>window.walletCalls)).every(x=>['eth_accounts','eth_requestAccounts'].includes(x)),'position view requests no signatures or chain switches');
 await page.getByRole('button',{name:'Live trading',exact:true}).click();await expect(page.getByRole('button',{name:'Disconnect',exact:true})).toBeVisible();check(await page.getByRole('button',{name:'Connect Browser wallet'}).count()===0,'connection survives Positions to trading');
 await page.getByRole('button',{name:'Positions',exact:true}).click();await expect(card).toContainText('Spot only');check(await page.getByRole('button',{name:'Connect Browser wallet'}).count()===0,'connection survives trading to Positions');
 mode='hedged';await page.getByRole('button',{name:'Refresh positions'}).click();await expect(card.locator('.position-state')).toHaveText('Hedged');await expect(card).toContainText('Your position receives at this rate');
 // Market ticks change projected income and price P&L, never settled earnings.
 await page.evaluate(()=>{window.sockets.at(-1).emit('activeAssetCtx',{coin:'BTC',ctx:{markPx:'62000',oraclePx:'63000',funding:'-0.00002'}});});
 await expect(card).toContainText('Your position pays at this rate');await expect(card).toContainText('-0.002%');check(await page.getByText('No funding payments in the last 30 days.').count()===1,'rate tick does not create earnings');
 ledger=[{id:'one',time:Date.now()-3600000,coin:'BTC',usdc:.00012345,rate:.00001,size:-.00017,hash:null}];
 await page.getByRole('button',{name:'Refresh positions'}).click();await expect(page.getByRole('table',{name:'Settled funding payments'})).toContainText('$0.00012345');check(await page.locator('.positions-chart svg').count()===1,'settled cumulative chart appears');
 const before=requests;ledger.push({id:'two',time:Date.now()-1000,coin:'BTC',usdc:-.00002345,rate:-.00001,size:-.00017,hash:null});
 await page.evaluate(({address})=>window.sockets.at(-1).emit('userFundings',{user:address,isSnapshot:false,fundings:[]}),{address});
 await expect.poll(()=>requests,{timeout:15000}).toBeGreaterThan(before);await expect(page.getByRole('table',{name:'Settled funding payments'})).toContainText('-$0.00002345');checks++;
 fail=true;await page.getByRole('button',{name:'Refresh positions'}).click();await expect(page.getByRole('alert')).toContainText('Showing the last successful snapshot');await expect(card).toBeVisible();checks++;fail=false;
 for(const width of [320,390,768,1440,2560]){await page.setViewportSize({width,height:1100});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'positions fit width '+width);}
 await page.setViewportSize({width:1440,height:1100});await page.screenshot({path:'/tmp/hedged-positions-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:1000});await page.screenshot({path:'/tmp/hedged-positions-mobile.png',fullPage:true});
 // A wallet change clears the previous snapshot and closes its subscriptions.
 await page.evaluate(()=>window.changeWallet());await expect(page.locator('.positions-wallet code')).toHaveText(other);await expect(page.getByRole('heading',{name:'No active positions',exact:true})).toBeVisible();await expect(card).toHaveCount(0);await expect.poll(()=>page.evaluate(({address})=>window.sockets.filter(s=>s.sent.some(m=>m.subscription?.user===address)).every(s=>s.closed),{address})).toBe(true);check(await page.getByRole('table',{name:'Settled funding payments'}).count()===0,'old wallet payments removed');
 await page.evaluate(()=>window.disconnectWallet());await expect(page.getByRole('button',{name:'Connect Browser wallet'})).toBeVisible();check(await page.locator('.positions-stats').count()===0,'disconnect removes wallet data');
 // An old in-flight response cannot replace a newer wallet snapshot.
 await page.reload();holdFirst=true;const oldRequestCount=requests;await page.getByRole('button',{name:'Positions',exact:true}).click();await page.getByRole('button',{name:'Connect Browser wallet'}).click();await expect.poll(()=>requests).toBeGreaterThan(oldRequestCount);await page.evaluate(()=>window.changeWallet());await expect(page.getByRole('heading',{name:'No active positions',exact:true})).toBeVisible();await page.waitForTimeout(1700);await expect(card).toHaveCount(0);check(await page.locator('.positions-wallet code').innerText()===other,'late old-wallet response discarded');
 check(errors.length===0,errors.join('\n'));check((await page.evaluate(()=>window.walletCalls)).every(x=>['eth_accounts','eth_requestAccounts'].includes(x)),'no signing methods used');
 console.log(`${checks} Positions browser checks passed; wallet sharing, live rates, settled earnings, failures and responsive layouts verified; no real transactions.`);
}catch(e){console.log((await page.locator('body').innerText()).slice(-8000));throw e;}finally{await browser.close();}
