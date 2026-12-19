import assert from 'node:assert/strict'
import {fakeDB} from './fakes.mjs'
const db=fakeDB()
// GL Account is mocked. No real account, key or database is used.
const users={good:{id:'11111111-1111-4111-8111-111111111111',email:'a@example.test',username:'tester',nickname:'고척 히어로!!',emailVerified:true},
 other:{id:'22222222-2222-4222-8222-222222222222',username:'second',nickname:'<b>x</b>',emailVerified:false},
 admin:{id:'33333333-3333-4333-8333-333333333333',username:'boss',nickname:'관리자',emailVerified:true}}
let glCalls=[],glDown=false
globalThis.fetch=async(url,init)=>{
 glCalls.push({url:String(url),auth:init.headers.Authorization,body:JSON.parse(init.body)})
 if(glDown)return new Response('x',{status:502})
 const user=users[JSON.parse(init.body).token]
 if(init.headers.Authorization!=='Bearer test-service-key')return new Response('{}',{status:401})
 return user?Response.json({user}):new Response('{}',{status:401})
}
const forwarded=[]
const env={DB:db,GL_ACCOUNT_KEY:'test-service-key',ADMIN_USER_IDS:users.admin.id+' ,',ROOMS:{idFromName:n=>n,get:(id,opts)=>({fetch:async(url,init)=>{forwarded.push({id,opts,headers:Object.fromEntries(new Headers(init.headers))});return new Response('stub',{status:200})}})}}
const w=(await import(process.cwd()+'/dist/server/index.js')).default
let now=100000;Date.now=()=>now
const call=(path,{cookie,method='GET',headers={},body,e=env}={})=>w.fetch(new Request('https://btour.example.test/api/'+path,{method,headers:{...(cookie?{Cookie:'a=1; gl_session='+cookie+'; b=2'}:{}),...(body?{'content-type':'application/json'}:{}),...headers},body:body&&JSON.stringify(body)}),e)
const json=async(...a)=>{const r=await call(...a);return [r.status,await r.json()]}

// identity comes from GL Account only
assert.deepEqual(await json('me'),[401,{}],'no cookie')
assert.equal(glCalls.length,0,'no cookie, no call to GL')
assert.equal((await call('me',{cookie:'nobody'})).status,401)
assert.equal((await call('me',{cookie:'good',e:{...env,GL_ACCOUNT_KEY:undefined}})).status,401,'unconfigured key never logs anyone in')
glCalls.length=0
const [s,me]=await json('me',{cookie:'good'})
assert.equal(s,200);assert.deepEqual(me,{nickname:'고척 히어로',admin:false})
assert.equal(glCalls[0].url,'https://account.officialgl.com/api/internal/verify-session');assert.equal(glCalls[0].auth,'Bearer test-service-key');assert.deepEqual(glCalls[0].body,{token:'good'})
assert(!JSON.stringify(me).includes('example.test')&&!JSON.stringify(me).includes(users.good.id),'email and id stay server-side')
assert.equal((await json('me',{cookie:'admin'}))[1].admin,true,'administrator flag comes from ADMIN_USER_IDS')
glCalls.length=0
await call('me',{cookie:'good'});now+=30000;await call('me',{cookie:'good'});assert.equal(glCalls.length,0,'result cached under a minute')
now+=20000;await call('me',{cookie:'good'});assert.equal(glCalls.length,1,'re-verified after the cache expires')
glDown=true;now+=60000
assert.equal((await call('me',{cookie:'good'})).status,503,'GL outage is not reported as logged out')
glDown=false
assert.equal((await call('me',{method:'POST',cookie:'good'})).status,405)

// lobby needs a GL login
assert.equal((await call('rooms')).status,401)
db.raw.prepare("INSERT INTO rooms VALUES('LIVE0001','공개',1,'ready',2,1,?),('PRIV0001','비공개',0,'ready',1,1,?),('GONE0001','호스트없음',1,'ready',1,0,?),('OLD00001','오래됨',1,'ready',1,1,?),('FULL0001','만원',1,'ready',6,1,?)").run(now,now,now,now-40000,now)
const list=(await json('rooms',{cookie:'good'}))[1].rooms
assert.deepEqual(list.map(r=>r.code),['LIVE0001','FULL0001']);assert.deepEqual(Object.keys(list[0]).sort(),['code','occupants','phase','title'])

// WebSocket upgrade: same-origin, cookie login, trusted headers only
const k='a'.repeat(32),base='code=1234ABCD&k='+k+'&op=create&listed=1&title=%ED%85%8C%EC%8A%A4%ED%8A%B8'
const up=(query,{cookie='good',origin='https://btour.example.test',extra={}}={})=>call('ws?'+query,{cookie,headers:{Upgrade:'websocket',...(origin?{Origin:origin}:{}),...extra}})
assert.equal((await call('ws?'+base)).status,426)
assert.equal((await up(base,{origin:null})).status,403,'missing Origin')
assert.equal((await up(base,{origin:'https://evil.example'})).status,403,'cross-site page cannot use the cookie')
assert.equal((await up(base,{cookie:null})).status,401)
assert.equal((await up('code=bad&k='+k+'&op=create')).status,400)
assert.equal((await up('code=1234ABCD&k='+k+'&op=nope')).status,400)
glDown=true;now+=60000;assert.equal((await up(base)).status,503);glDown=false
assert.equal(forwarded.length,0)
assert.equal((await up(base,{extra:{'X-Room-Owner':'spoofed','X-Room-Key':'spoofed','Sec-WebSocket-Protocol':'gl-v1'}})).status,200)
const h=forwarded[0].headers
assert.equal(h['x-room-owner'],users.good.id,'owner is the GL user id');assert.equal(decodeURIComponent(h['x-room-nick']),'고척 히어로')
assert.match(h['x-room-key'],/^[a-f0-9]{32}$/);assert.notEqual(h['x-room-key'],k)
assert.equal(forwarded[0].id,'1234ABCD');assert.equal(forwarded[0].opts.locationHint,'apac')
assert(!JSON.stringify(h).includes('good')&&!('cookie' in h),'session cookie never reaches the room')
assert(Number(h['x-room-exp'])>now&&Number(h['x-room-exp'])<=now+6*3600000+1)
await up('code=1234ABCD&k='+k+'&op=join',{cookie:'other'})
assert.equal(decodeURIComponent(forwarded[1].headers['x-room-nick']),'bxb','angle brackets and slashes are stripped from names')
assert.notEqual(forwarded[1].headers['x-room-key'],h['x-room-key'],'room key is bound to the account')
await up('code=1234ABCD&k='+k+'&op=join',{cookie:'admin'})
assert.equal(decodeURIComponent(forwarded[2].headers['x-room-nick']),'관리자')

// the old student-id session path is gone from multiplayer
assert.equal((await call('solo',{method:'POST',body:{key:'1'.repeat(64),nickname:'선수1',issueSession:true,op:'login'}})).status,200)
const solo=await (await call('solo',{method:'POST',body:{key:'1'.repeat(64),op:'board'}})).json()
assert(!('session' in solo),'solo login no longer issues multiplayer sessions')
assert.equal(db.raw.prepare('SELECT count(*) n FROM game_sessions').get().n,0)
for(const path of ['duel','watch?code=1234ABCD','logout'])assert.equal((await call(path,{method:'POST',cookie:'good',body:{}})).status,404,path)
console.log('GL Account login, cache, outage handling, origin check, header hand-off, lobby, admin flag OK')
