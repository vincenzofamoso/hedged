export function documentationResponse(request,assets){
 const u=new URL(request.url),path=u.pathname;if(path!=='/docs'&&!path.startsWith('/docs/'))return null;
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{allow:'GET, HEAD'}});
 if(!path.endsWith('/')&&assets[path+'/index.html'])return new Response(null,{status:308,headers:{location:'./'+path.split('/').at(-1)+'/'+u.search}});
 const entry=assets[path.endsWith('/')?path+'index.html':path];
 if(!entry)return new Response('Documentation page not found',{status:404,headers:{'content-type':'text/plain;charset=utf-8','cache-control':'no-store'}});
 return new Response(request.method==='HEAD'?null:entry.body,{headers:{'content-type':entry.type+';charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','content-security-policy':"default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self'; img-src 'self'; connect-src 'self' https://cloudflareinsights.com/cdn-cgi/rum; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://web.telegram.org https://*.telegram.org"}});
}
