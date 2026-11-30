import {hedgeExit,HEDGE_RULES} from '../../src/hedge-capital.mjs';
import {opportunity} from '../../src/premium-policy.mjs';
import {hedgeSize} from '../../src/live-core.mjs';
import {HOUR} from '../../src/history-model.mjs';
import {MATCHED_ASSETS} from '../../src/registry.mjs';
import {parseUnits,formatUnits} from 'viem';
const roundDown=(n,d)=>Number(formatUnits(parseUnits(String(n),18)/10n**BigInt(18-d),d));
export class HedgeEngine {
  constructor({store,venue,membership,notify=async()=>{},now=()=>Date.now()}){Object.assign(this,{store,venue,membership,notify,now});this.busy=new Set();}
  async preview(address,policy){const results=[];for(const id of policy.markets){try{results.push({...opportunity(await this.venue.snapshot(id,address),policy,this.now()),eligible:true});}catch(e){results.push({asset:id,eligible:false,reason:e.message});}}return results.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||(b.net??0)-(a.net??0));}
  async tick(id){
    if(this.busy.has(id))return;this.busy.add(id);
    try{
      let s=this.store.strategy(id);if(!s||['draft','revoked','halted'].includes(s.status))return;
      if(this.store.unresolved(id).length){this.store.patch(id,{status:'halted',message:'Order submission unresolved; check venue fills before resuming.'});return;}
      if(s.position){await this.manage(s);return;}
      if(s.status!=='active')return;
      if(s.policy.version!==HEDGE_RULES.version||s.policy.leverage!==1){this.store.patch(id,{status:'paused',message:'Review and approve the new 1x capital policy before opening another hedge.'});return;}
      if(this.now()>=s.policy.expiresAt-5*60_000){this.store.patch(id,{status:'paused',message:'Permission is expiring; no new entries.'});return;}
      const access=await this.membership(s.address);if(!access.eligible){this.store.patch(id,{status:'paused',message:'Hold at least 0.1% of total supply to open new hedges.'});return;}
      const candidates=await this.preview(s.address,s.policy);const best=candidates.find(c=>c.eligible);
      if(!best){this.store.patch(id,{message:'No opportunity currently covers costs within your limits.'});return;}
      await this.open(s,best);
    }catch(e){this.store.patch(id,{status:'halted',message:String(e.message).slice(0,180)});await this.notify(id,'HEDGED paused trading. Open the Mini App to review the position and order status.');}
    finally{this.busy.delete(id);}
  }
  requireCapital(acc,fresh){
    const b=fresh.budget,spot=b.spotCash+(b.costs+b.reserve)/2,perps=b.margin+(b.costs+b.reserve)/2;
    if(!Number.isFinite(Number(acc.usdc))||!Number.isFinite(acc.withdrawable)||!Number.isFinite(acc.accountValue)||Number(acc.usdc)<spot||acc.withdrawable<perps)throw Error(`Fund at least $${spot.toFixed(2)} spot USDC and $${perps.toFixed(2)} perpetual USDC for 1x margin and reserves`);
  }
  async open(s,candidate){
    const id=s.user_id,a=MATCHED_ASSETS.find(a=>a.id===candidate.asset);
    if(!a||a.spotVenue!=='hypercore')throw Error('Market cannot be automated');
    let snap=await this.venue.snapshot(a.id,s.address),fresh=opportunity(snap,s.policy,this.now());
    let acc=await this.venue.account(a.id,s.address);
    if(Number(acc.stock)>0||acc.position||acc.orders.length)throw Error('Use a clean dedicated wallet with no existing position or orders in this market');
    this.requireCapital(acc,fresh);
    await this.venue.leverage(s,a.id,acc);
    // Every entry rechecks eligibility and quotes after leverage setup.
    if(!(await this.membership(s.address)).eligible)throw Error('Token eligibility changed before entry');
    snap=await this.venue.snapshot(a.id,s.address);fresh=opportunity(snap,s.policy,this.now());acc=await this.venue.account(a.id,s.address);
    this.requireCapital(acc,fresh);
    if(acc.orders.length||acc.position||Number(acc.stock)>0)throw Error('Account changed before entry');
    const position={asset:a.id,spotQty:0,shortQty:0,openedAt:this.now(),notional:fresh.notional,baselineEquity:Number(acc.usdc)+acc.accountValue,state:'opening'};
    this.store.patch(id,{position});
    const order=this.venue.makeOrder(a.id,'spot-buy',fresh.notional,snap,acc,s.policy);
    const buy=await this.venue.send(s,a.id,'spot-buy',order);
    if(buy.state==='rejected'){this.store.patch(id,{position:null,message:'Spot entry rejected; no hedge opened.'});return;}
    // Use the actual credited spot balance: venue spot fees may be charged in the purchased token.
    acc=await this.venue.account(a.id,s.address);position.spotQty=Number(acc.stock);
    if(!(position.spotQty>0)||position.spotQty>Number(order.s)*1.001)throw Error('Spot fill does not match credited balance');
    this.store.patch(id,{position});
    let closingAttempted=false;
    try{
      snap=await this.venue.snapshot(a.id,s.address);
      const size=hedgeSize(String(position.spotQty),String(a.ratio),acc.szDecimals);
      const shortValue=Number(size)*Math.max(snap.mark,Number(snap.perpBook.levels[1][0].px))*(1+s.policy.slippageBps/10000);
      if(!Number.isFinite(shortValue)||acc.withdrawable<shortValue+fresh.costs/2+fresh.budget.reserve/2)throw Error('1x margin changed after spot fill');
      if(shortValue>s.policy.maxPerMarket||shortValue>fresh.budget.margin||fresh.budget.spotCash+shortValue+fresh.costs+fresh.budget.reserve>s.policy.capital)throw Error('Short notional moved beyond the approved budget');
      if(Number(size)*snap.oracle*fresh.rate*s.policy.holdHours-fresh.costs<s.policy.minNetUsd)throw Error('Actual credited size cannot cover modeled costs');
      const shortOrder=this.venue.makeOrder(a.id,'short-open',size,snap,acc,s.policy);
      const short=await this.venue.send(s,a.id,'short-open',shortOrder);
      position.shortQty=short.state==='rejected'?0:Number(short.filled);position.entryPrice=Number(short.price);position.state='open';this.store.patch(id,{position});
      if(short.state!=='filled'){closingAttempted=true;this.store.patch(id,{status:'closing',message:'Partial hedge; closing the matched trade instead of leaving unhedged exposure.'});await this.close({...s,position});return;}
      const residual=Math.abs(position.spotQty*a.ratio-position.shortQty)*snap.mark;
      if(residual>1){closingAttempted=true;this.store.patch(id,{status:'closing'});await this.close({...s,position});return;}
      this.store.patch(id,{position,message:'Hedge opened. Monitoring funding, loss limits and margin.'});
      await this.notify(id,`HEDGED opened a ${a.id} hedge. Review actual fills and limits in the Mini App.`);
    }catch(e){
      if(closingAttempted||this.store.unresolved(id).length)throw e;
      this.store.patch(id,{status:'closing',message:'Hedge entry failed; attempting a bounded exit.'});await this.close({...s,position});
    }
  }
  async manage(s){
    const p=s.position;if(!p||p.state==='opening')throw Error('Interrupted entry requires reconciliation');
    const a=MATCHED_ASSETS.find(a=>a.id===p.asset);let acc,snap;
    try{[acc,snap]=await Promise.all([this.venue.account(p.asset,s.address),this.venue.snapshot(p.asset,s.address)]);}catch{
      // A transient read outage must not permanently disable position monitoring.
      this.store.patch(s.user_id,{message:'Venue data unavailable. Monitoring will retry; check the position on Hyperliquid.'});return;
    }
    const short=Number(acc.position?.szi??0),tolerance=10**-acc.szDecimals;
    if(short>0||Math.abs(-short-p.shortQty)>tolerance||Number(acc.stock)+10**-a.weiDecimals<p.spotQty)throw Error('Position changed outside the bot; manual reconciliation required');
    const equity=Number(acc.usdc)+acc.accountValue+Number(acc.stock)*snap.spotBook.levels[0][0].px;
    const loss=p.baselineEquity-equity;
    let risk;try{risk=hedgeExit({entryPrice:acc.position?.entryPx??p.entryPrice,liquidationPrice:acc.position?.liquidationPx,mark:snap.mark});}catch{risk={close:true,trigger:null};}
    const marginDanger=risk.close;
    this.store.patch(s.user_id,{position:{...p,exitTrigger:risk.trigger},message:marginDanger?'Margin exit triggered.':'Hedge monitored at 1x entry margin; exit trigger updated.'});
    const latest=snap.history.slice(-3),negative=latest.length===3&&latest.every(r=>r.fundingRate<=0);
    if(s.status==='closing'||this.now()>=s.policy.expiresAt-120000||this.now()-p.openedAt>=s.policy.holdHours*HOUR||loss>=s.policy.capital*s.policy.maxLossPct/100||marginDanger||negative){this.store.patch(s.user_id,{status:'closing',message:'Closing under the approved exit policy.'});await this.close(s);}
  }
  async close(s){
    const id=s.user_id,p={...s.position},a=MATCHED_ASSETS.find(a=>a.id===p.asset);
    let acc=await this.venue.account(p.asset,s.address),snap=await this.venue.snapshot(p.asset,s.address);
    // Confirmed reduce-only hedge close before selling the spot; never sell against an unknown short.
    const actualShort=-Number(acc.position?.szi??0);
    if(actualShort<0||Math.abs(actualShort-p.shortQty)>10**-acc.szDecimals)throw Error('Short exposure differs from the ledger');
    if(actualShort>0){const order=this.venue.makeOrder(p.asset,'short-close',actualShort,snap,acc,s.policy);const r=await this.venue.send(s,p.asset,'short-close',order);if(r.state==='rejected')throw Error('Short exit rejected; original exposure retained');p.shortQty=Math.max(0,actualShort-Number(r.filled));this.store.patch(id,{position:p});if(p.shortQty>10**-acc.szDecimals/2)throw Error('Short exit partially filled; reconcile the remaining hedge before selling spot');}
    acc=await this.venue.account(p.asset,s.address);if(Number(acc.position?.szi??0)!==0)throw Error('Short closure is not yet confirmed');snap=await this.venue.snapshot(p.asset,s.address);
    const size=roundDown(Math.min(p.spotQty,Number(acc.stock)),a.spotDecimals);
    if(size>0){if(size*Number(snap.spotBook.levels[0][0].px)<10)throw Error('Residual spot is below the venue minimum; manual dust recovery required');const order=this.venue.makeOrder(p.asset,'spot-sell',size,snap,acc,s.policy);const r=await this.venue.send(s,p.asset,'spot-sell',order);if(r.state==='rejected')throw Error('Spot exit rejected; short is closed');p.spotQty=Math.max(0,p.spotQty-Number(r.filled));this.store.patch(id,{position:p});if(r.state!=='filled')throw Error('Spot exit partially filled; review remaining spot balance');}
    this.store.patch(id,{position:null,status:'paused',message:'Hedge closed. Review fills and any sub-lot spot dust before authorizing another cycle.'});
    await this.notify(id,'HEDGED closed your hedge and paused. Review fills and residual balances in the Mini App.');
  }
}
