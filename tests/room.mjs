import assert from 'node:assert/strict'
import {fakeContext,fakeDB,connect,FakeSocket} from './fakes.mjs'
const {Room}=await import(process.cwd()+'/dist/server/index.js')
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
 // Race: bases must be touched in order and near the bag.
 act(go,a,'reset')
 act(go,a,'race');assert.equal(a.last('s').phase,'race')
 act(go,b,'base',[2],[0,0,12.2,0]);assert.equal(b.last('s').calls.length,0,'out of order')
 act(go,b,'base',[1],[10,0,10,0]);assert.equal(b.last('s').calls.length,0,'too far from the bag')
 act(go,b,'base',[1],[19.4,0,31.6,0]);assert.deepEqual(b.last('s').calls.map(c=>c.slice(1)),[[2,1]])
 act(go,b,'base',[2],[0,0,12.2,0]);act(go,b,'base',[3],[-19.4,0,31.6,0]);act(go,b,'base',[4],[0,0,51,0])
 assert.equal(b.last('s').players[1].b,4);assert.equal(b.last('s').phase,'race')
 act(go,a,'base',[1],[19.4,0,31.6,0]);act(go,a,'base',[2],[0,0,12.2,0]);act(go,a,'base',[3],[-19.4,0,31.6,0]);act(go,a,'base',[4],[0,0,51,0])
 assert.equal(a.last('s').phase,'raceEnd')
 // Duel: roles swap every at-bat; the batter is timed from contact to home.
 {
  const {ctx,room,go}=await setup()
  const a=connect(room,ctx,{id:1,op:'create'}),b=connect(room,ctx,{id:2})
  const side=()=>[a,b].map(w=>w.last('s'))
  const bat=(who,pitcher)=>{
   act(go,pitcher,'pitch',[1,1,.5,.5],[0,0,32.6,0]);act(go,who,'hit',[0,1,51,0,5,-20])
  }
  act(go,a,'duel');assert.equal(a.last('s').phase,'ready');assert.deepEqual(a.last('s').duel.t,[[],[]])
  bat(b,a);const t0=clock
  act(go,b,'base',[1],[19.4,0,31.6,0]);act(go,b,'base',[2],[0,0,12.2,0]);act(go,b,'base',[3],[-19.4,0,31.6,0])
  clock=t0+9000;act(go,b,'base',[4],[0,0,51,0])
  assert.equal(a.last('s').phase,'duelEnd');assert.deepEqual(a.last('s').duel.t,[[],[9000]])
  clock+=4100;await room.alarm()
  assert.equal(a.last('s').phase,'ready');assert.equal(a.last('s').slot,1,'roles swapped: a now bats')
  bat(a,b);act(go,b,'out');assert.equal(b.last('s').phase,'duelEnd');assert.deepEqual(b.last('s').duel.t,[[9000],[null]],'a failed to score')
  clock+=4100;await room.alarm()
  for(let k=2;k<6;k++){
   const pitcher=side()[0].slot===0?a:b,batter=pitcher===a?b:a
   for(let n=0;n<3;n++)act(go,pitcher,'pitch',[1,1,.5,.5],[0,0,32.6,0]),act(go,batter,'miss',[1])
   assert.equal(a.last('s').phase,'duelEnd');clock+=4100;await room.alarm()
  }
  assert.equal(a.last('s').phase,'duelDone');assert.equal(a.last('s').duel.n,6)
  act(go,a,'swap');assert.equal(a.last('s').phase,'duelDone','no manual swap during a duel')
  act(go,a,'duel');assert.equal(a.last('s').duel,null,'host can stop the duel')
 }
 console.log('pitch rules, hit, stale revision, race base order and finish and duel OK')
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
