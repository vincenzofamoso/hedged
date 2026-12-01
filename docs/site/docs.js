(() => {
 const root=new URL(document.body.dataset.docsRoot,location.href),dialog=document.querySelector('.docs-search'),input=document.querySelector('#docs-query'),results=document.querySelector('.docs-search-results'),status=document.querySelector('.docs-search-status');
 let index=null,pending=null;
 const normalize=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function theme(value){document.documentElement.dataset.theme=value;document.querySelector('[data-toggle-theme]').textContent=value==='light'?'Dark theme':'Light theme';}
 try{theme(localStorage.getItem('hedged.docs.theme')==='light'?'light':'dark');}catch{theme('dark');}
 document.querySelector('[data-toggle-theme]').addEventListener('click',()=>{const value=document.documentElement.dataset.theme==='light'?'dark':'light';theme(value);try{localStorage.setItem('hedged.docs.theme',value);}catch{}});
 async function load(){
  if(index)return index;if(pending)return pending;
  status.textContent='Loading documentation search…';
  pending=(async()=>{const response=await fetch(new URL('search-index.json',root),{cache:'no-cache'});if(!response.ok)throw Error('Search unavailable');const rows=await response.json();if(!Array.isArray(rows)||!rows.length||rows.some(r=>typeof r.title!=='string'||typeof r.body!=='string'||typeof r.slug!=='string'||!Array.isArray(r.headings)))throw Error('Invalid search index');
   index=rows.map(row=>({...row,search:normalize(row.title+' '+row.description+' '+row.body),titleSearch:normalize(row.title),headingsSearch:normalize(row.headings.map(h=>h.title).join(' '))}));return index;
  })().finally(()=>{pending=null;});return pending;
 }
 function search(){
  if(!index)return;results.replaceChildren();const query=normalize(input.value.trim()),terms=query.split(/\s+/).filter(Boolean).slice(0,8);
  if(!terms.length){status.textContent='Type to search all '+index.length+' guides.';return;}
  const matched=index.filter(row=>terms.every(term=>row.search.includes(term))).map(row=>({row,score:terms.reduce((score,term)=>score+(row.titleSearch.includes(term)?20:0)+(row.headingsSearch.includes(term)?8:0)+(normalize(row.description).includes(term)?4:0)+1,0)})).sort((a,b)=>b.score-a.score).slice(0,12);
  status.textContent=matched.length?matched.length+' matching guide'+(matched.length===1?'':'s')+'.':'No guides match this search. Try a market, error, or shorter phrase.';
  for(const {row} of matched){const item=document.createElement('li'),link=document.createElement('a'),title=document.createElement('strong'),section=document.createElement('span'),excerpt=document.createElement('p');
   const heading=row.headings.find(h=>terms.every(term=>normalize(h.title).includes(term)));link.href=new URL((row.slug?row.slug+'/':'')+(heading?'#'+heading.id:''),root).href;title.textContent=row.title;section.textContent=row.section;
   const position=normalize(row.body).indexOf(terms[0]),start=Math.max(0,position-65);excerpt.textContent=(start?'…':'')+row.body.slice(start,start+190).replace(/[#`*|]/g,'')+'…';link.append(title,section,excerpt);item.append(link);results.append(item);
  }
 }
 async function open(){if(!dialog.open)dialog.showModal();input.focus();try{await load();search();}catch{results.replaceChildren();status.textContent='Search could not load. Close and reopen to retry, or browse the navigation.';}}
 document.querySelector('[data-open-search]').addEventListener('click',open);document.querySelector('[data-close-search]').addEventListener('click',()=>dialog.close());input.addEventListener('input',search);
 input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('a')?.focus();}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialog.open){e.preventDefault();dialog.close();return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open();}});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 document.querySelector('[data-copy-markdown]').addEventListener('click',async e=>{
  const feedback=document.querySelector('.docs-copy-status');e.currentTarget.disabled=true;feedback.textContent='Preparing Markdown…';
  try{const response=await fetch(document.body.dataset.markdown,{cache:'no-cache'});if(!response.ok)throw Error('Markdown unavailable');const markdown=await response.text();await navigator.clipboard.writeText(markdown);feedback.textContent='Markdown copied.';}
  catch{feedback.textContent='Copy unavailable. Use View Markdown to save the page.';}
  finally{document.querySelector('[data-copy-markdown]').disabled=false;}
 });
 if('IntersectionObserver' in window){
  const links=[...document.querySelectorAll('.docs-toc a[href^="#"]')],observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){links.forEach(link=>{if(link.getAttribute('href')==='#'+entry.target.id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});}},{rootMargin:'-80px 0px -65% 0px'});
  document.querySelectorAll('.docs-article h2,.docs-article h3').forEach(heading=>observer.observe(heading));
 }
})();
