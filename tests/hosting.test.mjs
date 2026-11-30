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
test('production process starts through the current-release symlink',async t=>{
 const {mkdtemp,mkdir,copyFile,writeFile,symlink,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {spawn}=await import('node:child_process');
 const dir=await mkdtemp(join(tmpdir(),'equic-release-test-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(join(dir,'release/server'),{recursive:true});
 await copyFile(new URL('../deploy/node-server.mjs',import.meta.url),join(dir,'release/node-server.mjs'));
 await writeFile(join(dir,'release/package.json'),'{"type":"module"}');
 await writeFile(join(dir,'release/server/index.js'),"export default {fetch:async()=>Response.json({ok:true})}");
 await symlink(join(dir,'release'),join(dir,'current'));
 const child=spawn(process.execPath,[join(dir,'current/node-server.mjs')],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill('SIGTERM'));
 const port=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Server did not start')),10000);child.stdout.on('data',b=>{const m=b.toString().match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timeout);resolve(Number(m[1]));}});child.on('exit',code=>{clearTimeout(timeout);reject(Error(`Server exited: ${code}`));});});
 assert.deepEqual(await(await fetch(`http://127.0.0.1:${port}/equic/api/health`)).json(),{ok:true});
});
test('premium mutation adapter rejects off-origin requests, large bodies and non-JSON',async t=>{
 let calls=0;const server=makeServer({fetch:async()=>new Response('static')},{runtime:{fetch:async()=>{calls++;return Response.json({ok:true});}}});server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});const base=`http://127.0.0.1:${server.address().port}`;
 const post=(headers,body='{}')=>fetch(base+'/equic/api/premium/action',{method:'POST',headers,body});
 assert.equal((await post({'origin':'https://evil.example','content-type':'application/json'})).status,403);
 assert.equal((await post({'origin':base,'content-type':'text/plain'})).status,415);
 assert.equal((await post({'origin':base,'content-type':'application/json'},'x'.repeat(17000))).status,413);
 assert.equal(calls,0);assert.equal((await post({'origin':base,'content-type':'application/json'})).status,200);assert.equal(calls,1);
});
