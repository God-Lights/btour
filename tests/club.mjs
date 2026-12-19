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

const as=(login,extra={})=>({cookies:{btour_session:login.secret},...extra})
const people={}
for(const [k,code,nick] of [['a','codeA','주장선수'],['b','codeB','팀원비'],['c','codeC','팀원씨']]){
 people[k]=await login({query:'&code='+code,cookies:{}})
 assert.equal((await call('/api/profile',{method:'POST',body:{nickname:nick,number:+(k==='a'?1:k==='b'?2:3),team:'red'},...as(people[k])})).status,200)
}
const {a,b,c}=people
const club=(who,body,o={})=>call('/api/club',{method:'POST',body,...as(who),...o})
const mine=async who=>(await json(await call('/api/club',as(who))))[1].club
// sign-in and profile are required, and writes need a same-origin request
assert.equal((await call('/api/club')).status,401)
assert.equal((await club(a,{op:'create',name:'고척 이글스',color:'blue'},{origin:'https://evil.example'})).status,403)
const fresh=await login({query:'&code=cookieA',cookies:{}}) // second device of user A stays valid
assert.equal(await mine(a),null)
// create: name and colour are validated
for(const bad of [{name:'가',color:'blue'},{name:'12345',color:'blue'},{name:' 고척 ',color:'blue'},{name:'너무너무너무너무긴이름입니다',color:'blue'},{name:'고척!',color:'blue'},{name:'고척 이글스',color:'nope'},{name:5,color:'blue'}])
 assert.equal((await club(a,{op:'create',...bad})).status,400,JSON.stringify(bad))
let res=await json(await club(a,{op:'create',name:'고척 이글스',color:'blue'}))
assert.equal(res[0],200);const team=res[1].club
assert.equal(team.name,'고척 이글스');assert.equal(team.color,'blue');assert.equal(team.captain,true);assert.match(team.invite,/^[A-HJ-NP-Z2-9]{8}$/);assert.deepEqual(team.members.map(m=>[m.nickname,m.number,m.captain,m.me]),[['주장선수',1,true,true]])
assert.equal((await club(a,{op:'create',name:'다른팀',color:'red'})).status,409,'one club per account')
assert.equal((await club(b,{op:'create',name:'고척 이글스',color:'red'})).status,409,'names are unique')
assert.equal((await club(b,{op:'create',name:'GOCHEOK',color:'red'})).status,200)
assert.equal((await club(b,{op:'leave'})).status,200);assert.equal(await mine(b),null,'the last member closing a club removes it')
assert.equal(db.raw.prepare("SELECT count(*) n FROM clubs WHERE name='GOCHEOK'").get().n,0)
// join with the invite code
assert.equal((await club(b,{op:'join',invite:'ZZZZZZZZ'})).status,404)
assert.equal((await club(b,{op:'join',invite:'bad'})).status,400)
now+=10;res=await json(await club(b,{op:'join',invite:team.invite}));assert.equal(res[0],200)
assert.deepEqual(res[1].club.members.map(m=>m.nickname),['주장선수','팀원비']);assert.equal(res[1].club.captain,false)
now+=10;assert.equal((await club(c,{op:'join',invite:team.invite})).status,200)
assert.equal((await club(c,{op:'join',invite:team.invite})).status,409,'already a member')
// only the captain can kick or disband
assert.equal((await club(b,{op:'kick',nickname:'팀원씨'})).status,403)
assert.equal((await club(b,{op:'disband'})).status,403)
assert.equal((await club(a,{op:'kick',nickname:'주장선수'})).status,404,'cannot kick yourself')
assert.equal((await club(a,{op:'kick',nickname:'없는사람'})).status,404)
assert.deepEqual((await json(await club(a,{op:'kick',nickname:'팀원씨'})))[1].club.members.map(m=>m.nickname),['주장선수','팀원비'])
assert.equal(await mine(c),null)
// a full club refuses more members
db.raw.prepare('INSERT INTO club_members(user_id,club_id,joined) SELECT ?,?,? ').run('x1',team.id,1)
for(let i=2;i<=13;i++)db.raw.prepare('INSERT INTO club_members(user_id,club_id,joined) VALUES(?,?,?)').run('x'+i,team.id,i)
assert.equal(db.raw.prepare('SELECT count(*) n FROM club_members WHERE club_id=?').get(team.id).n,15)
assert.deepEqual(await json(await club(c,{op:'join',invite:team.invite})),[409,{why:'full'}])
db.raw.prepare("DELETE FROM club_members WHERE user_id LIKE 'x%'").run()
// the captain leaving hands the club to the longest-standing member
assert.equal((await club(a,{op:'leave'})).status,200)
const afterLeave=await mine(b);assert.equal(afterLeave.captain,true);assert.deepEqual(afterLeave.members.map(m=>m.nickname),['팀원비'])
assert.equal(db.raw.prepare('SELECT owner FROM clubs WHERE id=?').get(team.id).owner,users.codeB.id)
// leaving the service takes the player out of the club; the last one out closes it
assert.equal((await call('/api/profile/delete',{method:'POST',body:{},...as(b)})).status,200)
assert.equal(db.raw.prepare('SELECT count(*) n FROM clubs').get().n,0);assert.equal(db.raw.prepare('SELECT count(*) n FROM club_members').get().n,0)
// disband by the captain
assert.equal((await club(a,{op:'create',name:'새 이글스',color:'green'})).status,200)
assert.equal((await club(a,{op:'disband'})).status,200);assert.equal(await mine(a),null);assert.equal(db.raw.prepare('SELECT count(*) n FROM clubs').get().n,0)
console.log('club create, join, kick, leave, disband OK')
