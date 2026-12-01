import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {createDocumentationAssets} from './docs-generator.mjs';
const assets=await createDocumentationAssets();
for(const [path,entry] of Object.entries(assets)){const target=join('build/client',path);await mkdir(dirname(target),{recursive:true});await writeFile(target,entry.body);}
console.log(`Built ${Object.keys(assets).filter(p=>p.endsWith('/index.html')).length} Markdown documentation pages, search and raw Markdown exports.`);
