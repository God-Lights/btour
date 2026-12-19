const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
async function digest(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==="/api/solo")return soloAPI(req,env.DB)
 // Real-time channel. The session secret travels in the WebSocket subprotocol, never in the URL.
 if(url.pathname==='/api/ws')return socket(req,env,url)
 if(['/api/rooms','/api/logout'].includes(url.pathname)){
  const secret=req.headers.get('X-Game-Session')
  if(!/^[a-f0-9]{64}$/.test(secret||''))return reply({},401)
  const token=await digest(secret)
  if(url.pathname==='/api/logout'&&req.method==='POST'){
   await env.DB.prepare('DELETE FROM game_sessions WHERE token=?').bind(token).run()
   return reply({})
  }
  const profile=await env.DB.prepare('SELECT nickname FROM game_sessions JOIN display_names USING(owner) WHERE token=? AND expires>?').bind(token,Date.now()).first()
  if(!profile)return reply({},401)
  if(req.method==='GET'){
   // The rooms table is a lobby index kept by each Room object. No JSON scans.
   const {results}=await env.DB.prepare('SELECT code,title,phase,occupants FROM rooms WHERE listed=1 AND host_on=1 AND updated>? ORDER BY updated DESC LIMIT 100').bind(Date.now()-30000).all()
   return reply({nickname:profile.nickname,rooms:results.sort((a,b)=>(a.occupants>=6)-(b.occupants>=6)||a.code.localeCompare(b.code))})
  }
 }
 if(url.pathname.startsWith('/api/'))return reply({},404)
 let file=assets[url.pathname==='/'?'/index.html':url.pathname]
 if(!file)return new Response('404',{status:404})
 return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{'content-type':file[0],'cache-control':'no-cache'}})
}}

async function socket(req,env,url){
 if(req.headers.get('Upgrade')!=='websocket')return new Response('expected websocket',{status:426})
 const origin=req.headers.get('Origin')
 if(origin&&new URL(origin).host!==url.host)return new Response('forbidden',{status:403})
 const secret=(req.headers.get('Sec-WebSocket-Protocol')||'').split(',').map(s=>s.trim()).find(s=>s.startsWith('gl.'))?.slice(3)
 const code=url.searchParams.get('code'),k=url.searchParams.get('k'),op=url.searchParams.get('op')
 if(!/^[a-f0-9]{64}$/.test(secret||''))return reply({},401)
 if(!/^[A-Z0-9]{8}$/.test(code||'')||!/^[a-f0-9]{32}$/.test(k||'')||!['create','join','watch'].includes(op))return reply({},400)
 const token=await digest(secret),now=Date.now()
 const profile=await env.DB.prepare('SELECT nickname,owner,expires FROM game_sessions JOIN display_names USING(owner) WHERE token=? AND expires>?').bind(token,now).first()
 if(!profile)return reply({},401)
 // Bind the tab key to the authenticated session, so a leaked key is useless to anyone else.
 const key=(await digest(token+':'+code+':'+k)).slice(0,32)
 const headers=new Headers({Upgrade:'websocket','X-Room-Op':op,'X-Room-Code':code,'X-Room-Key':key,'X-Room-Owner':profile.owner,
  'X-Room-Nick':encodeURIComponent(profile.nickname),'X-Room-Exp':String(profile.expires),
  'X-Room-Title':encodeURIComponent((url.searchParams.get('title')||'').slice(0,60)),'X-Room-Listed':url.searchParams.get('listed')==='1'?'1':'0'})
 // Players are in Korea; keep each room's object in Asia-Pacific.
 const stub=env.ROOMS.get(env.ROOMS.idFromName(code),{locationHint:'apac'})
 const res=await stub.fetch('https://room/ws',{headers})
 if(res.status!==101)return res
 return new Response(null,{status:101,webSocket:res.webSocket,headers:{'Sec-WebSocket-Protocol':'gl-v1'}})
}

async function soloAPI(req,db){
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},405)
 const {key,op,ticket,swings,combined=false,nickname,keepName,issueSession}=await req.json().catch(()=>null)||{}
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
 let session
 if(op==='login'&&issueSession===true&&validNickname(me.nickname)){
  session=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
  await db.prepare('DELETE FROM game_sessions WHERE expires<=?').bind(now).run()
  await db.prepare('INSERT INTO game_sessions(token,owner,expires) VALUES(?,?,?)').bind(await digest(session),owner,now+12*3600000).run()
 }
 return reply({...me,rank,rows:results,session})
}
