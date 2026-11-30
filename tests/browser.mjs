import {chromium,expect} from '@playwright/test';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {ASSETS} from '../src/registry.mjs';
const installed='/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome';
const browser=await chromium.launch({headless:true,...(existsSync(installed)?{executablePath:installed}:{})});
const base=process.env.TEST_URL||'http://127.0.0.1:4178';const errors=[];let assertions=0;
const fake=()=>{const now=Date.now();const market={...ASSETS[0],bridgeVerified:true,available:true,spot:{price:148,liquidity:10000,at:now,pair:'0x123',url:'https://dexscreener.com/elysium/0x123'},perp:{mark:148,funding:.00001,maxLeverage:10,szDecimals:3,at:now},multiplier:{value:1.0017,valid:true,at:now}};return {at:now,market,book:{time:now,levels:[[{px:'147.99',sz:'100'}],[{px:'148.01',sz:'100'}]]},history:Array.from({length:168},(_,i)=>({time:Math.floor(now/3600000)*3600000-(167-i)*3600000,fundingRate:(i%10-2)*.000001}))};};
const ctx=await browser.newContext({viewport:{width:1440,height:1100}});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/**',route=>{const u=new URL(route.request().url());u.pathname=u.pathname.replace(/^\/equic(?=\/)/,'');const d=fake();if(u.pathname==='/api/markets')return route.fulfill({json:{at:Date.now(),markets:ASSETS.map(a=>({...d.market,...a}))}});if(u.pathname==='/api/detail'){const a=ASSETS.find(a=>a.id===u.searchParams.get('asset'));return route.fulfill({json:{...d,market:{...d.market,...a}}});}return route.fulfill({json:{records:[]}});});
await page.goto(base);await expect(page.locator('.projection .net-row strong')).not.toHaveText('—');assertions++;
// Interactive data views must reflect the selected window and planner assumptions.
await page.getByRole('button',{name:'Heatmap',exact:true}).click();await expect(page.locator('.heat-cell')).toHaveCount(168);assertions++;
await page.getByRole('button',{name:'24H',exact:true}).click();await expect(page.locator('.heat-cell')).toHaveCount(24);assertions++;
await page.locator('.heat-cell').last().focus();await page.keyboard.press('ArrowLeft');await expect(page.locator('.heat-cell').nth(22)).toBeFocused();assertions++;
await page.getByRole('button',{name:'7D',exact:true}).click();await expect(page.locator('.heat-cell')).toHaveCount(168);
await page.getByLabel('Inspect hour').focus();await page.keyboard.press('Home');await expect(page.getByLabel('Inspect hour')).toHaveValue('0');assertions++;
await page.getByRole('button',{name:'Chart',exact:true}).click();await expect(page.locator('.interactive-chart')).toBeVisible();assertions++;
const number=text=>Number(text.replace(/[^0-9.-]/g,''));
const projected=number(await page.locator('.projection .net-row strong').innerText());
const current=number(await page.locator('.scenario-result strong').innerText());if(current!==projected)throw Error('Scenario and planner differ');assertions++;
await page.getByRole('button',{name:'Zero funding',exact:true}).click();const zero=number(await page.locator('.scenario-result strong').innerText());if(!(zero<current))throw Error('Zero funding scenario incorrect');assertions++;
await page.getByRole('button',{name:'Rate reverses',exact:true}).click();const reversed=number(await page.locator('.scenario-result strong').innerText());if(!(reversed<zero))throw Error('Reversed funding scenario incorrect');assertions++;
await page.getByRole('button',{name:'Current rate',exact:true}).click();
// Full hedge scenarios separate risk reduction from additive profit.
await page.getByRole('button',{name:'Spot −10%',exact:true}).click();
await expect(page.locator('.hedge-components').getByText('Spot P&L',{exact:true})).toBeVisible();assertions++;
const parts=await page.locator('.hedge-components b').allTextContents();if(!(number(parts[0])<0&&number(parts[1])>0))throw Error('Falling stock should have a losing stock leg and winning short');assertions++;
if(!(number(await page.locator('.hedge-comparison b').nth(1).innerText())>0))throw Error('Downside hedge comparison missing');assertions++;
await page.getByRole('button',{name:'Flat spot',exact:true}).click();await page.getByRole('button',{name:'Gap closes',exact:true}).click();
if(!(number(await page.locator('.hedge-comparison b').nth(2).innerText())>0))throw Error('Positive basis convergence should show gain');assertions++;
await page.getByLabel('Inspect scenario day').fill('0');if(Math.abs(number(await page.locator('.scenario-result strong').innerText())+number(await page.locator('.cost-title strong').innerText()))>.01)throw Error('No convergence earned at day zero');assertions++;
await page.getByRole('button',{name:'Gap unchanged',exact:true}).click();if(number(await page.locator('.scenario-result strong').innerText())!==current)throw Error('Reset scenario must match unchanged baseline');assertions++;
await expect(page.locator('.carry-chart polyline')).toHaveCount(1);assertions++;await expect(page.getByLabel('Profitability summary')).toContainText('Additional income to break even');assertions++;await expect(page.locator('.profit-thresholds')).toContainText('Average hourly funding needed');assertions++;await page.getByRole('button',{name:'Show hedge legs',exact:true}).click();await expect(page.locator('.carry-chart polyline')).toHaveCount(3);assertions++;await page.getByRole('button',{name:'Net profit',exact:true}).click();await expect(page.locator('.carry-chart polyline')).toHaveCount(1);assertions++;
await page.getByLabel('Perpetual premium change in percentage points').fill('-10');await expect(page.getByLabel('Profitability summary')).toContainText('Positive scenario');assertions++;
if(!(number(await page.locator('.scenario-result strong').innerText())>0))throw Error('Profitable hypothetical should show positive net');assertions++;
if(number(await page.locator('.projection .net-row strong').innerText())!==projected)throw Error('Scenario must not silently change the planner baseline');assertions++;
await page.getByRole('button',{name:'Gap unchanged',exact:true}).click();
await page.getByLabel('Spot allocation',{exact:true}).fill('50');await expect(page.locator('.allocation-orbit svg')).toHaveAttribute('aria-label',/50% spot allocation/);assertions++;
await page.getByLabel('Spot allocation',{exact:true}).fill('65');
await page.getByRole('button',{name:'Research SPY'}).click();await expect(page.locator('.hedge-notice')).toBeVisible();assertions++;
await page.getByRole('button',{name:'Research NVDA'}).click();
await page.getByLabel('MODEL CAPITAL').fill('10000');await expect(page.locator('.hedge-notice').filter({hasText:'fails entry checks'})).toBeVisible();assertions++;
await page.getByLabel('MODEL CAPITAL').fill('100');
// Retired portfolio controls must stay absent, including for browsers with old saved data.
await page.evaluate(()=>localStorage.setItem('equity-carry.portfolio.v1','legacy-backup'));
await page.reload();await expect(page.getByRole('button',{name:/paper|portfolio/i})).toHaveCount(0);assertions++;
await expect(page.getByText('Your saved portfolio could not be read.',{exact:false})).toHaveCount(0);assertions++;
if(await page.evaluate(()=>localStorage.getItem('equity-carry.portfolio.v1'))!=='legacy-backup')throw Error('Retired browser data was modified');assertions++;
await expect(page.getByRole('navigation',{name:'Main navigation'}).getByRole('button')).toHaveCount(6);assertions++;
await page.getByRole('button',{name:'Go to live trading',exact:true}).click();await expect(page.getByRole('heading',{name:'From research to execution.'})).toBeVisible();assertions++;
await page.getByRole('button',{name:'Method & sources'}).click();await expect(page.getByRole('heading',{name:'A hedge is not a guarantee.'})).toBeVisible();assertions++;
for(const width of [320,390,768,1024,1440,1920]){await page.setViewportSize({width,height:1000});for(const nav of ['Markets','Live trading','Scanner','HEDGED','Method & sources']){await page.getByRole('button',{name:nav,exact:true}).click();const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);if(overflow)throw Error(`Page overflow at ${width}, ${nav}`);assertions++;}}
await page.setViewportSize({width:1440,height:1100});await page.getByRole('button',{name:'Markets',exact:true}).click();await page.screenshot({path:'/tmp/equity-fixture-desktop.png',fullPage:true});
await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/equity-fixture-mobile.png',fullPage:true});
if(errors.length)throw Error(errors.join('\n'));await ctx.close();
// Actual upstream data smoke, kept separate from deterministic UI fixtures.
const live=await browser.newPage({viewport:{width:1440,height:1100}});live.on('pageerror',e=>errors.push(e.message));await live.goto(base);await expect(live.locator('.projection .net-row strong')).not.toHaveText('—',{timeout:45000});await expect(live.getByRole('button',{name:/paper|portfolio/i})).toHaveCount(0);await live.screenshot({path:'/tmp/equity-live-desktop.png',fullPage:true});assertions++;
await live.setViewportSize({width:390,height:844});await live.screenshot({path:'/tmp/equity-live-mobile.png',fullPage:true});
console.log(`${assertions} browser checks passed; fixture flows and live NVDA feed verified.`);await browser.close();
