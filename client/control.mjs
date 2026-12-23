// Browsers sometimes report one huge mouse movement while the pointer is locked. A sudden jump is held back until the
// next event: a real flick carries on the same way and is then applied in full, a stray one is dropped.
export function steadyMouse(){
 let px=0,py=0,at=-1e9,held=null
 return (mx,my,t)=>{
  const size=Math.hypot(mx,my),before=t-at<120?Math.hypot(px,py):0,along=mx*px+my*py
  at=t
  if(held){
   const [hx,hy]=held;held=null
   if(size>.25*Math.hypot(hx,hy)&&mx*hx+my*hy>0){px=mx;py=my;return [mx+hx,my+hy]}
  }else if(size>150&&(size>6*Math.max(before,10)||along<0&&size>1.5*before)){held=[mx,my];return [0,0]}
  px=mx;py=my
  return [mx,my]
 }
}
// Coordinates from the mound, with positive X on the pitcher's left.
export function locate([col,row,beat],random=Math.random){
 const error=Math.abs(beat)
 const spread=.042+.26*error
 const scatter=()=>random()+random()+random()-1.5
 const [tx,ty]=aimPoint(col,row)
 const X=tx+spread*scatter()+.09*beat
 const Y=ty+spread*1.35*scatter()-.15*beat
 return [X,Math.max(.18,Math.min(1.68,Y)),beat,col,row]
}
// Does this pitch run into the batter's body? `pitch` is a room pitch event, `pose` the batter's [x,y,z].
export function bodyHit(pitch,pose){
 const [px,py,pz]=pose,u=(pz-32.6)/18.2,D=PITCH_TIME[pitch[6]]||PITCH_TIME[0]
 if(pz<49.8||pz>52)return false
 const Y=1.85+(pitch[1]-1.85)*u+4.905*D*D*u*(1-u)-py
 return Math.abs(pitch[0]*u-px)<=.3&&Y>.02&&Y<1.85
}
// A strike if any part of the ball touches the zone, so the call matches the ball drawn on screen.
export const BALL=.105
export function inside([X,Y]){return Math.hypot(Math.max(0,Math.abs(X)-.255),Math.max(0,.53-Y,Y-1.28))<=BALL}
// Field coordinates are metres. Painted lines are part of fair territory.
export function fair(X,Z){return Math.abs(X)<=51-Z+.115}
export function outOfLane(X,Z){
 const along=(X+51-Z)/Math.SQRT2,side=(X+Z-51)/Math.SQRT2
 return along>13.72&&along<26.95&&(side< -1.42||side>.9144)
}
export function tagDeviation(start,end,X,Z){
 const [a,b]=start,dx=end[0]-a,dz=end[1]-b
 return Math.abs((X-a)*dz-(Z-b)*dx)/Math.max(.01,Math.hypot(dx,dz))
}
// The yellow catwalk and truss pockets use virtual stadium dimensions.
export function traceHit([x,y,z,vx,vy,vz]){
 let roof=null,locked=false,ground=false
 for(let i=1;i<=2200;i++){
  let time=i*.005
  x+=vx*.005;z+=vz*.005;y+=vy*.005-4.905*.005**2;vy-=.04905
  let r=Math.hypot(x,z),ok=fair(x,z),range=Math.hypot(x,51-z)
  if(!roof&&y>=67.31-.00345*r*r){
   roof={time,x,y,z,ok}
   if(ok&&range>=90)return {type:'roofHR',time,roof}
   if(Math.abs(r-5*Math.round(r/5))<.38)return {type:ok?'double':'foul',time,roof}
   vx*=.35;vz*=.35;vy=-Math.abs(vy)*.28
  }
  if(z<0&&r>=70.5+1.4*Math.abs(x)/r&&y>3.6){
   return {type:!(roof?roof.ok:ok)?'foul':ground?'double':'hr',time,roof}
  }
  if(z>=0&&Math.abs(x)+z>=70.5&&!ok&&!locked)return {type:'foul',time,roof}
  if(y<=.105){
   if(roof&&!roof.ok)return {type:'foul',time,roof}
   if(!ground&&Math.max(Math.abs(x),51-z)>=19.4){
    if(!ok&&!roof)return {type:'foul',time,roof}
    locked=true
   }
   ground=true;y=.105;vy=Math.abs(vy)*.46
   if(vy<.55){
    vy=0;vx*=.99;vz*=.99
    if(Math.hypot(vx,vz)<.25)break
   }else{vx*=.72;vz*=.72}
  }
  if(ground&&!locked&&Math.max(Math.abs(x),51-z)>=19.4){
   if(!ok&&!roof)return {type:'foul',time,roof}
   locked=true
  }
  if(ground&&!locked&&!ok&&!roof&&((x>=0&&vx+vz>=0)||(x<0&&vz-vx>=0)))return {type:'foul',time,roof}
 }
 return {type:'live',time:0,roof}
}
export function clearance(event){
 const result=traceHit(event)
 return ['hr','roofHR'].includes(result.type)?result.time:0
}
// Two intervals within one delivery, compared against this pitcher's recent cadence.
export function cadence(a,b,tempo=0){
 const clamp=n=>Math.max(-1,Math.min(1,n))
 const mean=(a+b)/2
 const uneven=clamp((b-a)/(.64*mean))
 const drift=tempo?clamp((mean-tempo)/(.55*tempo)):0
 const error=Math.min(1,Math.hypot(uneven,.72*drift))
 return {error:Math.sign(uneven||drift)*error,tempo:tempo ? .72*tempo+.28*mean:mean}
}
// The outer cells sit clear of the zone by more than the ball's width.
export function aimPoint(col,row){
 return [(1-col)*(col===-1||col===3 ? .43/2:.205),.905+(1-row)*(row===-1||row===3 ? .58/2:.307)]
}
export function bagRadius(sliding){return sliding?1.2:.9}

// Multiplayer contact. `t` is the timing error in twelfths of a second (early is negative), `d` the pitch location.
// The curve is tuned against the fielders below: a perfect swing leaves the park, a good one is a line drive that needs
// a gap, and a poor one is a grounder or a pop-up. Early and late swings, and the way the batter faces, place the ball.
const CONTACT=[[0,38.4,18],[.07,36.5,17],[.085,34,12],[.16,37,8],[.3,34,6],[.5,31,4.6],[.7,28,2.5],[.9,22,-.5],[1,7,12],[1.61,5,13]]
export function roomContact(mode,t,d,yaw=0){
 const a=Math.abs(t),cost=Math.abs(d[0])*4+Math.abs(d[1]-1.08)*1.6
 const send=(angle,speed,up)=>[-Math.sin(angle)*speed,up,-Math.cos(angle)*speed]
 if(mode==='bunt')return buntContact(t,yaw+t*.8-d[0]*.32)
 // All or nothing: out of the park, or a long fly that the pitcher can run under.
 if(mode==='loft')return send(yaw+t*.26-d[0]*.32,Math.max(4,23.5-a*34-cost),30)
 if(a>1.61)return send(Math.sign(t)*.97,24,8)
 let i=1
 while(i<CONTACT.length-1&&a>CONTACT[i][0])i++
 const [p,n]=[CONTACT[i-1],CONTACT[i]],u=(a-p[0])/(n[0]-p[0])
 return send(yaw+t*.85-d[0]*.32,p[1]+(n[1]-p[1])*u-cost,p[2]+(n[2]-p[2])*u)
}
// The better the timing, the deader the bunt. Poor timing pushes it hard at a fielder or pops it up.
export function buntContact(t,angle){
 const a=Math.abs(t),speed=a>.9?3.5:5.5+a*7
 return [-Math.sin(angle)*speed,a>.9?6.5:.6+.9*a,-Math.cos(angle)*speed]
}
export const BAGS=[[19.4,31.6],[0,12.2],[-19.4,31.6],[0,51]]
// Seconds from picking up a grounder at (x,z) until the throw reaches the bag.
export function throwTime(x,z,bag){return .7+Math.hypot(x-BAGS[bag][0],z-BAGS[bag][1])/32}
// The pitcher (0) is a player in multiplayer; the other eight are played by the computer.
export const FIELDERS=[[0,32.6],[19.4,31.6],[10,15],[-19.4,31.6],[0,52.9],[-10,15],[34,-16],[0,-31],[-34,-16]]
export const FIELD_PACE=5.6,FIELD_PICK=.2
export const fieldReact=k=>k===4?.85:.55
// Which computer fielder gets to a batted ball first, where and when. It depends on the hit alone, so the server and
// both clients work out the same play without sending any positions.
const CREW=FIELDERS.map(([x,z],k)=>({k,x,z,react:fieldReact(k),pace:FIELD_PACE,reach:1.05})).slice(1)
export function fieldPlan(event){
 return traceHit(event).type==='live'?intercept(event,CREW)||{t:13,x:0,z:-31,k:7,fly:false}:null
}
// The first of `crew` to reach the ball.
export function intercept(event,crew){
 let [x,y,z,vx,vy,vz]=event,bounced=false,roof=false
 for(let i=1;i<=2600;i++){
  const t=i*.005
  x+=vx*.005;z+=vz*.005;y+=vy*.005-4.905*.005**2;vy-=.04905
  const r=Math.hypot(x,z)
  if(!roof&&y>=67.31-.00345*r*r){roof=true;vx*=.35;vz*=.35;vy=-Math.abs(vy)*.28}
  if(y<=.105){
   bounced=true;y=.105;vy=Math.abs(vy)*.46
   if(vy<.55){vy=0;vx*=.99;vz*=.99}else{vx*=.72;vz*=.72}
  }
  if(r>69.3){x*=69.2/r;z*=69.2/r;vx*=-.2;vz*=-.2}
  if(y>2.35)continue
  for(const f of crew){
   const late=t-f.react
   if(late>-.1&&Math.hypot(x-f.x,z-f.z)<=f.reach+f.pace*Math.max(0,late))return {t,x,z,k:f.k,fly:!bounced}
  }
 }
 return null
}
// Seconds from release to the plate: fastball, changeup, power pitch.
export const PITCH_TIME=[1.08,1.28,.92]
// Leading off, pickoffs and steals in the baserunning race.
export const LEAD_MAX=5,STEAL_LEAD=3,STEAL_PACE=8.2
export function leadAt(lead,now){return lead?Math.max(0,Math.min(LEAD_MAX,lead.m+(lead.dir>0?1.4:-5.5)*Math.max(0,now-lead.t)/1000)):0}
export function pickTime(bag){return .35+Math.hypot(BAGS[bag][0],BAGS[bag][1]-32.6)/32}
// The runner goes when the pitch is released; the catcher throws once it arrives.
export function stealSafe(from,lead,kind){return (27.4-lead)/STEAL_PACE<(PITCH_TIME[kind]||PITCH_TIME[0])+.6+Math.hypot(BAGS[from][0],BAGS[from][1]-51)/32}
export function hitPoints(ms){
 if(ms===null)return 0
 const d=Math.abs(ms)
 return d<=16?100:d<=95?60:d<=155?30:0
}

export function combinedHit(ms){
 if(ms===null)return 0
 const d=Math.abs(ms)
 return d<=16?100:d<=30?90:d<=56?75:d<=105?60:d<=155?10:0
}
// The 3-inning game is tighter than the practice modes: only well-timed swings become hits, homers are rare, and
// poor contact is an out, so a half-inning no longer ends with the bases full of runners every time.
export function matchHit(ms){
 if(ms===null)return 0
 const d=Math.abs(ms)
 return d<=9?100:d<=22?75:d<=42?60:d<=75?10:0
}
export function totalParts(swings){
 return [swings.slice(0,5).reduce((s,v)=>s+combinedHit(v),0),100*swings.slice(5,8).filter(Boolean).length,100*swings.slice(8).filter(Boolean).length]
}

export function validNickname(s){
 return typeof s==='string'&&/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 _-]{1,10}$/u.test(s)&&/[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z]/u.test(s)&&!/[0-9]{5}/.test(s)&&s===s.trim()
}

// Team colours: id -> [Korean name, jersey colour]. Shared by the server (validation) and the client (uniforms).
export const TEAMS={red:['빨강','#c8102e'],orange:['주황','#e8761a'],yellow:['노랑','#f0c419'],green:['초록','#1f8a4c'],blue:['파랑','#1f5fbf'],navy:['남색','#14284b'],purple:['보라','#7b43b8'],black:['검정','#26282d']}
export function validProfile(p){
 if(!p||typeof p!=='object')return null
 const number=typeof p.number==='string'&&/^\d{1,2}$/.test(p.number)?Number(p.number):p.number
 if(!validNickname(p.nickname)||!Number.isInteger(number)||number<0||number>99||typeof p.team!=='string'||!Object.hasOwn(TEAMS,p.team))return null
 return {nickname:p.nickname,number,team:p.team}
}
