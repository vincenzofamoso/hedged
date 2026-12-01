import MarkdownIt from 'markdown-it';
import {readFile} from 'node:fs/promises';
import {sections,pages,reviewed} from '../docs/handbook/manifest.mjs';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const headingId=s=>String(s).normalize('NFKD').toLowerCase().replace(/[^a-z0-9\s-]/g,'').trim().replace(/[\s-]+/g,'-')||'section';
export function renderMarkdown(source,page){
 const md=new MarkdownIt({html:false,linkify:false,typographer:false});const tokens=md.parse(source,{}),headings=[],ids=new Set(),links=[];
 for(let i=0;i<tokens.length;i++){
  const token=tokens[i];
  if(token.type==='heading_open'){
   const title=tokens[i+1].children?.filter(t=>['text','code_inline'].includes(t.type)).map(t=>t.content).join('')||tokens[i+1].content;
   let id=headingId(title),suffix=1;while(ids.has(id))id=headingId(title)+'-'+suffix++;ids.add(id);token.attrSet('id',id);tokens[i+2].meta={id,title};
   if(['h2','h3'].includes(token.tag))headings.push({id,title,level:Number(token.tag[1])});
  }
  for(const child of token.children??[]){
   if(child.type==='image')throw Error(`Documentation images must use approved site assets: ${page.file}`);
   if(child.type!=='link_open')continue;
   const href=child.attrGet('href');links.push(href);
   if(/^https:\/\//.test(href)){child.attrSet('target','_blank');child.attrSet('rel','noopener noreferrer');}
   else if(href?.startsWith('#')||/^\.\.\/\.\.\/(?:#.*)?$/.test(href)){}
   else {
    const [file,anchor]=String(href).split('#');const target=pages.find(p=>p.file===file);
    if(!target)throw Error(`Unknown documentation link ${href} in ${page.file}`);
    child.attrSet('href',(page.slug?'../':'./')+(target.slug?target.slug+'/':'')+(anchor?'#'+anchor:''));
   }
  }
 }
 const defaultClose=md.renderer.rules.heading_close;
 md.renderer.rules.heading_close=(tokens,i,options,env,self)=>{
  const token=tokens[i],anchor=token.tag==='h1'?'':`<a class="heading-link" href="#${token.meta.id}" aria-label="Link to ${escape(token.meta.title)}">#</a>`;
  return anchor+(defaultClose?defaultClose(tokens,i,options,env,self):self.renderToken(tokens,i,options));
 };
 return {html:md.renderer.render(tokens,md.options,{}),headings,ids,links,plain:tokens.filter(t=>t.type==='inline'||t.type==='fence').map(t=>t.content).join('\n')};
}
function nav(page,root){return sections.map(section=>`<section><h2>${escape(section.title)}</h2>${section.pages.map(p=>`<a href="${root}${p.slug?p.slug+'/':''}"${p.slug===page.slug?' aria-current="page"':''}>${escape(p.title)}</a>`).join('')}</section>`).join('');}
function toc(headings){return headings.map(h=>`<a class="toc-level-${h.level}" href="#${h.id}">${escape(h.title)}</a>`).join('');}
export function documentHtml(page,rendered,source){
 const root=page.slug?'../':'./',index=pages.findIndex(p=>p.slug===page.slug),previous=pages[index-1],next=pages[index+1],raw=`${root}markdown/${page.slug||'introduction'}.md`,minutes=Math.max(1,Math.ceil(source.split(/\s+/).length/220));
 const pagination=(p,label)=>p?`<a class="docs-pagination-link" href="${root}${p.slug?p.slug+'/':''}"><span>${label}</span><strong>${escape(p.title)}</strong></a>`:'<span></span>';
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>${escape(page.title)} | HEDGED Docs</title><meta name="description" content="${escape(page.description)}"><link rel="canonical" href="https://hedged.cash/docs/${page.slug?page.slug+'/':''}"><meta property="og:title" content="${escape(page.title)} | HEDGED Docs"><meta property="og:description" content="${escape(page.description)}"><link rel="icon" href="${root}../brand/favicon.png"><link rel="stylesheet" href="${root}assets/docs.css"><script src="${root}assets/docs.js" defer></script></head>
<body data-docs-root="${root}" data-markdown="${raw}"><a class="skip-link" href="#article">Skip to article</a>
<header class="docs-header"><a class="docs-brand" href="${root}" aria-label="HEDGED documentation home"><img src="${root}../brand/hedged-mark.png" width="32" height="32" alt=""><strong>hedged</strong><span>Docs</span></a><div class="docs-header-actions"><button class="docs-search-button" type="button" data-open-search aria-label="Search documentation"><span>Search documentation</span><kbd>Ctrl K</kbd></button><button class="docs-theme" type="button" data-toggle-theme aria-label="Switch color theme">Theme</button><a class="docs-open-app" href="${root}../">Open app</a></div></header>
<div class="docs-layout"><aside class="docs-sidebar"><nav aria-label="Documentation navigation">${nav(page,root)}</nav><a class="docs-sidebar-source" href="https://github.com/vincenzofamoso/hedged/tree/main/docs/handbook" target="_blank" rel="noopener noreferrer">Markdown on GitHub</a></aside>
<div class="docs-content"><details class="docs-mobile-nav"><summary>Browse documentation</summary><nav aria-label="Mobile documentation navigation">${nav(page,root)}</nav></details>
<div class="docs-page-meta"><span>${escape(page.section)}</span><span>${minutes} min read</span></div><div class="docs-article-actions"><button type="button" data-copy-markdown>Copy Markdown</button><a href="${raw}" download="${page.slug||'introduction'}.md">View Markdown</a><span class="docs-copy-status" role="status" aria-live="polite"></span></div>
<article class="docs-article" id="article" tabindex="-1">${rendered.html}</article>
<div class="docs-review"><span>Reviewed ${reviewed}</span><a href="https://github.com/vincenzofamoso/hedged/blob/main/docs/handbook/${page.file}" target="_blank" rel="noopener noreferrer">Edit this page on GitHub</a></div><nav class="docs-pagination" aria-label="Adjacent pages">${pagination(previous,'Previous')}${pagination(next,'Next')}</nav>
<footer class="docs-footer"><span>HEDGED · Documentation</span><a href="${root}llms.txt">Documentation index</a><a href="${root}llms-full.txt" download>Download complete Markdown</a></footer></div>
<aside class="docs-toc"><span>ON THIS PAGE</span><nav aria-label="On this page">${toc(rendered.headings)}</nav><div><strong>Understand each step.</strong><p>Funding, setup and opening a position are separate actions.</p><a href="${root}open-a-hedge/">Read the execution guide</a></div></aside></div>
<dialog class="docs-search" aria-labelledby="docs-search-title"><div class="docs-search-top"><label id="docs-search-title" for="docs-query">Search the docs</label><button type="button" data-close-search aria-label="Close search">Close</button></div><input id="docs-query" type="search" placeholder="Search funding, fees, wallet setup…" autocomplete="off" aria-label="Search documentation text"><p class="docs-search-status" role="status" aria-live="polite">Type to search every guide.</p><ol class="docs-search-results"></ol><p class="docs-search-hint">Use Tab to move through results. Escape closes search.</p></dialog>
</body></html>`;
}
export async function createDocumentationAssets(){
 const assets={},documents=[];
 for(const page of pages){
  const source=await readFile(new URL('../docs/handbook/'+page.file,import.meta.url),'utf8');
  if(!source.startsWith('# '+page.title+'\n'))throw Error('Documentation title mismatch: '+page.file);
  const rendered=renderMarkdown(source,page);documents.push({page,source,rendered});
 }
 // A broken local section link fails the build rather than shipping a dead guide.
 for(const doc of documents)for(const href of doc.rendered.links){
  if(href.startsWith('https://')||href.startsWith('../../'))continue;
  const [file,anchor]=href.split('#'),target=file?documents.find(d=>d.page.file===file):doc;
  if(anchor&&!target?.rendered.ids.has(anchor))throw Error(`Unknown documentation heading ${href} in ${doc.page.file}`);
 }
 for(const {page,source,rendered} of documents){
  const path='/docs/'+(page.slug?page.slug+'/':'')+'index.html';assets[path]={body:documentHtml(page,rendered,source),type:'text/html'};
  assets['/docs/markdown/'+(page.slug||'introduction')+'.md']={body:source,type:'text/markdown'};
 }
 for(const file of ['docs.css','docs.js'])assets['/docs/assets/'+file]={body:await readFile(new URL('../docs/site/'+file,import.meta.url),'utf8'),type:file.endsWith('css')?'text/css':'text/javascript'};
 const search=documents.map(({page,rendered})=>({slug:page.slug,title:page.title,section:page.section,description:page.description,body:rendered.plain,headings:rendered.headings}));
 assets['/docs/search-index.json']={body:JSON.stringify(search),type:'application/json'};
 assets['/docs/llms.txt']={body:'# HEDGED documentation\n\nWallet-controlled spot/perpetual hedging: guides, reference and limitations.\n\n'+pages.map(p=>`- [${p.title}](https://hedged.cash/docs/markdown/${p.slug||'introduction'}.md): ${p.description}`).join('\n')+'\n',type:'text/plain'};
 assets['/docs/llms-full.txt']={body:documents.map(d=>`<!-- ${d.page.file} -->\n\n${d.source}`).join('\n\n---\n\n'),type:'text/plain'};
 return assets;
}
