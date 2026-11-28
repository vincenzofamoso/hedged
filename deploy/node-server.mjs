import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {realpathSync} from 'node:fs';
export function makeServer(worker,{basePath='/equic'}={}) {
 if(!/^\/[a-z0-9-]+$/.test(basePath))throw Error('Invalid base path');
 return http.createServer(async(req,res)=>{
  try {
   const u=new URL(req.url,'http://localhost');
   if(u.pathname===basePath){res.writeHead(308,{location:basePath+'/'+u.search});res.end();return;}
   if(!u.pathname.startsWith(basePath+'/')){res.writeHead(404);res.end('Not found');return;}
   u.pathname=u.pathname.slice(basePath.length);
   // Only GET/HEAD requests reach the read-only Worker; never read request bodies.
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{allow:'GET, HEAD'});res.end('Read-only research app');return;}
   const result=await worker.fetch(new Request(u,{method:req.method}));
   res.writeHead(result.status,Object.fromEntries(result.headers));
   res.end(req.method==='HEAD'?undefined:Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(502,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({error:'Request temporarily unavailable'}));}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
 const {default:worker}=await import('./server/index.js');
 const server=makeServer(worker,{basePath:process.env.BASE_PATH||'/equic'});
 server.requestTimeout=45000;server.headersTimeout=15000;
 server.listen(Number(process.env.PORT||18945),'127.0.0.1',()=>console.log(`Equity Carry production server listening on 127.0.0.1:${server.address().port}`));
 process.on('SIGTERM',()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),10000).unref();});
}
