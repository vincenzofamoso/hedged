import {readFileSync} from 'node:fs';
import {PremiumStore} from './premium/store.mjs';
import {premiumApi} from './premium/api.mjs';
import {HyperliquidVenue,membershipReader} from './premium/venue.mjs';
import {HedgeEngine} from './premium/engine.mjs';
import {TelegramBot} from './premium/telegram.mjs';
import {join} from 'node:path';
import {FundingStore} from './funding-store.mjs';
import {ASSETS} from '../src/registry.mjs';
import {historyWindow} from '../src/history-model.mjs';
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
export function createRuntime({stateDir,collector=true}={}) {
  if(!stateDir)throw Error('HEDGED_STATE_DIR is required for persistent funding history');
  const funding=new FundingStore(join(stateDir,'funding.sqlite'));
  if(collector)funding.start();
  const store=new PremiumStore(join(stateDir,'premium.sqlite'));
  const secret=name=>{const dir=process.env.CREDENTIALS_DIRECTORY;if(!dir)return null;try{return readFileSync(join(dir,name),'utf8').trim();}catch{return null;}};
  const botToken=secret('hedged-bot-token'),key=secret('hedged-delegate-key');
  const encryptionKey=key?Buffer.from(key,'hex'):null;
  const tokenConfig={rpc:process.env.HEDGED_TOKEN_RPC,chainId:Number(process.env.HEDGED_TOKEN_CHAIN_ID)||null,token:process.env.HEDGED_TOKEN_ADDRESS};
  // Deployment defaults to read/preview only. Enable only after a documented funded validation
  // and operator configuration; user signatures and token eligibility are still required.
  const enabled=process.env.HEDGED_AUTOTRADE_VALIDATED==='1'&&!!tokenConfig.token&&!!botToken&&encryptionKey?.length===32;
  const venue=new HyperliquidVenue({funding,store,encryptionKey,enabled});
  const engine=new HedgeEngine({store,venue,membership:membershipReader(tokenConfig)});
  const premium=premiumApi({store,engine,venue,botToken,encryptionKey,tokenConfig,enabled,botUsername:process.env.HEDGED_BOT_USERNAME??null});
  const bot=botToken&&process.env.HEDGED_BOT_POLL==='1'?new TelegramBot({token:botToken,store}):null;
  if(bot)bot.start().catch(()=>console.error('HEDGED Telegram transport could not start'));
  if(bot)engine.notify=(id,text)=>bot.notify(id,text);
  let evaluating=false;
  const timer=enabled?setInterval(async()=>{if(evaluating)return;evaluating=true;try{for(const s of store.strategies())await engine.tick(s.user_id);}catch{console.error('HEDGED strategy evaluation failed');}finally{evaluating=false;}},15000):null;
  timer?.unref();

  return {funding,store,stop:()=>{funding.stop();bot?.stop();clearInterval(timer);},async fetch(request){
    const premiumResponse=await premium(request);if(premiumResponse)return premiumResponse;
    const u=new URL(request.url);
    if(!u.pathname.startsWith('/api/funding/'))return null;
    if(!['GET','HEAD'].includes(request.method))return Response.json({error:'Method not allowed'},{status:405,headers});
    try {
      if(u.pathname==='/api/funding/status')return Response.json(funding.status(),{headers});
      if(u.pathname!=='/api/funding/history')return Response.json({error:'Not found'},{status:404,headers});
      const asset=u.searchParams.get('asset');
      if(!ASSETS.some(a=>a.id===asset))throw Error('Unknown market');
      const {start,end}=historyWindow(u.searchParams.get('start'),u.searchParams.get('end')??Date.now());
      const records=funding.read(asset,start,end);
      return Response.json({asset,start,end,records,source:'Hyperliquid settled hourly funding',settlementHours:1,persistent:true,syncing:funding.running,lastError:funding.lastError}, {headers});
    }catch(e){return Response.json({error:e.message==='Unknown market'?e.message:'Choose a window of at least one hour within the last 365 days.'},{status:400,headers});}
  }};
}
