import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'}),base=process.env.TEST_URL||'http://127.0.0.1:18957/equic/';
let checks=0;
const context=await browser.newContext();
await context.route('**/api/**',route=>route.fulfill({json:{at:Date.now(),market:null,markets:[],history:[],records:[]}}));
try{
 const page=await context.newPage(),requested=[];page.on('request',r=>requested.push(r.url()));
 await page.goto(base,{waitUntil:'networkidle'});
 const initial=requested.filter(u=>/\/assets\/.*\.js/.test(u));
 assert(!initial.some(u=>/LiveDesk|PositionsDesk|FundingHistory|PremiumDesk|OpportunityScanner|EquicToken|privateKeyToAccount/.test(u)));checks++;
 assert.equal(initial.length,1);checks++;
 const entry=await page.request.get(initial[0]);assert((await entry.body()).length<350000,'initial JavaScript stays below the 350 KB budget');checks++;
 await page.getByRole('button',{name:'Positions',exact:true}).click();await expect(page.getByRole('heading',{name:'Your positions, in one place.'})).toBeVisible();
 assert(requested.some(u=>/PositionsDesk.*\.js/.test(u)));assert(!requested.some(u=>/LiveDesk.*\.js/.test(u)));checks+=2;
 // A delayed chunk keeps the shell available; an unavailable chunk has a recovery action.
 const failed=await context.newPage();let release;const blocked=new Promise(r=>release=r);
 await failed.route('**/assets/LiveDesk-*.js',async route=>{await blocked;await route.abort('failed');});
 await failed.goto(base);await failed.getByRole('button',{name:'Live trading',exact:true}).click();await expect(failed.getByRole('status')).toContainText('Loading view');await expect(failed.getByRole('navigation',{name:'Main navigation'})).toBeVisible();checks+=2;
 release();await expect(failed.getByRole('alert')).toContainText('This view could not load');await expect(failed.getByRole('button',{name:'Reload page',exact:true})).toBeVisible();checks+=2;
 await failed.getByRole('button',{name:'Markets',exact:true}).click();await expect(failed.getByRole('heading',{name:'Hedge the asset. Own your edge.',exact:true})).toBeVisible();checks++;
 console.log(`${checks} loading browser checks passed; secondary code deferred, shell preserved, chunk failure recoverable.`);
}finally{await browser.close();}
