import {DatabaseSync} from 'node:sqlite';
import {chmodSync} from 'node:fs';
export class PremiumStore {
  constructor(file){this.db=new DatabaseSync(file);this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS wallets(user_id INTEGER PRIMARY KEY,address TEXT UNIQUE NOT NULL,envelope TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS strategies(user_id INTEGER PRIMARY KEY,address TEXT UNIQUE NOT NULL,policy TEXT NOT NULL,status TEXT NOT NULL,delegate_address TEXT,delegate_envelope TEXT,position TEXT,updated_at INTEGER NOT NULL,message TEXT);
    CREATE TABLE IF NOT EXISTS orders(cloid TEXT PRIMARY KEY,user_id INTEGER NOT NULL,asset TEXT NOT NULL,leg TEXT NOT NULL,request TEXT NOT NULL,state TEXT NOT NULL,result TEXT,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS challenges(nonce TEXT PRIMARY KEY,user_id INTEGER NOT NULL,address TEXT NOT NULL,message TEXT NOT NULL,expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS bot_state(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);if(file!==':memory:')chmodSync(file,0o600);}
  wallet(id){const r=this.db.prepare('SELECT * FROM wallets WHERE user_id=?').get(id);return r?{address:r.address,envelope:JSON.parse(r.envelope)}:null;}
  saveWallet(id,envelope){const old=this.wallet(id);if(old&&old.address.toLowerCase()!==envelope.address.toLowerCase())throw Error('Wallet replacement requires closing and revoking the existing strategy');this.db.prepare('INSERT INTO wallets VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET envelope=excluded.envelope').run(id,envelope.address.toLowerCase(),JSON.stringify(envelope));}
  strategy(id,{privateData=false}={}){const r=this.db.prepare('SELECT * FROM strategies WHERE user_id=?').get(id);if(!r)return null;const {delegate_envelope,...safe}=r;return {...safe,policy:JSON.parse(r.policy),position:r.position?JSON.parse(r.position):null,...(privateData?{delegate_envelope}:{})};}
  strategies(){return this.db.prepare('SELECT user_id FROM strategies').all().map(r=>this.strategy(r.user_id));}
  saveStrategy(id,address,policy,delegate){const old=this.strategy(id);if(old&&!['revoked','draft'].includes(old.status))throw Error('Pause, close and revoke the old strategy before changing its policy');if(old?.position)throw Error('Close the existing position first');this.db.prepare('INSERT OR REPLACE INTO strategies VALUES(?,?,?,?,?,?,NULL,?,NULL)').run(id,address.toLowerCase(),JSON.stringify(policy),'draft',delegate.address,delegate.envelope,Date.now());}
  patch(id,fields){const allowed=['status','position','message','delegate_envelope'];const keys=Object.keys(fields);if(!keys.length||keys.some(k=>!allowed.includes(k)))throw Error('Invalid strategy update');this.db.prepare(`UPDATE strategies SET ${keys.map(k=>`${k}=?`).join(',')},updated_at=? WHERE user_id=?`).run(...keys.map(k=>k==='position'&&fields[k]?JSON.stringify(fields[k]):fields[k]),Date.now(),id);}
  intent(id,asset,leg,order){this.db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,NULL,?)').run(order.c,id,asset,leg,JSON.stringify(order),'pending',Date.now());}
  outcome(cloid,state,result){this.db.prepare('UPDATE orders SET state=?,result=? WHERE cloid=?').run(state,JSON.stringify(result),cloid);}
  unresolved(id){return this.db.prepare("SELECT * FROM orders WHERE user_id=? AND state IN ('pending','unknown') ORDER BY created_at").all(id);}
  orders(id){return this.db.prepare('SELECT cloid,asset,leg,state,result,created_at FROM orders WHERE user_id=? ORDER BY created_at DESC LIMIT 100').all(id).map(r=>({...r,result:r.result?JSON.parse(r.result):null}));}
  close(){this.db.close();}
}
