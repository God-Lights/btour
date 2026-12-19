import assert from 'node:assert/strict'
import {fakeDB} from './fakes.mjs'
const db=fakeDB()
// The Room binding is replaced by a recorder, so the Worker's auth and header hand-off can be checked in isolation.
const forwarded=[]
const env={DB:db,ROOMS:{idFromName:n=>n,get:(id,opts)=>({fetch:async(url,init)=>{forwarded.push({id,opts,headers:Object.fromEntries(new Headers(init.headers))});return new Response('stub',{status:200})}})}}
let w=(await import(process.cwd()+'/dist/server/index.js')).default
let now=100000;Date.now=()=>now
async function api(path,body,session,status=200){
 const res=await w.fetch(new Request('https://test/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json','X-Game-Session':session||''},body:body?JSON.stringify(body):undefined}),env)
 assert.equal(res.status,status,path)
 return res.json()
}
const login=async id=>(await api('solo',{key:String(id).repeat(64),nickname:'선수'+id,issueSession:true,op:'login'})).session
const upgrade=(query,protocols,extra={})=>w.fetch(new Request('https://test/api/ws?'+query,{headers:{Upgrade:'websocket',...(protocols?{'Sec-WebSocket-Protocol':protocols}:{}),...extra}}),env)
const k='a'.repeat(32)
await api('rooms',null,null,401)
await api('logout',{},null,401)
for(const path of ['duel','watch?code=1234ABCD'])await api(path,{},'0'.repeat(64),404)
const a=await login(1),b=await login(2)
assert.equal((await api('rooms',null,a)).rooms.length,0)

// WebSocket upgrade: auth, validation, header hand-off
assert.equal((await upgrade('code=1234ABCD&k='+k+'&op=create','gl-v1')).status,401,'no secret')
assert.equal((await upgrade('code=1234ABCD&k='+k+'&op=create','gl-v1, gl.'+'0'.repeat(64))).status,401,'unknown session')
assert.equal((await upgrade('code=bad&k='+k+'&op=create','gl-v1, gl.'+a)).status,400)
assert.equal((await upgrade('code=1234ABCD&k='+k+'&op=nope','gl-v1, gl.'+a)).status,400)
assert.equal((await w.fetch(new Request('https://test/api/ws?code=1234ABCD'),env)).status,426,'plain GET is not an upgrade')
assert.equal((await upgrade('code=1234ABCD&k='+k+'&op=create','gl-v1, gl.'+a,{Origin:'https://evil.example'})).status,403,'cross-site origin')
assert.equal(forwarded.length,0)
const spoof=await upgrade('code=1234ABCD&k='+k+'&op=create&listed=1&title=%ED%85%8C%EC%8A%A4%ED%8A%B8','gl-v1, gl.'+a,{Origin:'https://test','X-Room-Owner':'spoofed','X-Room-Key':'spoofed'})
assert.equal(spoof.status,200)
const h=forwarded[0].headers
assert.equal(forwarded[0].id,'1234ABCD');assert.equal(forwarded[0].opts.locationHint,'apac')
assert.notEqual(h['x-room-owner'],'spoofed');assert.notEqual(h['x-room-key'],k);assert.match(h['x-room-key'],/^[a-f0-9]{32}$/)
assert.equal(decodeURIComponent(h['x-room-nick']),'선수1');assert.equal(h['x-room-listed'],'1');assert(!JSON.stringify(h).includes(a),'session secret never reaches the room')
await upgrade('code=1234ABCD&k='+k+'&op=join','gl-v1, gl.'+b)
assert.notEqual(forwarded[1].headers['x-room-owner'],h['x-room-owner'])
assert.notEqual(forwarded[1].headers['x-room-key'],h['x-room-key'],'room key is bound to the account')

// Lobby index
db.raw.prepare("INSERT INTO rooms VALUES('LIVE0001','공개',1,'ready',2,1,?),('PRIV0001','비공개',0,'ready',1,1,?),('GONE0001','호스트없음',1,'ready',1,0,?),('OLD00001','오래됨',1,'ready',1,1,?),('FULL0001','만원',1,'ready',6,1,?)").run(now,now,now,now-40000,now)
const list=(await api('rooms',null,b)).rooms
assert.deepEqual(list.map(r=>r.code),['LIVE0001','FULL0001'],'only live, listed rooms with a host; full rooms last')
assert.deepEqual(Object.keys(list[0]).sort(),['code','occupants','phase','title'])

await api('logout',{},a)
assert.equal((await upgrade('code=1234ABCD&k='+k+'&op=join','gl-v1, gl.'+a)).status,401)
await api('rooms',null,a,401)
now+=13*3600*1000
await api('rooms',null,b,401)
assert.equal((await upgrade('code=1234ABCD&k='+k+'&op=join','gl-v1, gl.'+b)).status,401)
console.log('login, WebSocket auth, header hand-off, origin check, lobby index, logout and expiry OK')
