import {createHmac,timingSafeEqual,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
export function telegramUser(initData,token,now=Date.now()) {
  if(!token||typeof initData!=='string'||initData.length>16000)throw Error('Open HEDGED from its Telegram bot');
  const p=new URLSearchParams(initData);if(new Set([...p.keys()]).size!==[...p.keys()].length)throw Error('Duplicate Telegram fields');
  const hash=p.get('hash');if(!/^[a-f0-9]{64}$/i.test(hash??''))throw Error('Invalid Telegram signature');p.delete('hash');
  const secret=createHmac('sha256','WebAppData').update(token).digest();
  const check=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');
  const expected=createHmac('sha256',secret).update(check).digest();if(!timingSafeEqual(expected,Buffer.from(hash,'hex')))throw Error('Invalid Telegram signature');
  const t=Number(p.get('auth_date'));if(!Number.isSafeInteger(t)||t>now/1000+30||now/1000-t>300)throw Error('Reopen the Mini App to refresh your Telegram session');
  const user=JSON.parse(p.get('user'));if(!user||!Number.isSafeInteger(user.id)||user.id<=0)throw Error('Invalid Telegram user');return user;
}
export function encryptDelegate(privateKey,key,context) {
  if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Delegate encryption key unavailable');
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(context));
  const encrypted=Buffer.concat([cipher.update(privateKey,'utf8'),cipher.final()]);
  return JSON.stringify({v:1,iv:iv.toString('base64'),data:encrypted.toString('base64'),tag:cipher.getAuthTag().toString('base64')});
}
export function decryptDelegate(envelope,key,context) {
  const e=JSON.parse(envelope);if(e.v!==1)throw Error('Invalid delegate envelope');
  const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(e.iv,'base64'));decipher.setAAD(Buffer.from(context));decipher.setAuthTag(Buffer.from(e.tag,'base64'));
  return Buffer.concat([decipher.update(Buffer.from(e.data,'base64')),decipher.final()]);
}
export function cleanEnvelope(e) {
  if(!e||Object.keys(e).some(k=>!['version','address','ciphertext','iv','salt','kdfIterations'].includes(k))||e.version!==1||!/^0x[a-f0-9]{40}$/i.test(e.address)||!Number.isInteger(e.kdfIterations)||e.kdfIterations<600000||e.kdfIterations>2000000)throw Error('Invalid encrypted wallet');
  for(const [field,len] of [['iv',12],['salt',16],['ciphertext',82]]){
    if(typeof e[field]!=='string'||!/^[-A-Za-z0-9+/]+={0,2}$/.test(e[field])||Buffer.from(e[field],'base64').length!==len)throw Error('Invalid encrypted wallet');
  }
  return e;
}
