import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL??'http://127.0.0.1:18957/equic/';
const browser=await chromium.launch({executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome',headless:true,args:['--no-sandbox']});
let checks=0;
try{for(const width of [1440,390]){const context=await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(base);await page.getByRole('button',{name:'Funding history',exact:true}).click();await page.getByRole('heading',{name:'What did the rates actually pay?'}).waitFor();checks++;
await page.getByLabel('History market').selectOption('BTC');await page.getByLabel('History window').selectOption('7');await page.getByText(/hourly settlements ·/).waitFor();checks++;
assert.equal(await page.getByRole('img',{name:'Settled funding / hour · positive pays shorts',exact:true}).count(),1);checks++;
assert(await page.locator('body').innerText().then(t=>t.includes('not proof of achievable trading profit')));checks++;
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checks++;
const calculator=page.getByRole('region',{name:'1x hedge calculator'});await calculator.getByLabel('Hedge budget',{exact:true}).fill('1000');assert((await calculator.innerText()).includes('$100.00'));checks++;await calculator.getByLabel('Assumed hourly funding').fill('0');assert((await calculator.getByRole('status').innerText()).includes('Skip:'));checks++;await calculator.getByLabel('Hedge budget',{exact:true}).fill('-1');assert(await calculator.getByRole('alert').isVisible());checks++;await calculator.getByLabel('Hedge budget',{exact:true}).fill('1000');
const exportButton=page.getByRole('button',{name:'Export hourly CSV'});if(await exportButton.isEnabled()){const [d]=await Promise.all([page.waitForEvent('download'),exportButton.click()]);assert(d.suggestedFilename().includes('BTC'));checks++;}
await page.getByRole('button',{name:'HEDGED',exact:true}).click();await page.getByRole('heading',{name:'Stay hedged, on your terms.'}).waitFor();checks++;
await page.goto(base+'?premium=1');await page.getByRole('heading',{name:/Your capital.*Your limits/}).waitFor();await page.getByText(/automatic orders are disabled/).waitFor();checks++;
assert(await page.getByRole('button',{name:'Create encrypted wallet'}).isDisabled());checks++;
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));checks++;
assert.deepEqual(errors,[]);checks++;
await context.close();}
console.log(`${checks} funding and premium browser checks passed.`);
}finally{await browser.close();}
