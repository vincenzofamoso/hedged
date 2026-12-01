const URL='wss://api.hyperliquid.xyz/ws';
export function positionStream({address,coins,onContext,onInvalidate,onStatus,Socket=globalThis.WebSocket}){
 let socket,timer,retry,stopped=false,attempt=0,lastMessage=0;
 const subscriptions=[{type:'userFundings',user:address},{type:'userFills',user:address},...['','xyz'].map(dex=>({type:'clearinghouseState',user:address,dex})),{type:'spotState',user:address},...[...new Set(coins)].map(coin=>({type:'activeAssetCtx',coin}))];
 function open(){
  if(stopped)return;onStatus('connecting');
  try{socket=new Socket(URL);}catch{reconnect();return;}
  socket.onopen=()=>{attempt=0;lastMessage=Date.now();for(const subscription of subscriptions)socket.send(JSON.stringify({method:'subscribe',subscription}));
   timer=setInterval(()=>{if(Date.now()-lastMessage>45000){onStatus('reconnecting');socket.close();return;}if(socket.readyState===1)socket.send(JSON.stringify({method:'ping'}));},20000);
  };
  socket.onmessage=event=>{
   let msg;try{msg=JSON.parse(event.data);}catch{return;}
   if(msg.channel==='error'){onStatus('polling');return;}
   lastMessage=Date.now();
   if(['activeAssetCtx','activeSpotAssetCtx','clearinghouseState','spotState','userFundings','userFills'].includes(msg.channel))onStatus('live');
   if(['activeAssetCtx','activeSpotAssetCtx'].includes(msg.channel)&&coins.includes(msg.data?.coin)&&msg.data?.ctx)onContext(msg.data.coin,msg.data.ctx);
   if(['clearinghouseState','spotState','userFundings','userFills'].includes(msg.channel)&&msg.data?.user?.toLowerCase()===address.toLowerCase()&&!msg.data.isSnapshot)onInvalidate();
  };
  socket.onerror=()=>onStatus('polling');socket.onclose=reconnect;
 }
 function reconnect(){clearInterval(timer);if(stopped)return;onStatus('reconnecting');clearTimeout(retry);retry=setTimeout(open,Math.min(30000,1000*2**attempt++));}
 if(Socket)open();else onStatus('polling');
 return()=>{stopped=true;clearInterval(timer);clearTimeout(retry);if(socket){socket.onclose=null;socket.onmessage=null;socket.onopen=null;socket.onerror=null;socket.close();}};
}
