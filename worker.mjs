const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{'cache-control':'no-store',...headers}})
async function digest(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
}
const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('')
const GL_ACCOUNT='https://account.officialgl.com'
const SESSION='btour_session',STATE='btour_state',SESSION_MS=3*86400000
const cookie=(req,name)=>new RegExp('(?:^|;\\s*)'+name+'=([^;\\s]+)').exec(req.headers.get('Cookie')||'')?.[1]
const setCookie=(name,value,seconds)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+seconds
const same=(a,b)=>{let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0}
// Fixed service origins. The Host header is only accepted when it matches one of them.
const origins=env=>String(env.SERVICE_ORIGINS||'https://btour.officialgl.com,https://gocheok.officialgl.com').split(',').map(s=>s.trim())
// GL Account answers "who is this?" once, at login. After that the service has its own session.
// Returns the user, null when GL rejects it, or undefined when GL Account cannot be reached.
async function glRequest(env,path,body){
 let res
 try{
  res=await fetch(GL_ACCOUNT+path,{method:'POST',headers:{Authorization:'Bearer '+env.GL_ACCOUNT_KEY,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)})
 }catch{return undefined}
 if(res.status===401)return null
 if(!res.ok)return undefined
 const user=(await res.json().catch(()=>null))?.user
 return user&&/^[0-9a-f-]{36}$/i.test(user.id||'')?user:undefined
}
const isAdmin=(owner,env)=>String(env.ADMIN_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean).includes(owner)
const sameOrigin=(req,url)=>req.headers.get('Origin')===url.origin
async function session(req,env){
 const secret=cookie(req,SESSION)
 if(!/^[a-f0-9]{64}$/.test(secret||''))return null
 const row=await env.DB.prepare('SELECT s.owner,p.nickname,p.number,p.team FROM game_sessions s LEFT JOIN profiles p ON p.user_id=s.owner WHERE s.token=? AND s.expires>?').bind(await digest(secret),Date.now()).first()
 if(!row)return null
 return {owner:row.owner,profile:row.nickname?{nickname:row.nickname,number:row.number,team:row.team}:null}
}
// A signed-in account that has not made a profile yet cannot enter rooms.
async function player(req,env){
 const s=await session(req,env)
 return s===null?reply({},401):s.profile?s:reply({profile:false},403)
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==="/api/solo"){
  // Solo play is limited to the server administrator account.
  const s=await session(req,env)
  return s===null?reply({},401):isAdmin(s.owner,env)?soloAPI(req,env.DB):reply({},403)
 }
 if(url.pathname==='/api/version')return req.method==='GET'?reply({v:BUILD}):reply({},405)
 if(url.pathname==='/auth/login'||url.pathname==='/auth/callback')return authFlow(req,env,url)
 // Real-time channel. Same-origin only, because the login is a cookie.
 if(url.pathname==='/api/ws')return socket(req,env,url)
 if(url.pathname==='/api/me'||url.pathname==='/api/rooms'){
  if(req.method!=='GET')return reply({},405)
  if(url.pathname==='/api/me'){
   const s=await session(req,env)
   return s===null?reply({},401):reply({profile:s.profile,admin:isAdmin(s.owner,env)})
  }
  const s=await player(req,env)
  if(s instanceof Response)return s
  // The rooms table is a lobby index kept by each Room object. No JSON scans.
  const {results}=await env.DB.prepare('SELECT code,title,phase,occupants FROM rooms WHERE listed=1 AND host_on=1 AND updated>? ORDER BY updated DESC LIMIT 100').bind(Date.now()-30000).all()
  return reply({nickname:s.profile.nickname,rooms:results.sort((a,b)=>(a.occupants>=6)-(b.occupants>=6)||a.code.localeCompare(b.code))})
 }
 if(url.pathname==='/api/visit'){
  // Anonymous heartbeat from every open page; no login needed.
  if(req.method!=='POST'||!sameOrigin(req,url))return reply({},req.method==='POST'?403:405)
  if(!env.STATS)return reply({},503)
  const res=await env.STATS.get(env.STATS.idFromName('global'),{locationHint:'apac'}).fetch('https://stats/visit',{method:'POST',body:await req.text()})
  return reply(await res.json().catch(()=>({})),res.status)
 }
 if(['/api/profile','/api/profile/delete','/api/logout'].includes(url.pathname)){
  if(req.method!=='POST'||!sameOrigin(req,url))return reply({},req.method==='POST'?403:405)
  const s=await session(req,env)
  if(s===null)return reply({},401)
  const db=env.DB,now=Date.now()
  if(url.pathname==='/api/logout'){
   await db.prepare('DELETE FROM game_sessions WHERE token=?').bind(await digest(cookie(req,SESSION))).run()
   return reply({},200,{'Set-Cookie':setCookie(SESSION,'',0)})
  }
  if(url.pathname==='/api/profile/delete'){
   // Leaving the service removes the profile and every login. The GL Account itself is untouched.
   await db.prepare('DELETE FROM profiles WHERE user_id=?').bind(s.owner).run()
   await db.prepare('DELETE FROM game_sessions WHERE owner=?').bind(s.owner).run()
   return reply({},200,{'Set-Cookie':setCookie(SESSION,'',0)})
  }
  const profile=validProfile(await req.json().catch(()=>null))
  if(!profile)return reply({},400)
  try{
   await db.prepare('INSERT INTO profiles(user_id,nickname,number,team,created,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET nickname=excluded.nickname,number=excluded.number,team=excluded.team,updated=excluded.updated').bind(s.owner,profile.nickname,profile.number,profile.team,now,now).run()
  }catch(e){
   return /UNIQUE/i.test(String(e?.message||e))?reply({},409):reply({},500)
  }
  return reply(profile)
 }
 if(url.pathname.startsWith('/api/'))return reply({},404)
 let file=assets[url.pathname==='/'?'/index.html':url.pathname]
 if(!file)return new Response('404',{status:404})
 return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{'content-type':file[0],'cache-control':'no-cache'}})
}}

// Login starts only from the button: /auth/login sets a one-time state and sends the user to GL Account.
// /auth/callback accepts the return only with that state, then opens this service's own session.
async function authFlow(req,env,url){
 const origin=origins(env).find(o=>o===url.origin)
 if(!origin||req.method!=='GET')return new Response('forbidden',{status:403})
 const redirect=(to,...cookies)=>{const h=new Headers({Location:to,'cache-control':'no-store'});for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:302,headers:h})}
 if(url.pathname==='/auth/login'){
  const state=hex(32)
  return redirect(GL_ACCOUNT+'/?return='+encodeURIComponent(origin+'/auth/callback?state='+state),setCookie(STATE,state,600))
 }
 const state=url.searchParams.get('state'),saved=cookie(req,STATE),code=url.searchParams.get('code')
 const failed=why=>redirect('/?login='+why,setCookie(STATE,'',0))
 if(!state||!saved||!same(state,saved))return failed('failed')
 if(!env.GL_ACCOUNT_KEY)return failed('error')
 // GL returns a one-time code; if it only sends the browser back, its login cookie is verified instead.
 const gl=code?await glRequest(env,'/api/internal/exchange-code',{code,redirectUri:origin+'/auth/callback'})
  :await (async()=>{const t=cookie(req,'gl_session');return t?glRequest(env,'/api/internal/verify-session',{token:t}):null})()
 if(gl===undefined)return failed('error')
 if(gl===null)return failed('failed')
 const secret=hex(32),now=Date.now()
 await env.DB.prepare('DELETE FROM game_sessions WHERE expires<=?').bind(now).run()
 await env.DB.prepare('INSERT INTO game_sessions(token,owner,expires) VALUES(?,?,?)').bind(await digest(secret),gl.id,now+SESSION_MS).run()
 return redirect('/?login=ok',setCookie(SESSION,secret,SESSION_MS/1000),setCookie(STATE,'',0))
}

async function socket(req,env,url){
 if(req.headers.get('Upgrade')!=='websocket')return new Response('expected websocket',{status:426})
 const origin=req.headers.get('Origin')
 // Browsers always send Origin on WebSocket handshakes. A cookie login makes this check mandatory.
 if(!origin||new URL(origin).host!==url.host)return new Response('forbidden',{status:403})
 const code=url.searchParams.get('code'),k=url.searchParams.get('k'),op=url.searchParams.get('op')
 if(!/^[A-Z0-9]{8}$/.test(code||'')||!/^[a-f0-9]{32}$/.test(k||'')||!['create','join','watch'].includes(op))return reply({},400)
 const s=await player(req,env)
 if(s instanceof Response)return s
 // Bind the tab key to the account, so a leaked key is useless to anyone else.
 const key=(await digest(s.owner+':'+code+':'+k)).slice(0,32)
 const headers=new Headers({Upgrade:'websocket','X-Room-Op':op,'X-Room-Code':code,'X-Room-Key':key,'X-Room-Owner':s.owner,
  'X-Room-Nick':encodeURIComponent(s.profile.nickname),'X-Room-Number':String(s.profile.number),'X-Room-Team':s.profile.team,'X-Room-Exp':String(Date.now()+6*3600000),
  'X-Room-Title':encodeURIComponent((url.searchParams.get('title')||'').slice(0,60)),'X-Room-Listed':url.searchParams.get('listed')==='1'?'1':'0'})
 // Players are in Korea; keep each room's object in Asia-Pacific.
 const stub=env.ROOMS.get(env.ROOMS.idFromName(code),{locationHint:'apac'})
 const res=await stub.fetch('https://room/ws',{headers})
 if(res.status!==101)return res
 return new Response(null,{status:101,webSocket:res.webSocket,headers:{'Sec-WebSocket-Protocol':'gl-v1'}})
}

async function soloAPI(req,db){
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},405)
 const {key,op,ticket,swings,combined=false,nickname,keepName}=await req.json().catch(()=>null)||{}
 if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))return reply({},400)
 const owner=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('')
 const q=(s,...a)=>db.prepare(combined===true?s.replace(/\bsolo\b/g,"combined"):s).bind(...a),now=Date.now()
 if((op==='login'&&nickname!==undefined)||op==='rename'){
  if(!validNickname(nickname))return reply({},400)
  const onConflict=op==='login'&&keepName?'NOTHING':'UPDATE SET nickname=excluded.nickname'
  await q('INSERT INTO display_names(owner,nickname) VALUES(?,?) ON CONFLICT(owner) DO '+onConflict,owner,nickname).run()
 }
 if(op==='login'){
  await q('INSERT OR IGNORE INTO solo(owner,player) VALUES(?,?)',owner,crypto.randomUUID().slice(0,8).toUpperCase()).run()
 }else if(op==='begin'){
  const id=crypto.randomUUID()
  const r=await q('UPDATE solo SET ticket=?,started=? WHERE owner=?',id,now,owner).run()
  return r.meta.changes?reply({ticket:id}):reply({},403)
 }else if(op==='finish'){
  if(typeof ticket!=='string'||!Array.isArray(swings)||swings.length!==10||!swings.every(n=>n===null||Number.isInteger(n)&&Math.abs(n)<=1500))return reply({},400)
  if(combined===true&&!swings.slice(5).every(n=>n===0||n===1))return reply({},400)
  const score=combined===true?totalParts(swings).reduce((a,b)=>a+b):swings.reduce((a,n)=>a+hitPoints(n),0)
  const r=await q(`UPDATE solo SET ticket=NULL, started=NULL,
    achieved=CASE WHEN best IS NULL OR best<? THEN ? ELSE achieved END,
    best=max(coalesce(best,0),?)
    WHERE owner=? AND ticket=? AND started BETWEEN ? AND ?`,score,now,score,owner,ticket,now-3600000,now-18000).run()
  if(!r.meta.changes)return reply({},409)
 }else if(op==='remove'){
  await q('UPDATE solo SET best=NULL,achieved=NULL,ticket=NULL,started=NULL WHERE owner=?',owner).run()
 }else if(op!=='board'&&op!=='rename')return reply({},400)
 const me=await q('SELECT player,best,nickname FROM solo LEFT JOIN display_names USING(owner) WHERE owner=?',owner).first()
 if(!me)return reply({},403)
 const {results}=await q('SELECT player,best,nickname FROM solo LEFT JOIN display_names USING(owner) WHERE best IS NOT NULL ORDER BY best DESC,achieved,player LIMIT ?',20).all()
 const rank=me.best===null?null:(await q('SELECT count(*)+1 AS n FROM solo WHERE best>?',me.best).first()).n
 return reply({...me,rank,rows:results})
}
