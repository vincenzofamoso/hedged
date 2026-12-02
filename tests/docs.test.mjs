import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDocumentationAssets,renderMarkdown} from '../scripts/docs-generator.mjs';
import {documentationResponse} from '../src/docs-routes.mjs';
import {pages} from '../docs/handbook/manifest.mjs';
const assets=await createDocumentationAssets();
test('all handbook pages have rendered routes, raw Markdown, a searchable index and GitBook contents',async()=>{
 assert.equal(pages.length,18);const summary=await readFile(new URL('../docs/handbook/SUMMARY.md',import.meta.url),'utf8');let words=0;
 for(const page of pages){const path='/docs/'+(page.slug?page.slug+'/':'')+'index.html',raw=assets['/docs/markdown/'+(page.slug||'introduction')+'.md'];
  assert(assets[path]);assert(raw.body.startsWith('# '+page.title+'\n'));assert(summary.includes(']('+page.file+')'));words+=raw.body.split(/\s+/).length;
  assert.equal((assets[path].body.match(/<h1\b/g)||[]).length,1);assert(assets[path].body.includes('aria-current="page"'));assert(assets[path].body.includes('https://hedged.cash/docs/'+(page.slug?page.slug+'/':'')));
 }
 assert(words>6000,'handbook provides detailed content rather than navigation-only stubs');
 const index=JSON.parse(assets['/docs/search-index.json'].body);assert.equal(index.length,18);assert(index.find(r=>r.slug==='troubleshooting').body.includes('entry precheck now reserves 1%'));
 assert(assets['/docs/llms-full.txt'].body.includes('# Open a hedge'));assert(assets['/docs/llms.txt'].body.includes('/docs/markdown/positions.md'));
});
test('documentation routes preserve query strings, support direct refresh and HEAD, and reject unknown paths or writes',async()=>{
 const response=path=>documentationResponse(new Request('https://test'+path),assets);
 assert.equal(response('/docs').status,308);assert.equal(response('/docs?x=1').headers.get('location'),'./docs/?x=1');
 assert.equal(response('/docs/open-a-hedge').headers.get('location'),'./open-a-hedge/');
 assert.equal(response('/docs/').status,200);assert.equal(response('/docs/open-a-hedge/').status,200);assert.equal(response('/docs/open-a-hedge/index.html').status,200);
 assert.equal(response('/docs/not-a-page/').status,404);assert.equal(response('/docs/../../private'),null);
 const head=documentationResponse(new Request('https://test/docs/positions/',{method:'HEAD'}),assets);assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal(documentationResponse(new Request('https://test/docs/',{method:'POST'}),assets).status,405);assert.equal(response('/not-docs'),null);
 assert.match(response('/docs/markdown/positions.md').headers.get('content-type'),/text\/markdown/);
 assert.match(response('/docs/search-index.json').headers.get('content-type'),/application\/json/);
});
test('Markdown rendering rejects missing pages and sections, escapes HTML and blocks executable links',()=>{
 const page=pages[0],r=renderMarkdown('# Introduction\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n## Repeated\n\n## Repeated\n\n[Read](funding.md#source-confirmation-versus-settlement)\n',page);
 assert(!r.html.includes('<script>'));assert(!r.html.includes('href="javascript:'));assert(r.html.includes('&lt;script&gt;'));assert(r.ids.has('repeated'));assert(r.ids.has('repeated-1'));assert(r.html.includes('./funding/#source-confirmation-versus-settlement'));
 assert.throws(()=>renderMarkdown('[Missing](missing.md)',page),/Unknown documentation link/);
 assert(!renderMarkdown('[Unsafe](data:text/html,abc)',page).html.includes('href="data:'));
 assert.throws(()=>renderMarkdown('[Insecure](http://example.com)',page),/Unknown documentation link/);
});
test('docs render full articles and retain the existing Cloudflare beacon allowlist without wallet-provider access',()=>{
 const r=documentationResponse(new Request('https://test/docs/open-a-hedge/'),assets),html=assets['/docs/open-a-hedge/index.html'].body;
 assert(html.includes('Set isolated 1× leverage'));assert(html.includes('known fee-and-rounding limitation'));assert(html.includes('does not mean a short has opened'));
 assert(html.includes('id="submit-the-matching-short"'));assert(html.includes('href="#submit-the-matching-short"'));
 const csp=r.headers.get('content-security-policy');assert(csp.includes("script-src 'self' https://static.cloudflareinsights.com;"));assert(csp.includes("connect-src 'self' https://cloudflareinsights.com/cdn-cgi/rum;"));assert(!csp.includes('unsafe-inline'));assert(!csp.includes('api.hyperliquid'));
 assert(!html.includes('eth_requestAccounts'));assert(!html.includes('telegram.org/js'));
});
