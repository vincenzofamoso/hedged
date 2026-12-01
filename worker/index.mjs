import assets from '../build/assets.mjs';
import {api} from '../src/data.mjs';
import {documentationResponse} from '../src/docs-routes.mjs';
export default {async fetch(request){
 const docs=documentationResponse(request,assets);if(docs)return docs;
 const u=new URL(request.url);const res=await api(request);if(res)return res;
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const entry=assets[u.pathname]??(u.pathname==='/'?assets['/index.html']:null);
 if(!entry)return new Response('Not found',{status:404});
 return new Response(request.method==='HEAD'?null:entry.binary?Uint8Array.from(atob(entry.body),c=>c.charCodeAt(0)):entry.body,{headers:{'content-type':entry.type+(entry.binary?'':';charset=utf-8'),'cache-control':u.pathname.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=()','content-security-policy':"default-src 'self'; script-src 'self' https://telegram.org https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://rpc.elysium.kinetiq.xyz https://api.hyperliquid.xyz wss://api.hyperliquid.xyz https://cloudflareinsights.com/cdn-cgi/rum; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://web.telegram.org https://*.telegram.org"}});
}};
