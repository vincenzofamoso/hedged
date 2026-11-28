import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from '../deploy/node-server.mjs';
test('subpath adapter scopes requests, preserves queries, redirects and refuses mutations',async t=>{
 const seen=[];const server=makeServer({fetch:async r=>{seen.push(new URL(r.url));return new Response('ok',{'headers':{'content-type':'text/plain'}});}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const base=`http://127.0.0.1:${server.address().port}`;
 const redirect=await fetch(base+'/equic?x=1',{redirect:'manual'});assert.equal(redirect.status,308);assert.equal(redirect.headers.get('location'),'/equic/?x=1');
 const res=await fetch(base+'/equic/api/detail?asset=NVDA');assert.equal(await res.text(),'ok');assert.equal(seen[0].pathname,'/api/detail');assert.equal(seen[0].search,'?asset=NVDA');
 assert.equal((await fetch(base+'/api/health')).status,404);assert.equal((await fetch(base+'/equical')).status,404);
 assert.equal((await fetch(base+'/equic/api/health',{method:'POST'})).status,405);
 assert.equal(await(await fetch(base+'/equic/',{method:'HEAD'})).text(),'');
});
