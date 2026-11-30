import test from 'node:test';import assert from 'node:assert/strict';import {createHmac,randomBytes} from 'node:crypto';
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';
import {PremiumStore} from '../server/premium/store.mjs';import {premiumApi} from '../server/premium/api.mjs';
const token='test-bot-token';
function init(id){const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id})});const key=createHmac('sha256','WebAppData').update(token).digest();p.set('hash',createHmac('sha256',key).update([...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n')).digest('hex'));return p.toString();}
test('wallet actions bind Telegram user, signed payload and nonce; plaintext keys never accepted',async t=>{
 const store=new PremiumStore(':memory:');t.after(()=>store.close());const account=privateKeyToAccount(generatePrivateKey());const handler=premiumApi({store,engine:{membership:async()=>({eligible:false})},venue:{},botToken:token,encryptionKey:randomBytes(32)});
 const call=async(path,body,id=1)=>handler(new Request('https://hedged.cash/api/premium/'+path,{method:body?'POST':'GET',headers:{'x-telegram-init-data':init(id),'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
 const payload={version:1,address:account.address,ciphertext:Buffer.alloc(82).toString('base64'),salt:Buffer.alloc(16).toString('base64'),iv:Buffer.alloc(12).toString('base64'),kdfIterations:600000};
 const challenge=await(await call('challenge',{address:account.address,action:'wallet',payload})).json();const body={nonce:challenge.nonce,action:'wallet',payload,signature:await account.signMessage({message:challenge.message})};
 assert.equal((await call('action',{...body,payload:{...payload,kdfIterations:1}})).status,400);
 assert.equal((await call('action',body,2)).status,400);
 assert.equal((await call('action',body)).status,200);
 assert.equal((await call('action',body)).status,400);
 assert.equal((await(await call('status',null,2)).json()).wallet,null);
 const c=await(await call('config')).json();assert.equal(c.executionEnabled,false);assert.equal(c.token,null);
});
