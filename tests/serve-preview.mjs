// Local test backend only. Its funding history is a synthetic fixture in a
// disposable database. No credentials, collector, Telegram bot or trading worker.
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeServer} from '../deploy/node-server.mjs';
import worker from '../dist/server/index.js';
import {createRuntime} from '../dist/runtime.mjs';
import {ASSETS} from '../src/registry.mjs';
if(process.env.NODE_ENV==='production')throw Error('Fixture preview must never run in production');
delete process.env.CREDENTIALS_DIRECTORY;
process.env.HEDGED_AUTOTRADE_VALIDATED='0';process.env.HEDGED_BOT_POLL='0';
const stateDir=await mkdtemp(join(tmpdir(),'hedged-fixture-preview-'));
const runtime=createRuntime({stateDir,collector:false}),hour=3600000,end=Math.floor(Date.now()/hour)*hour;
for(const a of ASSETS)runtime.funding.insert(a.id,Array.from({length:720},(_,i)=>({coin:a.coin,time:end-i*hour,fundingRate:(i%7-2)*.000001})));
const server=makeServer(worker,{basePath:'/equic',runtime});
server.listen(Number(process.env.PORT||18958),'127.0.0.1',()=>console.log('Fixture preview on loopback; synthetic funding history; all execution disabled.'));
let stopping=false;async function stop(){if(stopping)return;stopping=true;runtime.stop();server.close(async()=>{await rm(stateDir,{recursive:true,force:true});process.exit(0);});}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
