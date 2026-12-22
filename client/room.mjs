import {BAGS,FIELD_PICK,PITCH_TIME,STEAL_LEAD,STEAL_PACE,bagRadius,bodyHit,cadence,fieldPlan,inside,leadAt,locate,pickTime,stealSafe,throwTime,traceHit} from './control.mjs'
// One Durable Object per room code. The single-player mode runs this same class in the browser (see ai.mjs);
// build.mjs drops the import above when it joins the server files. Players hold a WebSocket to it; state is pushed, never polled.
// Rules are unchanged from the former D1 implementation. Only the transport and storage differ.
// Positions are relayed from memory. Gameplay state (g) is persisted without waiting for confirmation.
const GRACE=30000,HEARTBEAT=10000,MAX_WATCHERS=40
const OPS=new Set(['leave','reset','swap','pitch','hit','miss','out','stop','base','duel','lead','pick'])
const TOSS_GRACE=120
const DUEL={gap:4000,stall:45000}
// How an at-bat ended, as sent to the clients.
// Between pitches, when runners may lead off and the pitcher may throw over.
const IDLE=['ready','miss','foul']
const PLAY={out:0,run:1,hr:2,K:3,BB:4,double:5,HBP:6}
const poseOK=a=>Array.isArray(a)&&a.length<=8&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<500)
const open=ws=>ws.readyState===1

export class Room{
 constructor(ctx,env){
  this.ctx=ctx;this.env=env;this.g=null;this.pos=new Map();this.meta=new WeakMap()
  this.registry={sig:'',at:0};this.idleSince=0
  this.ready=ctx.blockConcurrencyWhile(async()=>{
   const g=this.g=(await ctx.storage.get('g'))||null
   // A room saved by an older version may be in a mode that no longer exists.
   if(g&&(g.duel&&!g.duel.lead||['race','raceEnd'].includes(g.phase))){g.duel=null;this.reset(Date.now())}
  })
 }
 async fetch(req){
  if(req.headers.get('Upgrade')!=='websocket')return new Response('expected websocket',{status:426})
  const h=req.headers
  const info={
   op:h.get('X-Room-Op'),code:h.get('X-Room-Code'),key:h.get('X-Room-Key'),owner:h.get('X-Room-Owner'),
   nick:decodeURIComponent(h.get('X-Room-Nick')||''),number:Number(h.get('X-Room-Number')),team:h.get('X-Room-Team')||'',title:decodeURIComponent(h.get('X-Room-Title')||''),
   listed:h.get('X-Room-Listed')==='1',exp:Number(h.get('X-Room-Exp'))
  }
  const [client,server]=Object.values(new WebSocketPair())
  const watch=info.op==='watch'
  this.ctx.acceptWebSocket(server,[watch?'w'+info.key:info.key])
  this.admit(server,info)
  return new Response(null,{status:101,webSocket:client})
 }
 att(ws){
  let a=this.meta.get(ws)
  if(!a){a=ws.deserializeAttachment()||{};this.meta.set(ws,a)}
  return a
 }
 sockets(){return this.ctx.getWebSockets().filter(open)}
 connected(k){return this.sockets().some(w=>{const a=this.att(w);return !a.watch&&a.key===k})}
 hostLive(now){
  const g=this.g,h=g?.users[g.host]
  return !!h&&(this.connected(g.host)||now-(h.off||h.t)<GRACE)
 }
 // ---- admission (replaces the former create/join requests) ----
 admit(ws,info){
  const now=Date.now()
  if(this.g)this.tick(now)
  const g=this.g,deny=(code,why)=>{try{ws.close(code,why)}catch{}}
  const attach=a=>{this.meta.set(ws,a);ws.serializeAttachment(a)}
  if(info.op==='watch'){
   if(!g||!g.listed||!this.hostLive(now))return deny(4404,'room')
   if(this.sockets().filter(w=>this.att(w).watch).length>=MAX_WATCHERS)return deny(4404,'full')
   attach({key:info.key,watch:true,exp:info.exp})
   this.idleSince=0
   ws.send(JSON.stringify(this.view(null,now)))
   return
  }
  if(info.op==='create'){
   if(!g){
    const label=Array.from(info.title.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 _!.-]/gu,'').trim()).slice(0,20).join('')
    this.g={code:info.code,title:label||'고척돔 '+info.code.slice(-4),listed:info.listed,host:info.key,ids:[info.key],
     users:{[info.key]:{t:now,p:[],b:0,nickname:info.nick,number:info.number,team:info.team,owner:info.owner}},phase:'ready',rev:0,event:[],calls:[],seq:0,count:[0,0]}
    if(this.env.DB)this.background(()=>this.env.DB.prepare('DELETE FROM rooms WHERE updated<?').bind(now-3600000).run())
   }else if(!g.users[info.key])return deny(4404,'taken')
  }else if(info.op==='join'){
   if(!g)return deny(4404,'room')
   if(!g.users[info.key]){
    if(!this.hostLive(now))return deny(4404,'room')
    const twin=g.ids.find(k=>g.users[k].owner===info.owner)
    if(twin){
     // A live duplicate is refused. A dead one (refreshed tab) is replaced.
     if(this.connected(twin)||twin===g.host)return deny(4409,'duplicate')
     this.remove(twin,now)
    }
    // Only the pitcher and the batter take part. Everyone else watches from the stands.
    if(g.ids.length>=2)return deny(4404,'full')
    g.users[info.key]={t:now,p:[],b:0,nickname:info.nick,number:info.number,team:info.team,owner:info.owner};g.ids.push(info.key)
    if(g.ids.length===2)this.reset(now)
   }
  }else return deny(4400,'op')
  const u=this.g.users[info.key]
  // A newer socket for the same player replaces the older one.
  for(const w of this.sockets())if(w!==ws){const a=this.att(w);if(!a.watch&&a.key===info.key){try{w.close(4000,'replaced')}catch{}}}
  u.off=0;u.t=now;u.nickname=info.nick;u.number=info.number;u.team=info.team
  attach({key:info.key,watch:false,exp:info.exp})
  this.idleSince=0
  this.commit(now)
 }
 // Lobby bookkeeping must never delay or break gameplay.
 background(job){
  try{this.ctx.waitUntil(Promise.resolve(job()).catch(()=>{}))}catch{}
 }
 // ---- time-driven rules; called before any state decision ----
 tick(now){
  const g=this.g;let changed=false
  for(const k of [...g.ids])if(k!==g.host&&!this.connected(k)&&now-(g.users[k].off||g.users[k].t)>GRACE){this.remove(k,now);changed=true}
  if(g.duel){
   const d=g.duel
   if(d.open&&g.phase==='hit'&&g.hrAt&&now>=g.hrAt){this.duelEnd(now,'hr',4);changed=true}
   else if(d.open&&g.phase==='hit'&&now-g.hitAt>DUEL.stall){const b=g.users[g.ids[1]]?.b||0;this.duelEnd(now,b?'run':'out',b);changed=true}
   else if(g.phase==='duelEnd'&&now>=d.next){g.ids.push(g.ids.shift());this.reset(now);d.open=true;this.holdRunner(0);changed=true}
   if(d.pick&&now>=d.pick.due+TOSS_GRACE){
    const k=g.ids[1],from=d.at[k],out=leadAt(d.lead,d.pick.due)>.15
    if(out)d.at[k]=0
    this.note(out?'pickout':'pickoff',from,d.at[k]);this.holdRunner(d.picks);changed=true
   }
   if(d.steal&&now>=d.steal.due&&g.phase!=='hit'&&g.phase!=='pitch'){this.settleSteal();changed=true}
  }
  // The runner gets a little grace for the trip of their last message.
  if(g.phase==='hit'&&g.toss&&now>=g.toss.due+TOSS_GRACE){this.playOver(now);changed=true}
  if(g.phase==='hit'&&g.plan&&!g.toss&&now>=g.hitAt+g.plan.t*1000){
   const p=g.plan
   if(p.fly){this.phase('out',[],now);this.duelEnd(now,'out',0)}
   else this.throwTo(p.x,p.z,FIELD_PICK,now)
   changed=true
  }
  if(g.phase==='hit'&&g.rule&&now>=g.rule.due&&['double','foul'].includes(g.rule.type)){
   const second=g.users[g.ids[1]]
   if(second)second.b=g.rule.type==='double'?2:0
   g.calls=[];this.phase(g.rule.type,[],now);changed=true
   // A foul is a strike until there are two.
   if(g.rule.type==='foul'){if(g.duel)this.holdRunner(g.duel.picks);const c=g.count||(g.count=[0,0]);if(c[1]<2)c[1]++}
   else this.duelEnd(now,'double',2)
  }
  return changed
 }
 phase(p,data,now){const g=this.g;g.changed=now;g.rev++;g.phase=p;g.event=data;g.res=null;g.toss=g.plan=null}
 // A grounder in hand is thrown to the bag ahead of the batter.
 throwTo(x,z,pause,now){
  const g=this.g,bag=g.users[g.ids[1]]?.b||0
  if(g.rule?.type==='double')g.rule=null
  g.toss={at:now,due:now+Math.round((throwTime(x,z,bag)+pause)*1000),bag,x,z,ai:!!pause}
 }
 // The ball has beaten the runner to the next bag: the batter keeps the bases already touched.
 playOver(now){
  const b=this.g.users[this.g.ids[1]]?.b||0
  this.phase(b?'end':'out',[],now);this.duelEnd(now,b?'run':'out',b)
 }
 reset(now,p='ready'){
  const g=this.g
  this.phase(p,[],now);g.rule=null;g.hrAt=0;g.calls=[]
  // The count carries over from pitch to pitch; any other reset starts a new at-bat.
  if(p!=='pitch')g.count=[0,0]
  for(const u of Object.values(g.users))u.b=0
 }
 // Baserunning race. The two players bat in turn, and each keeps one runner on base between their own at-bats.
 // The bases taken in an at-bat are added to that runner, and the first runner home wins.
 duelStart(now){
  const g=this.g
  // In a rematch the loser bats first.
  if(g.phase==='duelDone'&&g.event[3]===1)g.ids.push(g.ids.shift())
  g.duel={n:0,open:true,next:0,at:{},seq:0}
  this.holdRunner(0)
  this.reset(now)
 }
 // Puts the runner back on the bag. `picks` counts the throws over in this at-bat.
 holdRunner(picks){const d=this.g.duel;d.lead={m:0,dir:-1,t:0};d.pick=d.steal=null;d.picks=picks}
 note(kind,from,to){const d=this.g.duel;d.note={id:++d.seq,kind,from,to}}
 settleSteal(){
  const g=this.g,d=g.duel,k=g.ids[1],from=d.at[k]
  d.at[k]=d.steal.ok?from+1:0
  this.note(d.steal.ok?'steal':'caught',from,d.at[k]);this.holdRunner(d.picks)
 }
 duelEnd(now,kind,bases){
  const g=this.g,d=g.duel,k=g.ids[1],other=g.ids[0]
  if(!d?.open||!k)return
  // A runner who was already going takes an extra base on a hit; on a strikeout the steal stands by itself.
  if(d.steal){if(kind==='K')this.settleSteal();else if(bases&&!['BB','HBP'].includes(kind))bases++}
  const from=d.at[k]||0,to=Math.min(4,from+bases)
  d.at[k]=to;d.open=false;d.n++;d.next=now+DUEL.gap;this.holdRunner(0)
  // Both players get the same number of at-bats. 0/1: that slot has won, 2: both are home, 3: one last at-bat.
  let win=-1
  if(d.n%2){if(to===4)win=3}
  else if(to===4&&d.at[other]===4){win=2;d.at[k]=d.at[other]=3}
  else if(to===4)win=1
  else if(d.at[other]===4)win=0
  this.phase(win===0||win===1?'duelDone':'duelEnd',[PLAY[kind],from,to,win],now)
 }
 remove(k,now){
  const g=this.g,i=g.ids.indexOf(k)
  if(i<0)return
  g.ids.splice(i,1);delete g.users[k];this.pos.delete(k)
  if(i<2)g.duel=null
  for(const w of this.ctx.getWebSockets(k))try{w.close(1000,'left')}catch{}
  if(i<2)this.reset(now)
 }
 // ---- messages ----
 webSocketMessage(ws,raw){
  if(typeof raw!=='string'||raw.length>1200)return
  let m
  try{m=JSON.parse(raw)}catch{return}
  if(!m||typeof m!=='object')return
  const now=Date.now(),a=this.att(ws)
  if(!this.g)return ws.close(4404,'gone')
  if(!(a.exp>now))return ws.close(4401,'expired')
  if(m.t==='k'){ws.send(JSON.stringify({t:'k',c:m.c,s:now}));return}
  if(a.watch)return
  if(m.t==='p')this.pose(a.key,m.p,now)
  else if(m.t==='a')this.act(ws,a.key,m,now)
 }
 pose(key,p,now){
  const g=this.g,i=g.ids.indexOf(key)
  if(i<0||i>1||!poseOK(p))return
  const last=this.pos.get(key)
  if(last&&now-last.t<12)return
  this.pos.set(key,{p,t:now})
  this.fan(JSON.stringify({t:'p',i,p,s:now}),key)
 }
 fan(text,skip){
  for(const w of this.sockets()){const a=this.att(w);if(!a.watch&&a.key===skip)continue;w.send(text)}
 }
 ack(ws,id){if(open(ws))ws.send(JSON.stringify({t:'ack',id}))}
 act(ws,key,m,now){
  const g=this.g,{ids,users}=g,op=m.op,pose=m.pose??[],event=m.event??[],rev=m.rev
  if(!OPS.has(op)||!poseOK(pose)||!poseOK(event)||!users[key])return this.ack(ws,m.id)
  const before=JSON.stringify(g)
  this.tick(now)
  const u=users[key]
  if(!u)return this.ack(ws,m.id)
  const host=key===g.host,i=ids.indexOf(key),p=g.phase
  if(i>1&&op!=='leave')return this.ack(ws,m.id)
  const online=ids.length>1&&ids.slice(0,2).every(k=>k===key||this.connected(k))
  if(op==='leave'){
   if(host)return this.destroy(4410,'closed')
   this.remove(key,now)
  }else{
   u.p=pose;u.t=now
   this.pos.set(key,{p:pose,t:now});this.fan(JSON.stringify({t:'p',i,p:pose,s:now}),key)
   if(rev===g.rev){
    if(host&&op==='duel'&&online&&!['hit','pitch'].includes(p)&&(!g.duel||p==='duelDone'))this.duelStart(now)
    else if(host&&op==='duel'&&g.duel){g.duel=null;this.reset(now)}
    else if(host&&op==='reset'){g.duel=null;this.reset(now)}
    else if(online&&op==='swap'&&!['hit','pitch','duelEnd','duelDone'].includes(p)&&!g.duel&&i<2){ids.push(ids.shift());this.reset(now)}
    else if(op==='lead'&&i===1&&g.duel?.open&&IDLE.includes(p)&&!g.duel.steal&&[1,2].includes(g.duel.at[key])){
     const l=g.duel.lead,dir=l.dir>0?-1:1
     if(dir<0||!g.duel.pick)g.duel.lead={m:leadAt(l,now),dir,t:now}
    }
    else if(op==='pick'&&i===0&&g.duel?.open&&IDLE.includes(p)&&!g.duel.steal&&!g.duel.pick&&g.duel.picks<2&&[1,2].includes(g.duel.at[ids[1]])&&Math.hypot(pose[0],pose[2]-32.6)<1){
     const bag=g.duel.at[ids[1]]-1
     g.duel.picks++;g.duel.pick={bag,at:now,due:now+Math.round(pickTime(bag)*1000)}
    }
    else if(online&&op==='pitch'&&i===0&&!g.duel?.pick&&!g.duel?.steal&&!['hit','pitch','duelEnd','duelDone'].includes(p)&&Math.hypot(pose[0],pose[2]-32.6)<1&&(event.length===4||event.length===5&&[0,1,2].includes(event[4]))&&(event[0]===-2&&event[1]===1||event.slice(0,2).every(n=>Number.isInteger(n)&&n>=-1&&n<=3))&&event.slice(2,4).every(n=>n>=.16&&n<=1.8)){
     const rhythm=cadence(event[2],event[3],u.tempo)
     const at=this.pos.get(ids[1])?.p||users[ids[1]].p,boxed=at.length>2&&Math.abs(at[0])>=.32&&Math.abs(at[0])<=1.54&&at[2]>=50&&at[2]<=51.84
     u.tempo=rhythm.tempo;this.reset(now,'pitch');g.stance=boxed?at[0]:-.82
     // Column -2 is thrown at the batter on purpose, wherever they stand.
     const target=event[0]===-2?[1,1,rhythm.error]:[event[0],event[1],rhythm.error],spot=locate(target)
     if(event[0]===-2){spot[0]+=g.stance;spot[3]=-2}
     g.event=[...spot,event[2]+event[3],event[4]||0]
     const d=g.duel,from=d?.at[ids[1]]||0
     if(d?.open&&[1,2].includes(from)){
      const m=leadAt(d.lead,now),release=now+Math.min(2.5,Math.max(.45,event[2]+event[3]))*1000
      this.holdRunner(d.picks)
      if(m>=STEAL_LEAD)d.steal={from,m,ok:stealSafe(from,m,event[4]||0),go:release,due:release+(27.4-m)/STEAL_PACE*1000}
     }
    }
    else if(i===1&&p==='pitch'&&op==='hit'&&event.length===6&&inside(g.event)){
     this.phase('hit',event,now)
     const ruling=traceHit(event)
     if(!['foul'].includes(ruling.type))g.count=[0,0]
     g.rule={type:ruling.type,due:now+ruling.time*1000}
     const t=['hr','roofHR'].includes(ruling.type)?ruling.time:0
     g.hrAt=t?now+Math.round(t*1000):0;g.hitAt=now;g.plan=fieldPlan(event)
    }
    else if(i===1&&p==='pitch'&&op==='miss'){
     const swung=!!event[0],pitch=g.event,c=g.count||(g.count=[0,0])
     const plunk=!swung&&!inside(pitch)&&bodyHit(pitch,pose),leaned=plunk&&Math.sign(pose[0])===Math.sign(g.stance)&&Math.abs(pose[0])<Math.abs(g.stance)-.2
     this.phase('miss',[...pitch.slice(0,6),+swung],now)
     // Hit by a pitch: first base, unless the batter leaned into it.
     if(plunk&&!leaned){g.res='HBP';g.count=[0,0];this.duelEnd(now,'HBP',1);c[0]=c[1]=0}
     else if(swung||inside(pitch))c[1]++;else c[0]++
     if(leaned)g.res='lean'
     if(c[1]>=3||c[0]>=4){g.res=c[1]>=3?'K':'BB';g.count=[0,0];this.duelEnd(now,g.res,g.res==='BB'?1:0)}
    }
    else if(i===0&&p==='hit'&&op==='out'&&!g.hrAt&&!g.toss){
     // A caught fly is an out. A grounder is thrown to the next bag, and the runner may still beat the throw.
     if(event[0]){this.phase('out',[],now);this.duelEnd(now,'out',0)}
     else this.throwTo(pose[0],pose[2],0,now)
    }
    else if(i===1&&p==='hit'&&op==='stop'&&u.b&&!g.plan?.fly&&!g.hrAt&&!['double','foul'].includes(g.rule?.type)){this.phase('end',[],now);this.duelEnd(now,'run',u.b)}
    else if(op==='base'&&p==='hit'&&i===1&&!['double','foul'].includes(g.rule?.type)&&u.b<4&&event[0]===u.b+1){
     const [X,Z]=BAGS[u.b]
     if(Math.hypot(pose[0]-X,pose[2]-Z)<=bagRadius(!!pose[4])&&pose[1]<.32){
      g.calls.push([++g.seq,i+1,++u.b]);g.calls=g.calls.slice(-30)
      const home=g.duel?.open&&(g.duel.at[key]||0)+u.b+(g.duel.steal?1:0)>=4&&!g.plan?.fly
      if(u.b===4||home||g.toss){this.phase('end',[],now);this.duelEnd(now,'run',u.b)}
     }
    }
   }
  }
  if(before!==JSON.stringify(g))this.commit(now)
  this.ack(ws,m.id)
 }
 // ---- push ----
 view(key,now){
  const g=this.g,{ids,users}=g,slot=key==null?-1:ids.indexOf(key)
  return {
   t:'s',rev:g.rev,phase:g.phase,event:g.event,calls:g.calls,ruling:g.rule?.type,count:g.count||[0,0],res:g.res||null,title:g.title||'고척돔',listed:g.listed===true,
   toss:g.toss?{bag:g.toss.bag,x:g.toss.x,z:g.toss.z,ms:g.toss.due-g.toss.at,hold:.7+(g.toss.ai?FIELD_PICK:0)}:null,duel:g.duel?{n:g.duel.n,at:g.ids.slice(0,2).map(k=>g.duel.at[k]||0),
    lead:{m:leadAt(g.duel.lead,now),dir:g.duel.lead.dir},picks:2-g.duel.picks,note:g.duel.note||null,
    pick:g.duel.pick?{bag:g.duel.pick.bag,ms:g.duel.pick.due-g.duel.pick.at,age:now-g.duel.pick.at}:null,
    steal:g.duel.steal?{from:g.duel.steal.from,m:g.duel.steal.m,wait:g.duel.steal.go-now}:null}:null,serverTime:now,changed:g.changed||now,hr:!!g.hrAt&&now>=g.hrAt,host:key!=null&&key===g.host,slot,tempo:slot>=0?users[key].tempo||0:0,
   online:ids.length>1&&ids.slice(0,2).every(k=>this.connected(k)),
   players:ids.map(k=>{
    const live=this.pos.get(k),src=live&&live.t>users[k].t?live:users[k]
    return {nickname:users[k].nickname,number:users[k].number,team:users[k].team,p:src.p,t:src.t,b:users[k].b,active:this.connected(k)}
   })
  }
 }
 push(now){
  for(const w of this.sockets()){
   const a=this.att(w)
   w.send(JSON.stringify(this.view(a.watch?null:a.key,now)))
  }
 }
 commit(now){
  this.ctx.storage.put('g',this.g,{allowUnconfirmed:true}).catch?.(()=>{})
  this.push(now);this.publish(now);this.plan(now)
 }
 // Lobby registry in D1: written in the background, never on the gameplay path.
 publish(now,force=false){
  const g=this.g
  if(!g||!this.env.DB)return
  const row=[g.code,g.title,g.listed?1:0,g.phase,g.ids.filter(k=>this.connected(k)).length,this.hostLive(now)?1:0]
  const sig=row.join('|')
  if(!force&&sig===this.registry.sig&&now-this.registry.at<HEARTBEAT-500)return
  this.registry={sig,at:now}
  this.background(()=>this.env.DB.prepare('INSERT INTO rooms(code,title,listed,phase,occupants,host_on,updated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET title=excluded.title,listed=excluded.listed,phase=excluded.phase,occupants=excluded.occupants,host_on=excluded.host_on,updated=excluded.updated').bind(...row,now).run())
 }
 plan(now){
  const g=this.g
  if(!g)return
  let next=now+HEARTBEAT
  if(g.phase==='hit'&&g.rule&&['double','foul'].includes(g.rule.type)&&g.rule.due>now)next=Math.min(next,g.rule.due)
  if(g.hrAt>now)next=Math.min(next,g.hrAt)
  const due=g.duel?.open&&g.phase==='hit'?g.hitAt+DUEL.stall+1:g.phase==='duelEnd'?g.duel.next:0
  if(due>now)next=Math.min(next,due)
  if(g.duel?.pick)next=Math.min(next,g.duel.pick.due+TOSS_GRACE)
  if(g.duel?.steal&&g.duel.steal.due>now)next=Math.min(next,g.duel.steal.due)
  if(g.phase==='hit'&&g.plan&&!g.toss)next=Math.min(next,g.hitAt+g.plan.t*1000)
  if(g.phase==='hit'&&g.toss)next=Math.min(next,g.toss.due+TOSS_GRACE)
  this.ctx.storage.setAlarm(Math.max(next,now+1)+1)
 }
 async alarm(){
  const now=Date.now()
  await this.ready
  if(!this.g)return
  if(!this.sockets().length){
   this.idleSince||=now
   if(now-this.idleSince>GRACE)return this.destroy()
  }
  this.tick(now)
  this.ctx.storage.put('g',this.g,{allowUnconfirmed:true}).catch?.(()=>{})
  this.push(now);this.publish(now,true);this.plan(now)
 }
 webSocketClose(ws){this.dropped(ws)}
 webSocketError(ws){this.dropped(ws)}
 dropped(ws){
  const a=this.att(ws),g=this.g,now=Date.now()
  try{ws.close(1000,'bye')}catch{}
  if(!g||a.watch)return
  const u=g.users[a.key]
  if(u&&!this.connected(a.key)){u.off=now;this.commit(now)}
 }
 destroy(code=4410,why='closed'){
  const g=this.g
  for(const w of this.ctx.getWebSockets())try{w.close(code,why)}catch{}
  if(g&&this.env.DB)this.background(()=>this.env.DB.prepare('DELETE FROM rooms WHERE code=?').bind(g.code).run())
  this.g=null;this.pos.clear()
  this.ctx.storage.deleteAlarm?.()
  this.ctx.storage.deleteAll?.()
 }
}
