const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
async function digest(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')
}
const validSession='EXISTS(SELECT 1 FROM game_sessions WHERE token=? AND expires>?)'
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==="/api/solo")return soloAPI(req,env.DB)
 let token,profile
 if(['/api/duel','/api/rooms','/api/watch','/api/logout'].includes(url.pathname)){
  const secret=req.headers.get('X-Game-Session')
  if(!/^[a-f0-9]{64}$/.test(secret||''))return reply({},401)
  token=await digest(secret)
  if(url.pathname==='/api/logout'&&req.method==='POST'){
   await env.DB.prepare('DELETE FROM game_sessions WHERE token=?').bind(token).run()
   return reply({})
  }
  if(url.pathname==='/api/rooms'){
   profile=await env.DB.prepare('SELECT nickname FROM game_sessions JOIN display_names USING(owner) WHERE token=? AND expires>?').bind(token,Date.now()).first()
   if(!profile)return reply({},401)
  }
 }
 if(url.pathname==='/api/watch'&&req.method==='GET'){
  const code=url.searchParams.get('code')
  if(!/^[A-Z0-9]{8}$/.test(code))return reply({},400)
  const now=Date.now(),row=await env.DB.prepare('SELECT event,hp,host FROM duels WHERE code=? AND ht>? AND '+validSession).bind(code,now-30000,token,now).first()
  if(!row||row.event[0]!=='{'){
   const authenticated=await env.DB.prepare('SELECT 1 AS ok FROM game_sessions WHERE token=? AND expires>?').bind(token,now).first()
   return reply({},authenticated?404:401)
  }
  const g=JSON.parse(row.event),live=JSON.parse(row.hp)
  if(!g.listed||Math.max(g.users[row.host]?.t||0,live[row.host]?.t||0)<now-30000)return reply({},404)
  const players=g.ids.map(k=>{
   const {p,t}=live[k]?.t>g.users[k].t?live[k]:g.users[k]
   return {p,t,nickname:g.users[k].nickname,active:now-t<12000}
  })
  return reply({players,rev:g.rev,phase:g.phase,event:g.event,elapsed:(now-(g.changed||now))/1000,hr:!!g.hrAt&&now>=g.hrAt})
 }
 if(url.pathname==='/api/rooms'&&req.method==='GET'){
  const cutoff=Date.now()-30000
  const {results}=await env.DB.prepare(`SELECT code,
    json_extract(event,'$.title') AS title, json_extract(event,'$.phase') AS phase,
    (SELECT count(*) FROM json_each(d.event,'$.users') u
      WHERE max(json_extract(u.value,'$.t'),coalesce(json_extract(d.hp,'$."'||u.key||'".t'),0))>?) AS occupants
    FROM duels d WHERE ht>? AND json_extract(event,'$.listed')=1
    AND max(json_extract(event,'$.users."'||host||'".t'),coalesce(json_extract(hp,'$."'||host||'".t'),0))>?
    ORDER BY ht DESC LIMIT 100`).bind(cutoff,cutoff,cutoff).all()
  return reply({nickname:profile.nickname,rooms:results.sort((a,b)=>(a.occupants>=6)-(b.occupants>=6)||a.code.localeCompare(b.code))})
 }
 if(url.pathname!='/api/duel'){
  let file=assets[url.pathname==='/'?'/index.html':url.pathname]
  if(!file)return new Response('404',{status:404})
  return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{'content-type':file[0],'cache-control':'no-cache'}})
 }
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},405)
 let {code,key,op,pose=[],event=[],rev,version,since,packet=0,quiet=false,listed=false,title=""}=await req.json().catch(()=>({}))||{}
 let valid=a=>Array.isArray(a)&&a.length<=8&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<500)
 if(!/^[A-Z0-9]{8}$/.test(code)||!/^[a-f0-9]{32}$/.test(key)||!valid(pose)||!valid(event))return reply({},400)
 const db=env.DB,now=Date.now(),q=(s,...a)=>db.prepare(s).bind(...a)
 if(!Number.isSafeInteger(packet)||packet<0||typeof code!=='string'||typeof key!=='string')return reply({},400)
 // Bind each room key to the authenticated tab. No profile lookup on movement packets.
 key=(await digest(token+':'+code+':'+key)).slice(0,32)
 if(op==='create'||op==='join'){
  profile=await q('SELECT nickname,owner FROM game_sessions JOIN display_names USING(owner) WHERE token=? AND expires>?',token,now).first()
  if(!profile)return reply({},401)
 }
 if(op==='create'){
  await q('DELETE FROM duels WHERE ht<?',now-3600000).run()
  let label=typeof title==='string'?Array.from(title.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 _!.-]/gu,'').trim()).slice(0,20).join(''):''
  let g={title:label||'고척돔 '+code.slice(-4),listed:listed===true,ids:[key],users:{[key]:{t:now,p:[],b:0,nickname:profile.nickname,owner:profile.owner}},phase:'ready',rev:0,event:[],calls:[],seq:0}
  await q('INSERT OR IGNORE INTO duels(code,host,ht,event) VALUES(?,?,?,?)',code,key,now,JSON.stringify(g)).run()
 }
 // hp holds a map of transient positions, independent of the play revision.
 // A moving client updates only its own entry and reads the snapshot in one trip.
 const compact=JSON.stringify({p:pose,t:now,packet})
 const path='$."'+key+'"'
 const fields='event,rev,host,hp'
 for(let attempt=0;attempt<8;attempt++){
  let row=!op&&!quiet&&attempt===0
   ?await q(`UPDATE duels SET hp=CASE
      WHEN ?>0 AND max(coalesce(json_extract(hp,?),0),coalesce(json_extract(event,?),0))>=? THEN hp
      ELSE json_set(CASE WHEN hp='[]' THEN '{}' ELSE hp END,?,json(?)) END,ht=max(ht,?)
      WHERE code=? AND json_type(event,?)='object' AND ${validSession} RETURNING ${fields}`,packet,path+'.packet','$.users."'+key+'".packet',packet,path,compact,now,code,'$.users."'+key+'"',token,now).first()
   :await q('SELECT '+fields+' FROM duels WHERE code=? AND '+validSession,code,token,now).first()
  if(!row||row.event[0]!=='{'){
   const authenticated=await env.DB.prepare('SELECT 1 AS ok FROM game_sessions WHERE token=? AND expires>?').bind(token,now).first()
   return reply({},authenticated?404:401)
  }
  let g=JSON.parse(row.event),{ids,users}=g,host=key===row.host
  const live=JSON.parse(row.hp),last=k=>Math.max(live[k]?.t||0,users[k].t)
  function phase(p,data=[]){g.changed=now;g.rev++;g.phase=p;g.event=data}
  function reset(p='ready'){phase(p);g.rule=null;g.hrAt=0;g.calls=[];for(let u of Object.values(users))u.b=0}
  function remove(k){let i=ids.indexOf(k);ids.splice(i,1);delete users[k];if(i<2&&g.phase!=='race')reset()}
  for(let k of [...ids])if(k!==key&&k!==row.host&&now-last(k)>30000)remove(k)
  if(op==='join'&&!users[key]&&ids.length<6&&now-last(row.host)<30000){
   if(ids.some(k=>users[k].owner===profile.owner))return reply({},409)
   users[key]={t:now,p:[],b:0,nickname:profile.nickname,owner:profile.owner};ids.push(key)
   if(ids.length===2&&g.phase!=='race')reset()
  }
  let u=users[key]
  if(!u)return reply({},404)
  if(op==='leave'&&host){await q('DELETE FROM duels WHERE code=? AND host=?',code,key).run();return reply({})}
  if(g.phase==='hit'&&g.rule&&now>=g.rule.due&&['double','foul'].includes(g.rule.type)){
   users[ids[1]].b=g.rule.type==='double'?2:0
   g.calls=[];phase(g.rule.type)
  }
  let i=ids.indexOf(key),p=g.phase,online=ids.length>1&&ids.slice(0,2).every(k=>k===key||now-last(k)<12000)
  if(op==='leave')remove(key)
  else{
   if(op&&op!=='leave'){u.p=pose;u.t=now;u.packet=packet}
   if(rev===g.rev){
    if(host&&op==='race'&&ids.length>=2)reset('race')
    else if(host&&op==='reset')reset()
    else if(online&&op==='swap'&&!['hit','race','pitch'].includes(p)&&i<2){ids.push(ids.shift());reset()}
    else if(online&&op==='pitch'&&i===0&&!['hit','race','pitch'].includes(p)&&Math.hypot(pose[0],pose[2]-32.6)<1&&(event.length===4||event.length===5&&[0,1,2].includes(event[4]))&&event.slice(0,2).every(n=>Number.isInteger(n)&&n>=-1&&n<=3)&&event.slice(2,4).every(n=>n>=.16&&n<=1.8)){
     let rhythm=cadence(event[2],event[3],u.tempo)
     u.tempo=rhythm.tempo;reset('pitch');g.event=[...locate([event[0],event[1],rhythm.error]),event[2]+event[3],event[4]||0]
    }
    else if(i===1&&p==='pitch'&&op==='hit'&&event.length===6&&inside(g.event)){
     phase('hit',event)
     let ruling=traceHit(event)
     g.rule={type:ruling.type,due:now+ruling.time*1000}
     let t=['hr','roofHR'].includes(ruling.type)?ruling.time:0
     g.hrAt=t?now+Math.round(t*1000):0
    }
    else if(i===1&&p==='pitch'&&op==='miss')phase('miss',[...g.event.slice(0,6),+!!event[0]])
    else if(i!==1&&p==='hit'&&op==='out'&&!g.hrAt)phase('out')
    else if(i===1&&p==='hit'&&op==='stop'&&u.b&&!g.hrAt&&!['double','foul'].includes(g.rule?.type))phase('end')
    else if(op==='base'&&(p==='race'||p==='hit'&&i===1&&!['double','foul'].includes(g.rule?.type))&&u.b<4&&event[0]===u.b+1){
     let [X,Z]=[[19.4,31.6],[0,12.2],[-19.4,31.6],[0,51]][u.b]
     if(Math.hypot(pose[0]-X,pose[2]-Z)<=bagRadius(!!pose[4])&&pose[1]<.32){
      g.calls.push([++g.seq,i+1,++u.b]);g.calls=g.calls.slice(-30)
      if(u.b===4&&p==='hit')phase('end')
     }
    }
   }
  }
  if(g.phase==='race'&&ids.length&&ids.every(k=>users[k].b===4))phase('raceEnd')
  let snapshot=row.rev
  if(row.event!==JSON.stringify(g)){
   let result=await q(`UPDATE duels SET event=?,ht=?,rev=rev+1,
     hp=(SELECT json_group_object(j.key,json(j.value)) FROM json_each(duels.hp) j WHERE json_type(?, '$.users."'||j.key||'"')='object')
     WHERE code=? AND rev=?`,JSON.stringify(g),now,JSON.stringify(g),code,row.rev).run()
   if(!result.meta.changes)continue
   snapshot++
  }
  if(op==='leave')return reply({})
  // A state revision covers calls, bases, roles and pitch data. Positions change independently.
  if(!op&&snapshot===version&&Array.isArray(since)&&since.length===ids.length){
   const players=ids.map((k,j)=>{
    const src=live[k]?.t>users[k].t?live[k]:users[k]
    return [src.t,since[j]===src.t?null:src.p,now-src.t<12000]
   })
   return reply({serverMs:Date.now()-now,delta:true,version:snapshot,online,hr:!!g.hrAt&&now>=g.hrAt,players})
  }
  return reply({serverMs:Date.now()-now,version:snapshot,ruling:g.rule?.type,title:g.title||'고척돔',listed:g.listed===true,serverTime:now,changed:g.changed||now,tempo:u.tempo||0,hr:!!g.hrAt&&now>=g.hrAt,host,online,slot:ids.indexOf(key),rev:g.rev,phase:g.phase,event:g.event,calls:g.calls,players:ids.map(k=>({nickname:users[k].nickname,p:live[k]?.t>users[k].t?live[k].p:users[k].p,t:last(k),b:users[k].b,active:now-last(k)<12000}))})
 }
 return reply({},503)
}}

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
