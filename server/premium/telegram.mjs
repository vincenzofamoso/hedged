// Transport only: private-chat commands never accept keys or execute financial actions.
export class TelegramBot {
 constructor({token,store,url='https://hedged.cash/?premium=1'}){Object.assign(this,{token,store,url});this.stopped=false;}
 async call(method,body){
  const res=await fetch(`https://api.telegram.org/bot${this.token}/${method}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(40000)});
  const data=await res.json();if(!data.ok){const e=Error('Telegram request unavailable');e.retryAfter=data.parameters?.retry_after;throw e;}return data.result;
 }
 async notify(id,text){try{await this.call('sendMessage',{chat_id:id,text,reply_markup:{inline_keyboard:[[{text:'Open HEDGED',web_app:{url:this.url}}]]}});}catch(e){if(e.retryAfter)await new Promise(r=>setTimeout(r,(e.retryAfter+1)*1000));}}
 async handle(update){const m=update.message;if(!m||m.chat?.type!=='private'||m.from?.id!==m.chat.id)return;const command=String(m.text??'').trim().split(/\s/)[0].split('@')[0];
  if(command==='/pause'){const s=this.store.strategy(m.from.id);if(s?.status==='active')this.store.patch(m.from.id,{status:'paused',message:'New entries paused in Telegram; existing hedge monitoring continues.'});return this.notify(m.from.id,'New entries paused. Use the Mini App to review or close an existing hedge.');}
  if(command==='/status'){const s=this.store.strategy(m.from.id);return this.notify(m.from.id,s?`Strategy: ${s.status}\n${s.message??''}`:'No strategy configured. Open HEDGED to create a wallet and choose your limits.');}
  if(['/start','/wallet','/strategy','/help'].includes(command))return this.notify(m.from.id,'Stay hedged. Find your next opportunity.\n\nCreate a wallet, review historical funding, and set your trading limits. Premium requires at least 0.1% of the official token supply. Live automation stays unavailable until token configuration and funded validation are complete.\n\nNever send a private key or recovery phrase in chat.');
 }
 async start(){
  const me=await this.call('getMe',{});this.username=me.username;
  await this.call('setMyCommands',{commands:[{command:'start',description:'Open HEDGED'},{command:'wallet',description:'Encrypted wallet and funding'},{command:'strategy',description:'Review your hedge limits'},{command:'status',description:'Current strategy status'},{command:'pause',description:'Pause new automatic entries'}]});
  await this.call('setChatMenuButton',{menu_button:{type:'web_app',text:'Open HEDGED',web_app:{url:this.url}}});
  this.loop();return me.username;
 }
 async loop(){while(!this.stopped){try{const row=this.store.db.prepare("SELECT value FROM bot_state WHERE key='offset'").get(),offset=Number(row?.value??0);const updates=await this.call('getUpdates',{offset,timeout:25,allowed_updates:['message']});for(const update of updates){await this.handle(update);this.store.db.prepare("INSERT OR REPLACE INTO bot_state VALUES ('offset',?)").run(String(update.update_id+1));}}catch(e){await new Promise(r=>setTimeout(r,Math.max(5000,(Number(e.retryAfter)||0)*1000+1000)));}}}
 stop(){this.stopped=true;}
}
