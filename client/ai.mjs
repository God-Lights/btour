// Single player: the real room rules (room.mjs) run inside the browser, and a computer opponent sits in the other seat.
// The game talks to it through an object shaped like a WebSocket, so nothing else has to know the difference.
import {BAGS,PITCH_TIME,STEAL_LEAD,bodyHit,fieldPlan,inside,intercept,leadAt,roomContact} from './control.mjs'
import {Room} from './room.mjs'

// sigma: swing timing error in ms. rhythm: pitching rhythm error. react: seconds to see a pickoff throw.
export const LEVELS={
 easy:{name:'쉬움',sigma:95,whiff:.26,chase:.4,rhythm:.3,zone:.64,edges:.2,steal:.1,react:.42,pick:.1,dodge:.25,pace:6.2,run:8.6},
 normal:{name:'보통',sigma:62,whiff:.17,chase:.27,rhythm:.18,zone:.54,edges:.45,steal:.2,react:.34,pick:.25,dodge:.5,pace:7.4,run:9.3},
 hard:{name:'어려움',sigma:38,whiff:.09,chase:.15,rhythm:.09,zone:.49,edges:.7,steal:.3,react:.27,pick:.45,dodge:.75,pace:8.6,run:10}
}
const IDLE=['ready','miss','foul']
const BOX=[-.82,0,51.25],MOUND=[0,.27,32.6]
const gauss=random=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(Math.PI*2*random())

export class Opponent{
 constructor(level,{random=Math.random,busy=()=>false}={}){
  this.lv=LEVELS[level]||LEVELS.normal;this.random=random;this.busy=busy
  this.v=null;this.rev=-1;this.id=0;this.pos=[...BOX];this.yaw=0;this.last=0;this.plan=null;this.leads=0
 }
 // A state pushed by the room.
 state(v,now){
  const changed=v.rev!==this.rev,seat=this.v&&this.v.slot!==v.slot
  this.v=v
  if(!changed&&!seat)return
  this.rev=v.rev;this.since=now;this.plan=null
  if(v.phase==='ready'||seat){this.pos=v.slot===0?[...MOUND]:[...BOX];this.yaw=v.slot===0?Math.PI:0;this.leads=0}
  if(v.slot===0)this.asPitcher(v,now)
  else if(v.slot===1)this.asBatter(v,now)
 }
 chance(p){return this.random()<p}
 asPitcher(v,now){
  if(IDLE.includes(v.phase)){this.pos=[...MOUND];this.yaw=Math.PI;this.plan={do:'pitch',at:now+1500+this.random()*1500+([1,2].includes(v.duel?.at[1])?1200:0)}}
  else if(v.phase==='hit'){
   const mine=intercept(v.event,[{k:0,x:0,z:32.6,react:.45+this.random()*.25,pace:this.lv.pace,reach:1.2}]),crew=fieldPlan(v.event)
   if(crew&&mine&&mine.t<crew.t)this.plan={do:'field',at:now+mine.t*1000,...mine,from:[...this.pos],go:now+450}
  }
 }
 asBatter(v,now){
  if(v.phase==='pitch')this.readPitch(v,now)
  else if(v.phase==='hit')this.plan={do:'run',go:now+400}
  else if(IDLE.includes(v.phase)){
   this.pos=[...BOX];this.yaw=0
   const at=v.duel?.at[1]||0,going=at===1&&this.chance(this.lv.steal)
   this.plan={do:'lead',at:now+500+this.random()*900,limit:going?STEAL_LEAD+1.1+this.random()*.7:1.3+this.random()*.9,seen:0}
  }
 }
 // Decides everything about this swing as the ball is thrown, like a batter committing to a pitch.
 readPitch(v,now){
  const ev=v.event,lv=this.lv,strikes=v.count[1],kind=ev[6]||0
  const arrive=v.changed+(Math.min(2.5,Math.max(.45,ev[5]))+PITCH_TIME[kind])*1000
  const plan=this.plan={do:'bat',at:arrive+120,swing:false,hit:null,arrive}
  if(inside(ev)){
   if(!this.chance(strikes===2?.93:.74))return
   plan.swing=true
   const corner=Math.abs(ev[0])>.17||Math.abs(ev[1]-.905)>.26
   if(this.chance(lv.whiff+(kind===2?.05:0)+(corner?.06:0)))return
   const runner=v.duel?.at[1]||0,r=this.random()
   const mode=strikes<2&&r<(runner===3?.18:.05)?'bunt':r>.88?'loft':'normal'
   const t=gauss(this.random)*lv.sigma*(kind===1?1.2:1)*.012
   plan.hit=[ev[0],ev[1],50.8,...roomContact(mode,t,ev)]
   plan.at=arrive+t/.012
  }else if(bodyHit(ev,this.pos)){
   if(this.chance(lv.dodge))plan.dodge=arrive-330
  }else plan.swing=this.chance(lv.chase*(strikes===2?1.4:1))
 }
 choosePitch(v){
  const [balls,strikes]=v.count,lv=this.lv,pick=a=>a[Math.floor(this.random()*a.length)]
  const zone=this.chance(balls===3?.82:strikes===2?lv.zone-.12:lv.zone)
  const at=zone?(this.chance(lv.edges)?[pick([0,2]),pick([0,2])]:[pick([0,1,2]),pick([0,1,2])]):pick([[-1,1],[3,1],[1,3],[0,3],[2,3],[1,-1],[-1,2],[3,2]])
  const beat=.42+this.random()*.12,error=Math.max(-1,Math.min(1,gauss(this.random)*lv.rhythm))
  const running=(v.duel?.at[1]||0)&&this.leadNow(Date.now())>2.6
  const kind=running&&this.chance(.6)?2:pick([0,0,1,2])
  return [...at,beat,Math.max(.16,Math.min(1.8,beat*(1+.64*error))),kind]
 }
 leadNow(now){const d=this.v.duel;return d?leadAt({...d.lead,t:this.v.serverTime},now):0}
 act(op,event=[]){this.out({t:'a',id:++this.id,op,event,rev:this.v.rev,pose:this.pose()})}
 pose(){return [this.pos[0],this.pos[1],this.pos[2],this.yaw,0,+!!this.swinging,+!!this.reaching,0]}
 move(x,z,step){
  const dx=x-this.pos[0],dz=z-this.pos[2],d=Math.hypot(dx,dz)
  if(d>.01){const u=Math.min(1,step/d);this.pos[0]+=dx*u;this.pos[2]+=dz*u;this.yaw=Math.atan2(-dx,-dz)}
  this.pos[1]=Math.max(0,Math.min(.27,(2.8-Math.hypot(this.pos[0],this.pos[2]-32.6))*.15))
  return Math.max(0,d-step)
 }
 tick(now){
  const v=this.v,dt=Math.min(.2,(now-(this.last||now))/1000),p=this.plan
  this.last=now;this.swinging=this.reaching=false
  if(!v||v.slot<0||!v.duel)return
  if(v.slot===0)this.pitcherTick(v,p,now,dt)
  else this.batterTick(v,p,now,dt)
  this.out({t:'p',p:this.pose().map(n=>+n.toFixed(3))})
 }
 pitcherTick(v,p,now){
  if(p?.do==='field'){
   const u=Math.max(0,Math.min(1,(now-p.go)/Math.max(1,p.at-p.go)))
   this.yaw=Math.atan2(this.pos[0]-p.x,this.pos[2]-p.z)
   this.pos=[p.from[0]+(p.x-p.from[0])*u,0,p.from[2]+(p.z-p.from[2])*u];this.reaching=u>.7
   if(now>=p.at&&!p.done&&v.phase==='hit'&&!v.toss){p.done=true;this.act('out',[+p.fly])}
   return
  }
  if(p?.do!=='pitch'||!IDLE.includes(v.phase)||this.busy()||v.duel.pick||v.duel.steal){if(p?.do==='pitch')p.at=Math.max(p.at,now+700);return}
  const lead=this.leadNow(now)
  if(lead>1.6&&v.duel.picks>0&&now-(this.looked||0)>450){
   this.looked=now
   if(this.chance(this.lv.pick*(lead>STEAL_LEAD?1.3:.5)))return this.act('pick')
  }
  if(now>=p.at){p.at=now+3000;this.act('pitch',this.choosePitch(v))}
 }
 batterTick(v,p,now,dt){
  if(p?.do==='bat'&&v.phase==='pitch'){
   if(p.dodge&&now>p.dodge)this.pos[0]=Math.max(-1.5,this.pos[0]-3.4*dt)
   this.swinging=p.swing&&now>Math.min(p.at,p.arrive)-160
   if(now>=p.at&&!p.done){p.done=true;if(p.hit)this.act('hit',p.hit);else this.act('miss',[+p.swing])}
  }else if(p?.do==='run'&&v.phase==='hit'){
   const b=v.players[1].b
   this.swinging=now<p.go
   if(now<p.go||b>3)return
   if(this.move(...BAGS[b],this.lv.run*dt)<.6&&p.sent!==b){p.sent=b;this.act('base',[b+1])}
  }else if(p?.do==='lead'&&IDLE.includes(v.phase)&&[1,2].includes(v.duel.at[1])&&!v.duel.steal){
   const out=v.duel.lead.dir>0,m=this.leadNow(now)
   if(v.duel.pick){
    p.seen||=now+(this.lv.react+gauss(this.random)*.06)*1000
    if(out&&now>=p.seen&&now-(p.sent||0)>150){p.sent=now;this.act('lead')}
    return
   }
   if(p.seen){p.seen=0;p.at=now+900}
   if(now<p.at||now-(p.sent||0)<150)return
   // Hovers around the chosen lead, a step out and a step back.
   if(!out&&m<p.limit-.4||out&&m>p.limit){p.sent=now;this.act('lead')}
  }
 }
}

// In-browser stand-in for the Durable Object runtime.
function localContext(){
 const store=new Map(),sockets=[]
 let timer=0
 const ctx={
  room:null,
  storage:{get:async k=>store.get(k),put:async()=>{},deleteAll(){},deleteAlarm(){clearTimeout(timer)},
   setAlarm(t){clearTimeout(timer);timer=setTimeout(()=>ctx.room?.alarm(),Math.max(1,t-Date.now()))}},
  blockConcurrencyWhile:f=>f(),waitUntil(){},
  acceptWebSocket(ws,tags){ws.tags=tags;sockets.push(ws)},
  getWebSockets:tag=>sockets.filter(w=>w.readyState===1&&(!tag||w.tags.includes(tag))),
  stop(){clearTimeout(timer);ctx.room=null}
 }
 return ctx
}
const seat=(send,closed=()=>{})=>({readyState:1,send,close(code=1000){if(this.readyState===1){this.readyState=3;closed(code)}},serializeAttachment(){},deserializeAttachment(){return null}})

// Seats both players and starts the race with the person at bat first.
export function seatGame(ctx,room,human,ai,me,them){
 const code='AIMATCH1',base={code,title:'싱글 모드',listed:false,exp:Infinity}
 ctx.acceptWebSocket(human,['me']);room.admit(human,{...base,op:'create',key:'me',owner:'me',...me})
 ctx.acceptWebSocket(ai,['ai']);room.admit(ai,{...base,op:'join',key:'ai',owner:'ai',...them})
 room.g.ids.reverse()
 room.duelStart(Date.now());room.commit(Date.now())
}
export function localSocket(level,me,them,busy){
 const ctx=localContext(),room=ctx.room=new Room(ctx,{}),bot=new Opponent(level,{busy})
 let loop=0
 const stop=()=>{clearInterval(loop);ctx.stop()}
 // Messages arrive a moment later, never in the middle of the sender's own work.
 const later=f=>queueMicrotask(()=>{if(ctx.room)f()})
 const client={readyState:0,bufferedAmount:0,send:text=>later(()=>room.webSocketMessage(human,text)),
  // The goodbye above is still on its way when a player leaves, and there is nobody else to tell.
  close(){this.readyState=3;stop()}}
 const human=seat(text=>later(()=>client.onmessage?.({data:text})),code=>{client.readyState=3;stop();queueMicrotask(()=>client.onclose?.({code}))})
 const ai=seat(text=>{const m=JSON.parse(text);if(m.t==='s')bot.state(m,Date.now())})
 bot.out=m=>later(()=>room.webSocketMessage(ai,JSON.stringify(m)))
 room.ready.then(()=>{
  if(client.readyState!==0)return
  client.readyState=1;client.onopen?.()
  seatGame(ctx,room,human,ai,me,them)
  loop=setInterval(()=>bot.tick(Date.now()),50)
 })
 return client
}
