const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
async function digest(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
}
const GL_ACCOUNT='https://account.officialgl.com'
const verified=new Map()
// Multiplayer identity comes from GL Account. The gl_session cookie is checked server-side with the service key.
// Returns the user, null when logged out, or undefined when GL Account cannot be reached.
async function glUser(req,env){
 const token=/(?:^|;\s*)gl_session=([^;\s]+)/.exec(req.headers.get('Cookie')||'')?.[1]
 if(!token||!env.GL_ACCOUNT_KEY)return null
 const id=await digest(token),hit=verified.get(id),now=Date.now()
 if(hit&&hit.until>now)return hit.user
 verified.delete(id)
 let res
 try{
  res=await fetch(GL_ACCOUNT+'/api/internal/verify-session',{method:'POST',headers:{Authorization:'Bearer '+env.GL_ACCOUNT_KEY,'content-type':'application/json'},body:JSON.stringify({token}),signal:AbortSignal.timeout(5000)})
 }catch{return undefined}
 if(res.status===401)return null
 if(!res.ok)return undefined
 const user=(await res.json().catch(()=>null))?.user
 if(!user||!/^[0-9a-f-]{36}$/i.test(user.id||''))return undefined
 if(verified.size>500)for(const [k,v] of verified)if(v.until<=now)verified.delete(k)
 verified.set(id,{user,until:now+45000})
 return user
}
// Display name shown to other players: GL nickname reduced to the characters the game already allows.
export function playerName(user){
 const name=String(user.nickname||user.username||'').normalize().replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 _-]/gu,'').trim().slice(0,10).trim()
 return /[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z]/u.test(name)?name:'선수'
}
const isAdmin=(user,env)=>String(env.ADMIN_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean).includes(user.id)
async function who(req,env){
 const user=await glUser(req,env)
 return user===undefined?reply({},503):user===null?reply({},401):user
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==="/api/solo")return soloAPI(req,env.DB)
 // Real-time channel. Same-origin only, because the login is a cookie.
 if(url.pathname==='/api/ws')return socket(req,env,url)
 if(url.pathname==='/api/me'||url.pathname==='/api/rooms'){
  if(req.method!=='GET')return reply({},405)
  const user=await who(req,env)
  if(user instanceof Response)return user
  const nickname=playerName(user)
  if(url.pathname==='/api/me')return reply({nickname,admin:isAdmin(user,env)})
  // The rooms table is a lobby index kept by each Room object. No JSON scans.
  const {results}=await env.DB.prepare('SELECT code,title,phase,occupants FROM rooms WHERE listed=1 AND host_on=1 AND updated>? ORDER BY updated DESC LIMIT 100').bind(Date.now()-30000).all()
  return reply({nickname,rooms:results.sort((a,b)=>(a.occupants>=6)-(b.occupants>=6)||a.code.localeCompare(b.code))})
 }
 if(url.pathname.startsWith('/api/'))return reply({},404)
 let file=assets[url.pathname==='/'?'/index.html':url.pathname]
 if(!file)return new Response('404',{status:404})
 return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{'content-type':file[0],'cache-control':'no-cache'}})
}}

async function socket(req,env,url){
 if(req.headers.get('Upgrade')!=='websocket')return new Response('expected websocket',{status:426})
 const origin=req.headers.get('Origin')
 // Browsers always send Origin on WebSocket handshakes. A cookie login makes this check mandatory.
 if(!origin||new URL(origin).host!==url.host)return new Response('forbidden',{status:403})
 const code=url.searchParams.get('code'),k=url.searchParams.get('k'),op=url.searchParams.get('op')
 if(!/^[A-Z0-9]{8}$/.test(code||'')||!/^[a-f0-9]{32}$/.test(k||'')||!['create','join','watch'].includes(op))return reply({},400)
 const user=await who(req,env)
 if(user instanceof Response)return user
 // Bind the tab key to the account, so a leaked key is useless to anyone else.
 const key=(await digest(user.id+':'+code+':'+k)).slice(0,32)
 const headers=new Headers({Upgrade:'websocket','X-Room-Op':op,'X-Room-Code':code,'X-Room-Key':key,'X-Room-Owner':user.id,
  'X-Room-Nick':encodeURIComponent(playerName(user)),'X-Room-Exp':String(Date.now()+6*3600000),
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
