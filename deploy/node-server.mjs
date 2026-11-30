import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {realpathSync} from 'node:fs';
const serverPort=req=>req.socket.localPort;
export function makeServer(worker,{basePath='/equic',runtime=null}={}) {
 if(!/^\/[a-z0-9-]+$/.test(basePath))throw Error('Invalid base path');
 return http.createServer(async(req,res)=>{
  try {
   const u=new URL(req.url,'http://localhost');
   if(u.pathname===basePath){res.writeHead(308,{location:basePath+'/'+u.search});res.end();return;}
   if(!u.pathname.startsWith(basePath+'/')){res.writeHead(404);res.end('Not found');return;}
   u.pathname=u.pathname.slice(basePath.length);
   const premium=u.pathname.startsWith('/api/premium/');
   if(!['GET','HEAD'].includes(req.method)&&!(premium&&runtime&&req.method==='POST')){res.writeHead(405,{allow:'GET, HEAD'});res.end('Method not allowed');return;}
   let body;
   if(req.method==='POST'){
    if(req.headers.origin!=='https://hedged.cash'&&req.headers.origin!=='http://127.0.0.1:'+serverPort(req)){res.writeHead(403);res.end('Origin rejected');return;}
    if(!String(req.headers['content-type']).startsWith('application/json')){res.writeHead(415);res.end('JSON required');return;}
    let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384){res.writeHead(413);res.end('Request too large');return;}chunks.push(chunk);}body=Buffer.concat(chunks);
   }
   const request=new Request(u,{method:req.method,headers:req.headers,...(body?{body}:{} )});
   const result=(await runtime?.fetch(request))??await worker.fetch(request);
   res.writeHead(result.status,Object.fromEntries(result.headers));
   res.end(req.method==='HEAD'?undefined:Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(502,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error:'Request temporarily unavailable'}));}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
 const {default:worker}=await import('./server/index.js');
 const runtime=process.env.HEDGED_STATE_DIR ? (await import('./runtime.mjs')).createRuntime({stateDir:process.env.HEDGED_STATE_DIR}) : null;
 const server=makeServer(worker,{basePath:process.env.BASE_PATH||'/equic',runtime});
 server.requestTimeout=45000;server.headersTimeout=15000;
 server.listen(Number(process.env.PORT||18945),'127.0.0.1',()=>console.log(`HEDGED production server listening on 127.0.0.1:${server.address().port}`));
 process.on('SIGTERM',()=>{runtime?.stop();server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),10000).unref();});
}
