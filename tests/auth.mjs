import assert from 'node:assert/strict'
import {fakeDB} from './fakes.mjs'
const db=fakeDB()
// GL Account is mocked. No real account, key or database is used.
const users={codeA:{id:'11111111-1111-4111-8111-111111111111',email:'a@example.test'},cookieA:{id:'11111111-1111-4111-8111-111111111111'},
 codeB:{id:'22222222-2222-4222-8222-222222222222'},cookieB:{id:'22222222-2222-4222-8222-222222222222'},codeC:{id:'33333333-3333-4333-8333-333333333333'}}
let glCalls=[],glDown=false
globalThis.fetch=async(url,init)=>{
 const body=JSON.parse(init.body);glCalls.push({url:String(url),auth:init.headers.Authorization,body})
 if(glDown)return new Response('x',{status:502})
 if(init.headers.Authorization!=='Bearer test-service-key')return new Response('{}',{status:401})
 const user=users[body.code||body.token]
 return user?Response.json({user}):new Response('{}',{status:401})
}
const forwarded=[],visits=[]
const env={DB:db,GL_ACCOUNT_KEY:'test-service-key',ADMIN_USER_IDS:users.codeC.id,STATS:{idFromName:n=>n,get:(id,opts)=>({fetch:async(url,init)=>{visits.push({id,opts,body:init.body});return Response.json({online:3,today:12})}})},ROOMS:{idFromName:n=>n,get:(id,opts)=>({fetch:async(url,init)=>{forwarded.push({id,opts,headers:Object.fromEntries(new Headers(init.headers))});return new Response('stub',{status:200})}})}}
const w=(await import(process.cwd()+'/dist/server/index.js')).default
let now=1e9;Date.now=()=>now
const ORIGIN='https://btour.officialgl.com'
const call=(path,{cookies={},method='GET',headers={},body,origin=ORIGIN,e=env,host=ORIGIN}={})=>w.fetch(new Request(host+path,{method,headers:{...(Object.keys(cookies).length?{Cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; ')}:{}),...(body!==undefined?{'content-type':'application/json'}:{}),...(origin&&method!=='GET'?{Origin:origin}:{}),...headers},body:body!==undefined?JSON.stringify(body):undefined,redirect:'manual'}),e)
const setCookies=r=>r.headers.getSetCookie()
const cookieValue=(r,name)=>setCookies(r).map(c=>c.split(';')[0]).find(c=>c.startsWith(name+'='))?.slice(name.length+1)
// complete login through the real redirect flow; returns the btour_session secret
async function login(glParams){
 const start=await call('/auth/login');const state=cookieValue(start,'btour_state')
 const back=await call('/auth/callback?state='+state+glParams.query,{cookies:{btour_state:state,...glParams.cookies}})
 return {start,back,state,secret:cookieValue(back,'btour_session')}
}
const json=async(r)=>[r.status,await r.json()]

// --- login starts only from /auth/login, and only on the service's own origins
let r=await call('/auth/login')
assert.equal(r.status,302);const state=cookieValue(r,'btour_state');assert.match(state,/^[a-f0-9]{64}$/)
assert.equal(r.headers.get('Location'),'https://account.officialgl.com/?return='+encodeURIComponent(ORIGIN+'/auth/callback?state='+state))
assert.match(setCookies(r)[0],/HttpOnly; Secure; SameSite=Lax; Max-Age=600/)
assert.equal((await call('/auth/login',{host:'https://evil.example'})).status,403,'Host header is not trusted')
assert.equal((await call('/auth/login',{host:'https://gocheok.officialgl.com'})).headers.get('Location').includes(encodeURIComponent('https://gocheok.officialgl.com/auth/callback')),true,'second domain works')

// --- being signed in to GL Account does not sign anyone in
assert.deepEqual(await json(await call('/api/me',{cookies:{gl_session:'cookieA'}})),[401,{}])
assert.equal((await call('/api/rooms',{cookies:{gl_session:'cookieA'}})).status,401)
assert.equal(glCalls.length,0,'no call to GL Account without a login button press')

// --- callback: state, exchange, failures
const cb=(q,cookies)=>call('/auth/callback'+q,{cookies})
glCalls.length=0
for(const [q,c] of [['',{}],['?state='+state,{}],['?state=bad&code=codeA',{btour_state:state}],['?code=codeA',{btour_state:state}]]){
 const res=await cb(q,c);assert.equal(res.headers.get('Location'),'/?login=failed',q);assert.equal(cookieValue(res,'btour_session'),undefined)
}
assert.equal(glCalls.length,0,'a bad state never reaches GL Account')
let res=await cb('?state='+state+'&code=nope',{btour_state:state});assert.equal(res.headers.get('Location'),'/?login=failed','GL rejects the code')
glDown=true;res=await cb('?state='+state+'&code=codeA',{btour_state:state});assert.equal(res.headers.get('Location'),'/?login=error','GL outage');glDown=false
assert.equal(db.raw.prepare('SELECT count(*) n FROM game_sessions').get().n,0)
glCalls.length=0
let a=await login({query:'&code=codeA',cookies:{}})
assert.equal(a.back.headers.get('Location'),'/?login=ok')
assert.deepEqual(glCalls[0].body,{code:'codeA',redirectUri:ORIGIN+'/auth/callback'});assert.equal(glCalls[0].url,'https://account.officialgl.com/api/internal/exchange-code')
assert.match(a.secret,/^[a-f0-9]{64}$/);assert.match(setCookies(a.back).find(c=>c.startsWith('btour_session')),/HttpOnly; Secure; SameSite=Lax; Max-Age=259200/)
assert.match(setCookies(a.back).find(c=>c.startsWith('btour_state')),/Max-Age=0/,'state is single use')
const stored=db.raw.prepare('SELECT * FROM game_sessions').get()
assert.notEqual(stored.token,a.secret,'only a hash is stored');assert.equal(stored.owner,users.codeA.id);assert.equal(stored.expires,now+3*86400000)
assert(!JSON.stringify(setCookies(a.back)).includes('example.test'),'no GL data in cookies')
// without a code the GL cookie is verified instead
glCalls.length=0
const viaCookie=await login({query:'',cookies:{gl_session:'cookieB'}})
assert.equal(viaCookie.back.headers.get('Location'),'/?login=ok');assert.equal(glCalls[0].url.endsWith('/verify-session'),true);assert.deepEqual(glCalls[0].body,{token:'cookieB'})
assert.equal((await login({query:'',cookies:{}})).back.headers.get('Location'),'/?login=failed')
const b=viaCookie

// --- profile
const as=(login,extra={})=>({cookies:{btour_session:login.secret},...extra})
assert.deepEqual(await json(await call('/api/me',as(a))),[200,{profile:null,admin:false}])
assert.equal((await call('/api/rooms',as(a))).status,403,'no profile, no rooms')
assert.equal((await call('/api/ws?code=1234ABCD&k='+'a'.repeat(32)+'&op=create',as(a,{headers:{Upgrade:'websocket',Origin:ORIGIN}}))).status,403)
const save=(who,body,o={})=>call('/api/profile',{method:'POST',body,...as(who),...o})
assert.equal((await save(a,{nickname:'고척히어로',number:7,team:'blue'},{origin:null})).status,403,'POST needs a same-origin Origin')
assert.equal((await save(a,{nickname:'고척히어로',number:7,team:'blue'},{origin:'https://evil.example'})).status,403)
assert.equal((await call('/api/profile',{method:'POST',body:{nickname:'x'}})).status,401)
for(const bad of [{nickname:'12345',number:7,team:'blue'},{nickname:'고척히어로',number:100,team:'blue'},{nickname:'고척히어로',number:-1,team:'blue'},{nickname:'고척히어로',number:7.5,team:'blue'},{nickname:'고척히어로',number:7,team:'pink'},{nickname:'<b>',number:7,team:'red'},{}])assert.equal((await save(a,bad)).status,400,JSON.stringify(bad))
assert.deepEqual(await json(await save(a,{nickname:'고척히어로',number:'7',team:'blue'})),[200,{nickname:'고척히어로',number:7,team:'blue'}])
assert.deepEqual(await json(await call('/api/me',as(a))),[200,{profile:{nickname:'고척히어로',number:7,team:'blue'},admin:false}])
assert.equal((await save(b,{nickname:'고척히어로',number:1,team:'red'})).status,409,'nicknames are unique')
assert.equal((await save(b,{nickname:'GOCHEOK',number:1,team:'red'})).status,200)
assert.equal((await save(b,{nickname:'gocheok',number:2,team:'red'})).status,200,'own name can change case')
assert.equal((await save(a,{nickname:'GoCheok',number:3,team:'red'})).status,409,'unique ignoring case')
assert.deepEqual(await json(await save(a,{nickname:'고척히어로',number:0,team:'purple'})),[200,{nickname:'고척히어로',number:0,team:'purple'}],'edit keeps one profile')
assert.equal(db.raw.prepare('SELECT count(*) n FROM profiles').get().n,2)
const admin=await login({query:'&code=codeC',cookies:{}});assert.equal((await json(await call('/api/me',as(admin))))[1].admin,true)

// --- lobby and sockets use the profile, not client data
db.raw.prepare("INSERT INTO rooms VALUES('LIVE0001','공개',1,'ready',1,1,?),('PRIV0001','비공개',0,'ready',1,1,?),('GONE0001','호스트없음',1,'ready',1,0,?),('OLD00001','오래됨',1,'ready',1,1,?),('FULL0001','만원',1,'ready',2,1,?)").run(now,now,now,now-40000,now)
assert.equal((await call('/api/rooms')).status,401)
const list=(await json(await call('/api/rooms',as(a))))[1];assert.deepEqual(list.rooms.map(r=>r.code),['LIVE0001','FULL0001']);assert.equal(list.nickname,'고척히어로')
const k='a'.repeat(32),base='code=1234ABCD&k='+k+'&op=create&listed=1&title=%ED%85%8C%EC%8A%A4%ED%8A%B8'
const up=(query,who=a,{origin=ORIGIN,extra={}}={})=>call('/api/ws?'+query,{...as(who),headers:{Upgrade:'websocket',...(origin?{Origin:origin}:{}),...extra}})
assert.equal((await call('/api/ws?'+base)).status,426)
assert.equal((await up(base,a,{origin:null})).status,403,'missing Origin');assert.equal((await up(base,a,{origin:'https://evil.example'})).status,403)
assert.equal((await call('/api/ws?'+base,{headers:{Upgrade:'websocket',Origin:ORIGIN}})).status,401)
assert.equal((await up('code=bad&k='+k+'&op=create')).status,400);assert.equal((await up('code=1234ABCD&k='+k+'&op=nope')).status,400)
assert.equal(forwarded.length,0)
assert.equal((await up(base,a,{extra:{'X-Room-Owner':'spoofed','X-Room-Team':'red','X-Room-Number':'99'}})).status,200)
const h=forwarded[0].headers
assert.equal(h['x-room-owner'],users.codeA.id);assert.equal(decodeURIComponent(h['x-room-nick']),'고척히어로');assert.equal(h['x-room-team'],'purple');assert.equal(h['x-room-number'],'0')
assert.match(h['x-room-key'],/^[a-f0-9]{32}$/);assert.notEqual(h['x-room-key'],k);assert.equal(forwarded[0].id,'1234ABCD');assert.equal(forwarded[0].opts.locationHint,'apac')
assert(!JSON.stringify(h).includes(a.secret)&&!('cookie' in h),'session never reaches the room')
await up('code=1234ABCD&k='+k+'&op=join',b);assert.notEqual(forwarded[1].headers['x-room-key'],h['x-room-key'],'room key is bound to the account')

// --- logout, leaving the service, expiry
const a2=await login({query:'&code=codeA',cookies:{}})
assert.equal(db.raw.prepare("SELECT count(*) n FROM game_sessions WHERE owner=?").get(users.codeA.id).n,2,'two devices')
res=await call('/api/logout',{method:'POST',body:{},...as(a2)});assert.equal(res.status,200);assert.match(setCookies(res)[0],/btour_session=; .*Max-Age=0/)
assert.equal((await call('/api/me',as(a2))).status,401,'logged out');assert.equal((await call('/api/me',as(a))).status,200,'other device stays signed in')
assert.equal((await call('/api/logout',{method:'POST',body:{},...as(a),origin:null})).status,403)
assert.equal((await call('/api/profile/delete',{method:'POST',body:{},origin:'https://evil.example',...as(a)})).status,403)
glCalls.length=0
res=await call('/api/profile/delete',{method:'POST',body:{},...as(a)});assert.equal(res.status,200)
assert.equal(glCalls.length,0,'leaving the service does not touch GL Account')
assert.equal(db.raw.prepare('SELECT count(*) n FROM profiles WHERE user_id=?').get(users.codeA.id).n,0)
assert.equal(db.raw.prepare('SELECT count(*) n FROM game_sessions WHERE owner=?').get(users.codeA.id).n,0,'every login of that user is removed')
assert.equal((await call('/api/me',as(a))).status,401)
assert.equal((await call('/api/me',as(b))).status,200,'other users unaffected')
assert.equal((await save(await login({query:'&code=codeA',cookies:{}}),{nickname:'고척히어로',number:7,team:'blue'})).status,200,'the nickname is free again')
now+=3*86400000+1;assert.equal((await call('/api/me',as(b))).status,401,'sessions expire after three days')

// --- visitor counter: anonymous, same-origin, no login
res=await call('/api/visit',{method:'POST',body:{id:'a'.repeat(32)}})
assert.deepEqual(await json(res),[200,{online:3,today:12}]);assert.equal(visits[0].id,'global');assert.equal(visits[0].opts.locationHint,'apac')
assert.equal((await call('/api/visit',{method:'POST',body:{id:'a'.repeat(32)},origin:null})).status,403)
assert.equal((await call('/api/visit',{method:'POST',body:{id:'a'.repeat(32)},origin:'https://evil.example'})).status,403)
assert.equal((await call('/api/visit')).status,405)
assert.equal((await call('/api/visit',{method:'POST',body:{id:'a'.repeat(32)},e:{...env,STATS:undefined}})).status,503)
assert.equal(visits.length,1,'rejected requests never reach the counter')

// --- solo play and removed endpoints
const soloBody={key:'1'.repeat(64),nickname:'선수1',op:'login'}
assert.equal((await call('/api/solo',{method:'POST',body:soloBody,origin:null})).status,401,'solo needs a login')
assert.equal((await call('/api/solo',{method:'POST',body:soloBody,origin:null,...as(await login({query:'&code=codeB',cookies:{}}))})).status,403,'solo is administrator only')
const soloAdmin=as(await login({query:'&code=codeC',cookies:{}})),solo=body=>call('/api/solo',{method:'POST',body:{...soloBody,...body},origin:null,...soloAdmin})
assert.equal((await json(await solo({})))[1].nickname,'선수1')
assert.equal((await json(await solo({nickname:'홍길순'})))[1].nickname,'홍길순','logging in shows the name, replacing an old nickname')
assert.equal((await solo({op:'rename',nickname:'별명'})).status,400,'no separate public nickname')
{ // Games kept on the device while offline arrive later; repeats and lower scores change nothing.
 const best=[0,0,0,0,0,1,1,1,1,1],swings=[0,0,null,null,null,1,0,0,1,0],at=Date.now()-60000
 const rec=async b=>(await json(await solo({op:'record',key:'2'.repeat(64),nickname:'김학생',combined:true,at,...b})))[1]
 assert.deepEqual([(await rec({swings})).best,(await rec({swings:best})).best,(await rec({swings})).best,(await rec({swings:best})).best],[400,1000,1000,1000])
 assert.equal((await solo({op:'record',combined:true,at,swings:[1]})).status,400)
 assert.equal((await solo({op:'record',combined:true,swings})).status,400,'needs the time it was played')
 const board=await json(await call('/api/solo',{method:'POST',body:{op:'board',combined:true},origin:null,...soloAdmin}))
 assert.deepEqual(board[1].rows.map(r=>[r.nickname,r.best]),[['김학생',1000]],'the big screen needs no player')
 assert.equal((await call('/api/solo',{method:'POST',body:{op:'board',combined:true},origin:null})).status,401)
}
// --- update notice: the build stamp is public and changes with the client files
res=await call('/api/version');const ver=await res.json();assert.match(ver.v,/^[a-f0-9]{12}$/);assert.equal((await call('/api/version',{method:'POST'})).status,405)
for(const path of ['/api/duel','/api/watch?code=1234ABCD'])assert.equal((await call(path,{method:'POST',body:{}})).status,404,path)
console.log('login flow, state check, no auto login, profiles, uniqueness, logout, leaving, expiry, sockets OK')
