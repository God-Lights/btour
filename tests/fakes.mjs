// Minimal stand-ins for the Durable Object runtime. No network, no real accounts, no production data.
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'

export function fakeDB(){
 const db=new DatabaseSync(':memory:')
 db.exec(fs.readFileSync('drizzle/0000_duels.sql','utf8'))
 for(const f of ['0001_scores','0002_combined','0003_display_names','0004_multiplayer','0005_rooms','0006_profiles','0007_clubs'])db.exec(fs.readFileSync('drizzle/'+f+'.sql','utf8'))
 return {raw:db,prepare:s=>({bind:(...a)=>{const p=db.prepare(s);return {first:()=>p.get(...a),all:()=>({results:p.all(...a)}),run:()=>({meta:p.run(...a)})}}})}
}
export class FakeSocket{
 constructor(){this.readyState=1;this.sent=[];this.closed=null;this.attachment=null}
 send(text){if(this.readyState!==1)throw Error('closed');this.sent.push(JSON.parse(text))}
 close(code=1000){this.readyState=3;this.closed=code}
 serializeAttachment(a){this.attachment=structuredClone(a)}
 deserializeAttachment(){return this.attachment}
 of(type){return this.sent.filter(m=>m.t===type)}
 last(type){return this.of(type).at(-1)}
}
export function fakeContext(){
 const store=new Map(),sockets=[],ctx={
  store,alarm:null,sockets,
  storage:{get:async k=>store.get(k),put:async(k,v)=>{if(typeof k==='object')for(const [a,b] of Object.entries(k))store.set(a,structuredClone(b));else store.set(k,structuredClone(v))},list:async({prefix=''}={})=>new Map([...store].filter(([k])=>k.startsWith(prefix))),delete:async keys=>{for(const k of [].concat(keys))store.delete(k)},setAlarm:t=>{ctx.alarm=t},deleteAlarm:()=>{ctx.alarm=null},deleteAll:async()=>store.clear()},
  blockConcurrencyWhile:f=>f(),
  waitUntil:()=>{},
  acceptWebSocket:(ws,tags)=>{ws.tags=tags;sockets.push(ws)},
  getWebSockets:tag=>sockets.filter(w=>w.readyState!==3&&(!tag||w.tags.includes(tag)))
 }
 return ctx
}
// Connect a player the way worker.mjs does: key already derived, identity already authenticated.
export function connect(room,ctx,{id,op='join',code='ABCD1234',watch=false,listed=true,title='',exp=Date.now()+3600000}){
 const ws=new FakeSocket(),key=String(id).repeat(32)
 ctx.acceptWebSocket(ws,[watch?'w'+key:key])
 room.admit(ws,{op:watch?'watch':op,code,key,owner:'owner'+id,nick:'선수'+id,number:id,team:['red','blue','green','navy','orange','purple'][id%6],title,listed,exp})
 return ws
}
