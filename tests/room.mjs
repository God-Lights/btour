import assert from 'node:assert/strict'
import {fakeContext,fakeDB,connect,FakeSocket} from './fakes.mjs'
const {Room}=await import(process.cwd()+'/dist/server/index.js')
const {roomContact,buntContact,traceHit,fieldPlan,inside,locate,steadyMouse}=await import(process.cwd()+'/client/control.mjs')
{
 // A stray jump of the locked mouse is dropped; slow turns, fast flicks and reversals come through in full.
 const play=list=>{const f=steadyMouse();let sum=0;list.forEach((m,i)=>{sum+=f(m,0,i*16)[0]});return sum}
 assert.equal(play([4,5,-620,6,5]),20)
 assert.equal(play([90,120,-600,110]),320)
 assert.equal(play([3,4,2]),9)
 assert.equal(play([5,60,220,400,300,80]),1065)
 assert.equal(play([400,380,200]),980)
 assert.equal(play([60,200,-140,-160]),-40)
}
// --- contact: timing decides the hit
{
 const kind=(mode,t)=>traceHit([0,1.08,50.8,...roomContact(mode,t,[0,1.08])]).type
 assert(/hr/i.test(kind('normal',0)));assert(/hr/i.test(kind('loft',0)))
 for(const t of [.15,.3,.5,.8,-.3,-.8])assert.equal(kind('normal',t),'live','timing '+t+' stays in play')
 assert.equal(kind('normal',2),'foul')
 const pace=t=>Math.hypot(...buntContact(t,0));assert(pace(0)<pace(.3)&&pace(.3)<pace(.8),'better timing deadens a bunt')
 console.log('contact curve OK')
}
// --- strike zone: any touch counts, and pitches aimed off the zone in rhythm stay balls
{
 for(const p of [[0,.9],[.255,.9],[.35,.9],[-.35,.9],[0,1.38],[0,.43],[.32,1.34]])assert(inside(p),'strike '+p)
 for(const p of [[.37,.9],[-.37,.9],[0,1.39],[0,.42],[.34,1.37]])assert(!inside(p),'ball '+p)
 for(let c=-1;c<4;c++)for(let r=-1;r<4;r++)for(let i=0;i<200;i++)assert.equal(inside(locate([c,r,0])),c>=0&&c<3&&r>=0&&r<3,'cell '+[c,r])
 console.log('strike zone edges OK')
}
let clock=1e12;Date.now=()=>clock
async function setup(){
 const ctx=fakeContext(),db=fakeDB(),room=new Room(ctx,{DB:db})
 await room.ready
 return {ctx,db,room,go:(ws,m)=>room.webSocketMessage(ws,JSON.stringify(m))}
}
const act=(go,ws,op,event=[],pose=[0,0,0,0],rev)=>go(ws,{t:'a',id:++act.n,op,event,pose,rev:rev??ws.last('s').rev})
act.n=0

// --- creation, joining, duplicate prevention, privacy
{
 const {ctx,db,room,go}=await setup()
 const a=connect(room,ctx,{id:1,op:'create',title:'테스트 방!'}),b=connect(room,ctx,{id:2})
 assert.equal(a.last('s').slot,0);assert.equal(b.last('s').slot,1)
 assert.equal(a.last('s').title,'테스트 방!');assert.equal(a.last('s').host,true);assert.equal(b.last('s').host,false)
 assert.deepEqual(b.last('s').players.map(p=>p.nickname),['선수1','선수2'])
 assert.deepEqual(b.last('s').players.map(p=>[p.number,p.team]),[[1,'blue'],[2,'green']],'uniform data is shared with the room')
 const text=JSON.stringify(b.sent);assert(!text.includes('owner')&&!text.includes('1'.repeat(32)),'no owner or room keys are sent')
 const dup=connect(room,ctx,{id:3})
 // Another tab of the same account is refused. Account ids derive from the owner string.
 const same=new FakeSocket();ctx.acceptWebSocket(same,['x'.repeat(32)])
 room.admit(same,{op:'join',code:'ABCD1234',key:'x'.repeat(32),owner:'owner1',nick:'선수1',exp:clock+1e6})
 assert.equal(same.closed,4409)
 assert.equal(dup.closed,4404,'a third player is refused: only pitcher and batter play')
 const missing=await setup();const orphan=connect(missing.room,missing.ctx,{id:9})
 assert.equal(orphan.closed,4404)
 const row=db.raw.prepare('SELECT * FROM rooms').get()
 assert.equal(row.code,'ABCD1234');assert.equal(row.listed,1);assert.equal(row.host_on,1);assert.equal(row.occupants,2)
 console.log('create, join, duplicate refusal, privacy, lobby index OK')
}
// --- positions are relayed immediately, not stored first
{
 const {ctx,room,go}=await setup()
 const a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2}),w=connect(room,ctx,{id:5,watch:true})
 go(a,{t:'p',p:[1,0,2,.5,0,0,0]})
 assert.deepEqual(b.last('p'),{t:'p',i:0,p:[1,0,2,.5,0,0,0],s:clock})
 assert.equal(w.of('p').length,1);assert.equal(a.of('p').length,0,'sender does not get its own echo')
 clock+=5;go(a,{t:'p',p:[9,0,9,0,0,0,0]});assert.equal(b.of('p').length,1,'burst faster than 12 ms is dropped')
 clock+=50;go(a,{t:'p',p:[9,0,9,0,0,0,0]});assert.equal(b.of('p').length,2)
 go(a,{t:'p',p:[1e9]});go(a,{t:'p',p:'x'});go(a,'not json');room.webSocketMessage(a,'x'.repeat(2000));assert.equal(b.of('p').length,2,'bad input ignored')
 go(w,{t:'a',id:1,op:'reset',event:[],pose:[],rev:0});assert.equal(w.of('ack').length,0,'spectators cannot act')
 const ping=(go(b,{t:'k',c:123}),b.last('k'));assert.equal(ping.c,123)
 console.log('position relay, rate limit, validation, spectator read-only OK')
}
// --- pitch, hit, order of bases, revision checks
{
 const {ctx,room,go}=await setup()
 const a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2})
 const rev0=a.last('s').rev
 act(go,b,'pitch',[1,1,.5,.5],[0,0,32.6,0]);assert.equal(a.last('s').phase,'ready','batter cannot pitch')
 act(go,a,'pitch',[1,1,.5,.5],[0,0,40,0]);assert.equal(a.last('s').phase,'ready','pitcher must stand on the mound')
 act(go,a,'pitch',[1,1,.5,.5],[0,0,32.6,0],rev0+7);assert.equal(a.last('s').phase,'ready','stale revision refused')
 assert.equal(a.of('ack').length+b.of('ack').length,3,'every action is acknowledged, accepted or not')
 act(go,a,'pitch',[1,1,.5,.5],[0,0,32.6,0])
 assert.equal(a.last('s').phase,'pitch');assert.equal(b.last('s').phase,'pitch');assert(b.last('s').rev>rev0)
 assert.equal(b.last('s').event.length,7)
 act(go,b,'hit',[0,1,51,0,5,-20])
 assert.equal(b.last('s').phase,'hit');assert.equal(a.last('s').phase,'hit')
 // Ball and strike count: a taken pitch in the zone, a swing and a miss, then strike three; the count resets after the strikeout.
 {
  const {ctx,room,go}=await setup()
  const a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2})
  for(let k=1;k<=3;k++){
   act(go,a,'pitch',[1,1,.5,.5],[0,0,32.6,0]);act(go,b,'miss',[k%2])
   const s=b.last('s');assert.equal(s.phase,'miss')
   if(k<3){assert.deepEqual(s.count,[0,k]);assert.equal(s.res,null)}else{assert.equal(s.res,'K');assert.deepEqual(s.count,[0,0],'strikeout clears the count')}
  }
 }
 // Bases must be touched in order and near the bag.
 act(go,b,'base',[2],[0,0,12.2,0]);assert.equal(b.last('s').calls.length,0,'out of order')
 act(go,b,'base',[1],[10,0,10,0]);assert.equal(b.last('s').calls.length,0,'too far from the bag')
 act(go,a,'base',[1],[19.4,0,31.6,0]);assert.equal(b.last('s').calls.length,0,'only the batter runs')
 act(go,b,'base',[1],[19.4,0,31.6,0]);assert.deepEqual(b.last('s').calls.map(c=>c.slice(1)),[[2,1]])
 // Baserunning race: players bat in turn, runners stay on base between at-bats, and the first one home wins.
 {
  const BAG=[[19.4,0,31.6,0],[0,0,12.2,0],[-19.4,0,31.6,0],[0,0,51,0]]
  const start=async()=>{
   const {ctx,room,go}=await setup()
   const a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2})
   act(go,a,'duel')
   const s=()=>a.last('s'),roles=()=>s().slot===0?[a,b]:[b,a]
   return {room,a,b,s,go,roles,
    hit:(v=[0,1,50,0,3,-20])=>{const [p,q]=roles();act(go,p,'pitch',[1,1,.5,.5],[0,0,32.6,0]);act(go,q,'hit',v);assert.equal(s().phase,'hit')},
    run:n=>{const q=roles()[1];for(let k=1;k<=n;k++)act(go,q,'base',[k],BAG[k-1])},
    stop:()=>act(go,roles()[1],'stop'),field:fly=>act(go,roles()[0],'out',[+fly],[0,0,20,0]),
    beaten:async()=>{assert.equal(s().phase,'hit','the runner keeps going while the ball is in the air');clock+=s().toss.ms+200;await room.alarm()},
    next:async()=>{clock+=4100;await room.alarm();assert.equal(s().phase,'ready')},
    // bases of [a, b] whatever their current slots
    at:()=>s().slot===0?s().duel.at:[...s().duel.at].reverse()}
  }
  const g=await start(),ev=(...e)=>assert.deepEqual(g.s().event,e)
  const strikeout=()=>{for(let n=0;n<3;n++){const [p,q]=g.roles();act(g.go,p,'pitch',[1,1,.5,.5],[0,0,32.6,0]);act(g.go,q,'miss',[1])}}
  // Beating a throw home from third, and advancing `n` bases in an at-bat.
  const single=n=>{g.hit();g.run(n);if(g.s().phase==='hit')g.stop()}
  assert.deepEqual(g.at(),[0,0])
  single(1);ev(1,0,1,-1);assert.deepEqual(g.at(),[0,1],'b singles')
  await g.next();assert.equal(g.s().slot,1,'a bats next')
  act(g.go,g.a,'swap');assert.equal(g.s().slot,1,'no manual swap during a race')
  g.hit();g.run(1);g.field(true);ev(0,0,0,-1)
  await g.next()
  g.hit();g.run(2);g.field(false);assert.equal(g.s().toss.bag,2,'thrown to third');await g.beaten();ev(1,1,3,-1);assert.deepEqual(g.at(),[0,3])
  await g.next()
  g.hit();g.field(false);await g.beaten();ev(0,0,0,-1)
  await g.next()
  // The first batter comes home: the other player still has one at-bat.
  g.hit();g.run(1);ev(1,3,4,3);assert.equal(g.s().phase,'duelEnd','one last at-bat')
  await g.next();strikeout();ev(3,0,0,0);assert.equal(g.s().phase,'duelDone','the last at-bat came up short')
  act(g.go,g.a,'duel');assert.equal(g.s().phase,'ready');assert.deepEqual(g.at(),[0,0]);assert.equal(g.s().slot,1,'the loser bats first in a rematch')
  g.hit();g.field(false);clock+=500;act(g.go,g.roles()[1],'base',[1],BAG[0]);ev(1,0,1,-1)
  await g.next();strikeout();ev(3,0,0,-1)
  await g.next()
  const homer=async()=>{g.hit([0,1,50,0,24,-38]);assert.equal(g.s().phase,'hit');clock+=9000;await g.room.alarm()}
  await homer();ev(2,1,4,3)
  await g.next();await homer();ev(2,0,4,2);assert.equal(g.s().phase,'duelEnd');assert.deepEqual(g.at(),[3,3],'both home: extra at-bats from third')
  await g.next();strikeout();await g.next();single(1);ev(1,3,4,1);assert.equal(g.s().phase,'duelDone','the second batter wins at once')
  // --- the computer's fielders: a fly is caught, a grounder is thrown to the next bag
  act(g.go,g.a,'duel')
  const fly=[0,1,50,0,14,-29],roller=[0,1,50,-9,1,-24]
  assert.equal(fieldPlan(fly).fly,true);assert.equal(fieldPlan(roller).fly,false)
  g.hit(fly);g.run(1);g.stop();assert.equal(g.s().phase,'hit','no stopping under a fly ball')
  clock+=fieldPlan(fly).t*1000+20;await g.room.alarm();ev(0,0,0,-1)
  await g.next()
  g.hit(roller);assert.equal(g.s().toss,null);clock+=fieldPlan(roller).t*1000+20;await g.room.alarm()
  assert.equal(g.s().toss.bag,0,'thrown to first');await g.beaten();ev(0,0,0,-1)
  // --- leading off, the pickoff and the steal
  await g.next();single(1);await g.next();strikeout();await g.next()
  const pitcher=()=>g.roles()[0],runner=()=>g.roles()[1],duel=()=>g.s().duel
  const throwOver=()=>act(g.go,pitcher(),'pick',[],[0,0,32.6,0])
  assert.equal(duel().at[1],1);act(g.go,runner(),'lead');clock+=1500;throwOver()
  assert.equal(duel().pick.bag,0);assert.equal(duel().picks,1)
  act(g.go,pitcher(),'pitch',[1,1,.5,.5],[0,0,32.6,0]);assert.notEqual(g.s().phase,'pitch','no pitch during a pickoff')
  act(g.go,runner(),'lead');clock+=1300;await g.room.alarm();assert.equal(duel().note.kind,'pickoff');assert.equal(duel().at[1],1,'back in time')
  act(g.go,runner(),'lead');clock+=3000;throwOver();clock+=1300;await g.room.alarm()
  assert.equal(duel().note.kind,'pickout');assert.equal(duel().at[1],0,'picked off')
  throwOver();assert.equal(duel().pick,null,'nobody on base')
  single(1);await g.next();strikeout();await g.next()
  assert.equal(duel().at[1],1);act(g.go,runner(),'lead');clock+=3500
  act(g.go,pitcher(),'pitch',[1,1,.5,.5],[0,0,32.6,0]);assert.equal(duel().steal.from,1);act(g.go,runner(),'miss',[1])
  clock+=4000;await g.room.alarm();assert.equal(duel().note.kind,'steal');assert.equal(duel().at[1],2,'second base stolen')
  // from second the throw to third is short
  act(g.go,runner(),'lead');clock+=3500;act(g.go,pitcher(),'pitch',[1,1,.5,.5],[0,0,32.6,0]);act(g.go,runner(),'miss',[0])
  clock+=4000;await g.room.alarm();assert.equal(duel().note.kind,'caught');assert.equal(duel().at[1],0)
  act(g.go,g.a,'reset');assert.equal(g.s().duel,null,'reset ends the race')
  // an at-bat nobody finishes ends by itself
  act(g.go,g.a,'duel');g.hit();g.run(1);clock+=46000;await g.room.alarm();ev(1,0,1,-1)
  act(g.go,g.a,'duel');assert.equal(g.s().duel,null,'the host can stop the race')
 }
 console.log('pitch rules, hit, stale revision, base order and baserunning race OK')
}
// --- hit by a pitch
{
 const M=[0,0,32.6,0],BOX=[-.82,0,51.25,0],random=Math.random
 const start=async race=>{
  const {ctx,room,go}=await setup(),a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2})
  if(race)act(go,a,'duel');go(b,{t:'p',p:BOX})
  return {a,go,at:(from,aim=[-2,1,.5,.5])=>{const [p,q]=a.last('s').slot===0?[a,b]:[b,a];clock+=50;go(q,{t:'p',p:from});act(go,p,'pitch',aim,M);return (event,pose)=>{act(go,q,'miss',event,pose);return a.last('s')}}}
 }
 Math.random=()=>.5
 let g=await start(false)
 let s=g.at(BOX)([0],BOX);assert.equal(s.res,'HBP');assert.deepEqual(s.count,[0,0]);assert(Math.abs(s.event[0]+.82)<.1,'thrown at the batter')
 s=g.at([.9,0,51,0])([0],[.9,0,51,0]);assert.equal(s.res,'HBP','follows a batter on the other side of the plate')
 s=g.at(BOX)([0],[-1.4,0,51.25,0]);assert.equal(s.res,null,'dodged');assert.deepEqual(s.count,[1,0],'a dodged pitch is a ball')
 s=g.at(BOX)([1],BOX);assert.equal(s.res,null);assert.deepEqual(s.count,[1,1],'swinging at it is a strike')
 s=g.at([-1.5,0,51.25,0],[3,1,.5,.5])([0],[-.4,0,51.25,0]);assert.equal(s.res,'lean','no base for leaning in');assert.deepEqual(s.count,[2,1])
 s=g.at([-.35,0,51.25,0],[1,1,.5,.5])([0],[-.35,0,51.25,0]);assert.deepEqual(s.count,[2,2],'a strike is a strike even close to the body')
 act(g.go,g.a,'pitch',[-2,2,.5,.5],M);assert.equal(g.a.last('s').phase,'miss','no other cells off the grid')
 g=await start(true)
 s=g.at(BOX)([0],BOX);assert.equal(s.phase,'duelEnd');assert.deepEqual(s.event,[6,0,1,-1],'a race runner is sent to first')
 Math.random=random
 console.log('hit by a pitch: on purpose, dodged, leaned in, swung at OK')
}
// --- leaving, disconnect grace, host closing, expiry
{
 const {ctx,db,room,go}=await setup()
 const a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2})
 clock+=100;b.close();room.webSocketClose(b)
 assert.equal(a.last('s').players[1].active,false,'peers learn about a drop at once')
 clock+=29000;room.alarm();assert.equal(a.last('s').players.length,2)
 clock+=2000;await room.alarm();assert.equal(a.last('s').players.length,1,'dropped player removed after 30 s')
 const b2=connect(room,ctx,{id:2});assert.equal(b2.last('s').slot,1)
 act(go,b2,'leave');assert.equal(a.last('s').players.length,1)
 assert(ctx.alarm>clock,'an alarm is always scheduled while the room is alive')
 clock+=5;go(a,{t:'a',id:99,op:'leave',event:[],pose:[],rev:0})
 assert([a].every(s=>s.closed===4410),'host leaving closes the room')
 assert.equal(db.raw.prepare('SELECT count(*) n FROM rooms').get().n,0)
 const late=connect(room,ctx,{id:4});assert.equal(late.closed,4404)
 const e=await setup();const x=connect(e.room,e.ctx,{id:1,op:'create',exp:clock+1000});clock+=2000;e.go(x,{t:'p',p:[0,0,0,0]});assert.equal(x.closed,4401)
 console.log('disconnect grace, leave, host close, session expiry OK')
}
// --- spectators and reconnects
{
 const {ctx,room,go}=await setup()
 const a=connect(room,ctx,{id:1,op:'create',listed:false})
 assert.equal(connect(room,ctx,{id:5,watch:true}).closed,4404,'private rooms cannot be watched')
 const b=connect(room,ctx,{id:1,op:'join'});assert.equal(a.closed,4000,'newer socket of the same player wins')
 assert.equal(b.last('s').slot,0)
 const pub=await setup();connect(pub.room,pub.ctx,{id:1,op:'create',listed:true})
 const w=connect(pub.room,pub.ctx,{id:5,watch:true});assert.equal(w.last('s').slot,-1);assert.equal(w.last('s').players.length,1)
 console.log('private rooms, takeover reconnect, spectator view OK')
}
