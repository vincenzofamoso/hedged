import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:'/home/ops/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'}),page=await browser.newPage();
let beaconCalls=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/**',r=>r.fulfill({json:{markets:[]}}));
await page.route('https://static.cloudflareinsights.com/**',r=>r.fulfill({contentType:'application/javascript',body:"window.testCfBeaconLoaded=true;navigator.sendBeacon('https://cloudflareinsights.com/cdn-cgi/rum','test');"}));
await page.route('https://cloudflareinsights.com/cdn-cgi/rum',r=>{beaconCalls++;return r.fulfill({status:204});});
try{
 const response=await page.goto(process.env.TEST_URL||'http://127.0.0.1:18957/equic/'),csp=response.headers()['content-security-policy'];
 assert.ok(csp.includes("script-src 'self' https://telegram.org https://static.cloudflareinsights.com;"));assert.ok(csp.includes('https://cloudflareinsights.com/cdn-cgi/rum;'));assert.ok(csp.includes("object-src 'none'"));assert.ok(csp.includes("base-uri 'self'"));assert.ok(csp.includes("frame-ancestors 'self'"));assert.ok(!csp.includes("'unsafe-eval'"));assert.ok(!/script-src[^;]*(\*|'unsafe-inline')/.test(csp));
 await page.addScriptTag({url:'https://static.cloudflareinsights.com/beacon.min.js/test-version'});await expect.poll(()=>page.evaluate(()=>window.testCfBeaconLoaded)).toBe(true);await expect.poll(()=>beaconCalls).toBe(1);assert.equal(errors.length,0);console.log('10 CSP browser checks passed; Cloudflare script and beacon allowed; existing script/frame protections retained.');
}finally{await browser.close();}
