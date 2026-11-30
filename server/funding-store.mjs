import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,chmodSync} from 'node:fs';
import {dirname} from 'node:path';
import {ASSETS} from '../src/registry.mjs';
import {HOUR,historyWindow} from '../src/history-model.mjs';
export class FundingStore {
  constructor(filename,{fetcher=fetch,now=()=>Date.now(),backfillDays=365}={}) {
    if(filename!==':memory:'){mkdirSync(dirname(filename),{recursive:true,mode:0o700});}
    this.db=new DatabaseSync(filename); this.fetcher=fetcher; this.now=now; this.days=backfillDays; this.running=false; this.stopped=false; this.lastError=null;
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS funding (asset TEXT NOT NULL, time INTEGER NOT NULL, rate REAL NOT NULL, fetched_at INTEGER NOT NULL, PRIMARY KEY(asset,time));
      CREATE TABLE IF NOT EXISTS funding_sync (asset TEXT PRIMARY KEY, cursor INTEGER NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS funding_ranges (asset TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL, checked_at INTEGER NOT NULL, PRIMARY KEY(asset,start,end));`);
    if(filename!==':memory:')chmodSync(filename,0o600);
  }
  insert(asset,rows){
    const a=ASSETS.find(a=>a.id===asset); if(!a)throw Error('Unknown market');
    const q=this.db.prepare('INSERT INTO funding VALUES (?,?,?,?) ON CONFLICT(asset,time) DO UPDATE SET rate=excluded.rate,fetched_at=excluded.fetched_at');
    this.db.exec('BEGIN IMMEDIATE');
    try{for(const r of rows){if(r.coin!==a.coin||!Number.isSafeInteger(r.time)||r.time>this.now()||r.fundingRate===null||r.fundingRate===''||!Number.isFinite(Number(r.fundingRate)))throw Error('Malformed funding record');q.run(asset,r.time,Number(r.fundingRate),this.now());}this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}
  }
  read(asset,start,end){
    if(!ASSETS.some(a=>a.id===asset))throw Error('Unknown market');
    historyWindow(start,end,this.now());
    return this.db.prepare('SELECT (time / 3600000) * 3600000 AS time,rate AS fundingRate FROM funding WHERE asset=? AND (time / 3600000) * 3600000>? AND (time / 3600000) * 3600000<=? ORDER BY time').all(asset,start,end);
  }
  status(){return {persistent:true,settlementHours:1,backfillDays:this.days,syncing:this.running,lastError:this.lastError,markets:this.db.prepare('SELECT asset,count(*) AS records,min(time) AS first,max(time) AS last,max(fetched_at) AS checkedAt FROM funding GROUP BY asset').all()};}
  async page(a,start,end){
    let r;
    for(let attempt=0;attempt<5;attempt++){
    r=await this.fetcher('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'fundingHistory',coin:a.coin,startTime:start,endTime:end}),signal:AbortSignal.timeout(14000)});
    if(r.ok)break;
    if(![429,500,502,503,504].includes(r.status)||attempt===4)throw Error(`Funding provider unavailable (${r.status})`);
    await new Promise(resolve=>setTimeout(resolve,Math.min(30000,Number(r.headers?.get('retry-after')||0)*1000||2000*2**attempt)));
    }
    await new Promise(resolve=>setTimeout(resolve,150));
    const rows=await r.json();if(!Array.isArray(rows))throw Error('Malformed funding response');
    if(rows.some(r=>r.time<start||r.time>end))throw Error('Funding response outside requested window');
    this.insert(a.id,rows);return rows;
  }
  async syncMarket(a,start,end,{maxPages=20,checkpoint=false}={}){
    let cursor=start,complete=false;
    for(let i=0;i<maxPages&&!this.stopped;i++){
      const rows=await this.page(a,cursor,end);
      if(checkpoint&&rows.length)this.db.prepare('INSERT OR REPLACE INTO funding_sync VALUES (?,?,?)').run(a.id,Math.max(...rows.map(r=>r.time))+1,this.now());
      if(rows.length<500){complete=true;break;}
      const next=Math.max(...rows.map(r=>r.time))+1;if(next<=cursor)throw Error('Funding pagination did not advance');cursor=next;
      await new Promise(r=>setTimeout(r,160));
    }
    if(complete)this.db.prepare('INSERT OR REPLACE INTO funding_ranges VALUES (?,?,?,?)').run(a.id,start,end,this.now());
    return {cursor:complete?end:cursor,complete};
  }
  async syncOnce(){
    if(this.running||this.stopped)return;
    this.running=true;this.lastError=null;
    try{
      const end=this.now();
      // Fresh settlements for every market first, then resumable historical backfill.
      for(const a of ASSETS){if(this.stopped)break;try{await this.syncMarket(a,end-168*HOUR,end,{maxPages:2});}catch{this.lastError='Some market history is temporarily unavailable; gaps are preserved.';}}
      for(const a of ASSETS){if(this.stopped)break;try{
        const saved=this.db.prepare('SELECT cursor FROM funding_sync WHERE asset=?').get(a.id);
        const start=saved?saved.cursor:Math.ceil((this.now()-this.days*24*HOUR)/HOUR)*HOUR;
        if(start>=end)continue;
        const result=await this.syncMarket(a,start,end,{checkpoint:true});
        this.db.prepare('INSERT OR REPLACE INTO funding_sync VALUES (?,?,?)').run(a.id,result.cursor,this.now());
      }catch{this.lastError='Some market history is temporarily unavailable; backfill will retry.';}}
    }finally{this.running=false;}
  }
  start(){this.stopped=false;this.syncOnce().catch(()=>{this.lastError='Funding sync unavailable';});this.timer=setInterval(()=>this.syncOnce().catch(()=>{this.lastError='Funding sync unavailable';}),5*60_000);this.timer.unref();}
  stop(){this.stopped=true;clearInterval(this.timer);}
  close(){this.stop();this.db.close();}
}
