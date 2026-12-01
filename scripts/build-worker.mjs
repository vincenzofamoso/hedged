import {build} from 'esbuild';
import {readFile,readdir,mkdir,writeFile,copyFile,rm} from 'node:fs/promises';
import path from 'node:path';
await mkdir('build',{recursive:true});
const assets={};
async function walk(dir){for(const ent of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,ent.name);if(ent.isDirectory())await walk(p);else{const ext=path.extname(p);const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.md':'text/markdown','.json':'application/json','.txt':'text/plain'}[ext];if(!type)throw Error(`Unsupported embedded asset ${p}`);assets['/'+path.relative('build/client',p)]={body:await readFile(p,['.png','.webp'].includes(ext)?'base64':'utf8'),type,binary:['.png','.webp'].includes(ext)};}}}
await walk('build/client');
await writeFile('build/assets.mjs',`export default ${JSON.stringify(assets)};`);
await rm('dist',{recursive:true,force:true});await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
await build({entryPoints:['worker/index.mjs'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'none'});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Worker bundle and hosting manifest built.');

await copyFile('deploy/node-server.mjs','dist/node-server.mjs');
await writeFile('dist/package.json',JSON.stringify({type:'module',private:true}));

await build({entryPoints:['server/runtime.mjs'],outfile:'dist/runtime.mjs',bundle:true,format:'esm',platform:'node',target:'node22'});
