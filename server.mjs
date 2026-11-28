import http from 'node:http';
import { createServer } from 'vite';
import { api } from './src/data.mjs';
const vite=await createServer({server:{middlewareMode:true},appType:'spa'});
http.createServer(async(req,res)=>{
 try {const result=await api(new Request(`http://localhost${req.url}`,{method:req.method}));if(result){res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());return;}vite.middlewares(req,res);}
 catch{res.writeHead(500);res.end('Request failed');}
}).listen(Number(process.env.PORT||4178),'127.0.0.1',()=>console.log('Equity Carry listening on http://127.0.0.1:4178'));
