import {createHash,randomBytes} from 'node:crypto';
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';
import {isAddress,verifyMessage} from 'viem';
import {telegramUser,cleanEnvelope,encryptDelegate} from './security.mjs';
import {HEDGE_RULES} from '../../src/hedge-capital.mjs';
import {premiumPolicy} from '../../src/premium-policy.mjs';
export function premiumApi({store,engine,venue,botToken,encryptionKey,tokenConfig={},botUsername=null,enabled=false}){
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
 const config={botUsername,token:tokenConfig.token??null,chainId:tokenConfig.chainId??null,holdingPercent:.1,executionEnabled:enabled&&!!tokenConfig.token,automaticVenues:['HyperCore spot + Hyperliquid perpetuals'],equities:'Wallet-reviewed only until separate Elysium signing is configured',reason:!tokenConfig.token?'Official access token has not been configured':!enabled?'Funded execution validation is pending':null};
 const rate=new Map();
 return async request=>{
  const u=new URL(request.url);if(!u.pathname.startsWith('/api/premium/'))return null;
  if(u.pathname==='/api/premium/config'&&request.method==='GET')return Response.json(config,{headers});
  try{
   const user=telegramUser(request.headers.get('x-telegram-init-data'),botToken),id=user.id;
   const now=Date.now(),bucket=rate.get(id)??{time:now,count:0};if(now-bucket.time>60000){bucket.time=now;bucket.count=0;}if(++bucket.count>40)return Response.json({error:'Too many requests; try again shortly'},{status:429,headers:{...headers,'retry-after':'60'}});rate.set(id,bucket);if(rate.size>5000)for(const [k,v]of rate)if(now-v.time>60000)rate.delete(k);
   if(u.pathname==='/api/premium/status'&&request.method==='GET'){const wallet=store.wallet(id),s=store.strategy(id);let membership=null;try{if(wallet)membership=await engine.membership(wallet.address);}catch{membership={eligible:false,reason:'Token verification unavailable'};}return Response.json({wallet,strategy:s,orders:store.orders(id),membership,config},{headers});}
   if(u.pathname==='/api/premium/preview'&&request.method==='POST'){const body=await request.json(),wallet=store.wallet(id);if(!wallet)throw Error('Create or unlock your wallet first');return Response.json({opportunities:await engine.preview(wallet.address,premiumPolicy(body))},{headers});}
   if(request.method!=='POST')return Response.json({error:'Not found'},{status:404,headers});
   const body=await request.json();
   if(u.pathname==='/api/premium/challenge'){
    if(!isAddress(body.address??'')||!['wallet','strategy','activate','pause','resume','close','revoke'].includes(body.action))throw Error('Invalid wallet action');
    const existing=store.wallet(id);if(existing&&existing.address!==body.address.toLowerCase())throw Error('Wallet identity mismatch');
    store.db.prepare('DELETE FROM challenges WHERE expires_at<?').run(now);store.db.prepare('DELETE FROM challenges WHERE user_id=?').run(id);
    const nonce=randomBytes(24).toString('hex'),expiresAt=now+120000,hash=createHash('sha256').update(JSON.stringify(body.payload??{})).digest('hex');
    const message=`HEDGED wallet authorization\nOrigin: https://hedged.cash\nTelegram user: ${id}\nWallet: ${body.address.toLowerCase()}\nAction: ${body.action}\nPayload SHA256: ${hash}\nNonce: ${nonce}\nExpires: ${new Date(expiresAt).toISOString()}`;
    store.db.prepare('INSERT INTO challenges VALUES(?,?,?,?,?)').run(nonce,id,body.address.toLowerCase(),message,expiresAt);
    return Response.json({nonce,message,expiresAt},{headers});
   }
   if(u.pathname!=='/api/premium/action')return Response.json({error:'Not found'},{status:404,headers});
   const c=store.db.prepare('SELECT * FROM challenges WHERE nonce=? AND user_id=?').get(body.nonce??'',id);
   const hash=createHash('sha256').update(JSON.stringify(body.payload??{})).digest('hex');
   if(!c||c.expires_at<now||!c.message.includes(`\nAction: ${body.action}\nPayload SHA256: ${hash}\n`)||!await verifyMessage({address:c.address,message:c.message,signature:body.signature}))throw Error('Wallet authorization expired or invalid');
   store.db.prepare('DELETE FROM challenges WHERE nonce=?').run(c.nonce);
   if(body.action==='wallet'){
    const envelope=cleanEnvelope(body.payload);if(envelope.address.toLowerCase()!==c.address)throw Error('Wallet proof mismatch');store.saveWallet(id,envelope);return Response.json({ok:true,address:envelope.address},{headers});
   }
   const wallet=store.wallet(id);if(!wallet||wallet.address!==c.address)throw Error('Create your encrypted wallet first');
   if(body.action==='strategy'){
    if(!encryptionKey)throw Error('Trading-key storage is not configured');
    const policy=premiumPolicy(body.payload);let privateKey=generatePrivateKey();
    try{const agent=privateKeyToAccount(privateKey);store.saveStrategy(id,wallet.address,policy,{address:agent.address,envelope:encryptDelegate(privateKey,encryptionKey,`${id}:${wallet.address}`)});}finally{privateKey=null;}
    return Response.json({strategy:store.strategy(id)},{headers});
   }
   const s=store.strategy(id);if(!s)throw Error('Save your strategy first');
   if(body.action==='activate'||body.action==='resume'){
    if(!config.executionEnabled)throw Error(config.reason??'Execution is not enabled');
    if(!['draft','paused'].includes(s.status)||s.position||store.unresolved(id).length)throw Error('Resolve the previous position before enabling new trades');
    if(s.policy.version!==HEDGE_RULES.version||s.policy.leverage!==1)throw Error('Approve the new 1x strategy policy');
    if(s.policy.expiresAt<Date.now()+300000)throw Error('Approve a fresh strategy and permission');
    if(!(await engine.membership(s.address)).eligible)throw Error('Hold at least 0.1% of the official token total supply');
    await venue.grant(s);store.patch(id,{status:'active',message:'Authorized. Waiting for an opportunity within your limits.'});
   }else if(body.action==='pause'){store.patch(id,{status:s.status==='active'?'paused':s.status,message:'New entries paused. Existing hedge monitoring continues.'});}
   else if(body.action==='close'){if(store.unresolved(id).length)throw Error('Reconcile uncertain orders on Hyperliquid first');if(!s.position)throw Error('No bot position to close');store.patch(id,{status:'closing',message:'Bounded close requested.'});}
   else if(body.action==='revoke'){if(s.position||store.unresolved(id).length)throw Error('Close and reconcile the hedge before deleting the trading key');store.patch(id,{status:'revoked',delegate_envelope:null,message:'Bot trading key deleted. Also revoke the permission on Hyperliquid.'});}
   return Response.json({strategy:store.strategy(id)},{headers});
  }catch(e){const msg=String(e.message);const safe=/Telegram|wallet|Wallet|token|Token|strategy|Strategy|permission|Permission|trading|Trading|position|Position|Resolve|Close|Hold|Invalid|Invalid|Create|Approve|Reconcile|Execution|Funded|Official|Keep|Select|encryption|capital|slippage|not configured|not enabled/.test(msg)?msg.slice(0,180):'Request failed. Reopen the Mini App and try again.';return Response.json({error:safe},{status:400,headers});}
 };
}
