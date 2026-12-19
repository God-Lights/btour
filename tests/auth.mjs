import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
let db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0000_duels.sql','utf8'))
const env={DB:{prepare:s=>({bind:(...a)=>{let p=db.prepare(s);return {first:()=>p.get(...a),all:()=>({results:p.all(...a)}),run:()=>({meta:p.run(...a)})}}})}}
let w=(await import(process.cwd()+'/dist/server/index.js')).default
let rev=0
for(let f of ['0001_scores','0002_combined','0003_display_names','0004_multiplayer'])db.exec(fs.readFileSync('drizzle/'+f+'.sql','utf8'))
let now=100000;Date.now=()=>now
async function api(path,body,session,status=200){
 const res=await w.fetch(new Request('https://test/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json','X-Game-Session':session||''},body:body?JSON.stringify(body):undefined}),env)
 assert.equal(res.status,status,path)
 return res.json()
}
const login=async id=>(await api('solo',{key:String(id).repeat(64),nickname:'선수'+id,issueSession:true,op:'login'})).session
const duel=(id,op,t,status=200)=>api('duel',{key:String(id).repeat(32),code:'1234ABCD',op,listed:true,pose:[id,0,15,0]},t,status)
for(const path of ['rooms','watch?code=1234ABCD'])await api(path,null,null,401)
await duel(1,'create',null,401)
await duel(1,'create','0'.repeat(64),401)
const a=await login(1),b=await login(2)
await duel(1,'create',a)
assert.equal((await api('rooms',null,b)).rooms.length,1)
await duel(2,'join',a,409)
await duel(2,'join',b)
now+=100;const d=await duel(1,undefined,a)
assert.deepEqual(d.players.map(p=>p.nickname),['선수1','선수2'])
assert(!JSON.stringify(d).includes('owner'))
assert.equal((await api('watch?code=1234ABCD',null,a)).players.length,2)
await api('logout',{},a)
await duel(1,undefined,a,401)
await api('rooms',null,a,401)
now+=13*3600*1000
await api('rooms',null,b,401)
console.log('login, server auth, duplicate rejection, nicknames, spectating, logout and expiry OK')
