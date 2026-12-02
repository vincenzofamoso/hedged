import {ASSETS,MATCHED_ASSETS} from './registry.mjs';
import {signingRequest} from './signing-request.mjs';
const pages=new Set(['markets','live','positions','scanner','history','token','method']);
export function workspaceRoute(page='markets',asset='NVDA'){
 page=pages.has(page)?page:'markets';
 asset=(page==='live'?MATCHED_ASSETS:ASSETS).some(a=>a.id===asset)?asset:'NVDA';
 return {page,asset,funding:null};
}
export function routeFromHash(hash=''){
 const funding=signingRequest(hash);
 if(funding)return {...workspaceRoute('live',funding.asset),funding};
 const [page,query='']=hash.replace(/^#/,'').split('?');
 return workspaceRoute(page,new URLSearchParams(query).get('asset')??'NVDA');
}
export function routeHash(page,asset){const route=workspaceRoute(page,asset);return `#${route.page}?asset=${encodeURIComponent(route.asset)}`;}
