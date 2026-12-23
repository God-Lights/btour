// The computer opponent on a fake clock: two of them play whole races against each other through the real room rules.
import assert from 'node:assert/strict'
import {Room} from '../client/room.mjs'
import {Opponent,seatGame} from '../client/ai.mjs'
import {fakeContext} from './fakes.mjs'
let clock=1e12;Date.now=()=>clock
let seed=20261222;const random=()=>(seed=(seed*16807)%2147483647)/2147483647
Math.random=random
export async function play(a,b,limit=1500){
 const ctx=fakeContext(),room=new Room(ctx,{});await room.ready
 const log=[],queue=[],bots=[new Opponent(a,{random}),new Opponent(b,{random})]
 const seats=bots.map((bot,i)=>{
  const ws={readyState:1,serializeAttachment(){},deserializeAttachment(){return null},close(){this.readyState=3},send(text){const m=JSON.parse(text);if(m.t==='s'){if(!i&&m.rev!==log.at(-1)?.rev)log.push(m);bot.state(m,clock)}}}
  bot.out=m=>queue.push(()=>room.webSocketMessage(ws,JSON.stringify(m)))
  return ws
 })
 seatGame(ctx,room,...seats,{nick:'가',number:1,team:'red'},{nick:'나',number:2,team:'blue'})
 const start=clock
 while(room.g.phase!=='duelDone'){
  clock+=25
  if(ctx.alarm&&ctx.alarm<=clock)await room.alarm()
  if((clock-start)%50===0)for(const bot of bots)bot.tick(clock)
  while(queue.length)queue.shift()()
  if(clock-start>limit*1000)throw Error('a race never ended: '+room.g.phase+' '+JSON.stringify(room.g.duel))
 }
 const w=room.g.event[3],notes=new Map(log.map(v=>v.duel?.note).filter(Boolean).map(n=>[n.id,n.kind]))
 return {winner:room.g.ids[w]==='me'?0:1,seconds:(clock-start)/1000,atBats:room.g.duel.n,log,notes:[...notes.values()]}
}
export async function series(a,b,n){
 const t={wins:0,kinds:Array(7).fill(0),notes:{},seconds:0,atBats:0}
 for(let i=0;i<n;i++){
  const r=await play(a,b);t.wins+=r.winner===0;t.seconds+=r.seconds/n;t.atBats+=r.atBats/n
  for(const v of r.log)if(['duelEnd','duelDone'].includes(v.phase))t.kinds[v.event[0]]++
  for(const k of r.notes)t.notes[k]=(t.notes[k]||0)+1
 }
 return t
}
if(process.argv[2]==='report'){
 const n=+process.argv[3]||60,show=(name,t)=>console.log(name,'first seat wins',Math.round(t.wins/n*100)+'%','sec',Math.round(t.seconds),'at-bats',t.atBats.toFixed(1),'out/run/hr/K/BB/2B/HBP',t.kinds.map(k=>Math.round(k/t.kinds.reduce((a,b)=>a+b)*100)).join(' '),JSON.stringify(t.notes))
 for(const [a,b] of [['easy','easy'],['normal','normal'],['hard','hard'],['normal','easy'],['hard','normal'],['hard','easy']])show(a+' v '+b,await series(a,b,n))
}else{
 for(const level of ['easy','normal','hard']){
  const t=await series(level,level,40)
  assert(t.kinds[0]&&t.kinds[1]&&t.kinds[3],level+' makes outs, takes bases and strikes out')
 }
 const strong=await series('hard','easy',40);assert(strong.wins>=22,'hard beats easy, won '+strong.wins+' of 40')
 console.log('computer opponent plays whole races, harder levels win OK')
}
