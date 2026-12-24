import {TEAMS,validNickname,combinedHit,matchHit,totalParts,hitPoints,traceHit,fair,bagRadius,outOfLane,tagDeviation,locate,inside,BALL,clearance,cadence,aimPoint,roomContact,buntContact,FIELDERS,FIELD_PACE,fieldReact,fieldPlan,BAGS,LEAD_MAX,STEAL_LEAD,STEAL_PACE,bodyHit,steadyMouse} from './control.mjs'
import {LEVELS,localSocket} from './ai.mjs'
import * as T from './three.module.min.js'
const $=s=>document.querySelector(s),{PI,sin,cos,abs,floor,round,hypot,min,max,atan2}=Math,tau=PI*2,step=tau/36,scene=new T.Scene,cam=new T.PerspectiveCamera(66,1,.04,350),renderer=makeRenderer(),mobile=matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0
document.body.prepend(renderer.domElement)
let qualityCap=1.6,slowFrames=0,qualityTop=1.6,qualityRose=false
let cfg={adaptive:true,eco:false,aimSize:7,aimOpacity:1,name:'SHIN',num:'9',q:mobile?1:2,s:1}
try{Object.assign(cfg,JSON.parse(localStorage.dome))}catch{}
function resize(){
 $('#reticle').style.width=$('#reticle').style.height=cfg.aimSize+'px';$('#reticle').style.opacity=cfg.aimOpacity
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(min(devicePixelRatio,cfg.eco?.75:cfg.adaptive?qualityCap:1.6,[.7,1,1.6][cfg.q]));renderer.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
scene.background=new T.Color(0x343744)
scene.add(new T.HemisphereLight(0xfffaff,0xa8a1b4,1.84))
let sun=new T.DirectionalLight(0xfff8ea,1.68);sun.position.set(-50,90,25);scene.add(sun)
const cube=new T.BoxGeometry,materials={},batches={},dummy=new T.Object3D
function mat(c){return typeof c=='object'?c:materials[c]??=new T.MeshLambertMaterial({color:c})}
function mesh(g,c,x,y,z,parent=scene){let m=new T.Mesh(g,mat(c));parent.add(m);m.position.set(x,y,z);return m}
function box(c,x,y,z,w,h,d,a=0,b=0){dummy.position.set(x,y,z);dummy.rotation.set(b,a,0,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();(batches[c]??=[]).push(dummy.matrix.clone())}
function offset(a){
let u=abs(sin(a)),v=cos(a)
if(v<0)return 1+1.4*u
// Circular backstop centered on the home axis, tangent to x + z = 71.
if(u<.229 && v>.95)return 44*v+Math.sqrt(364.5-1936*u*u)-70
let side=71/(u+v)
return min(72.4,side+1.4*max(0,1-v*6)**2)-70
}
function gap(a){return cos(a)<-.001&&cos(a)>-.645}
function blind(a){return cos(a)<-.986}
function face(a,r){return a-Math.atan((offset(a+.002)-offset(a-.002))/(.004*(r+offset(a))))}
const chairs=[]
function ring(c,r,y,w,h,d,a){
if(r>=69&&r<100.3||r>60&&r<69&&y<10){
let f=face(a,r),R=r+offset(a)
box(c,R*sin(a),y,R*cos(a),w*R/r/cos(f-a),h,d,f)
}else box(c,r*sin(a),y,r*cos(a),w,h,d,a)}
function beam(c,u,v,w){let l=new T.Vector3(...u),r=new T.Vector3(...v);dummy.position.lerpVectors(l,r,.5);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),r.clone().sub(l).normalize());dummy.scale.set(w,w,l.distanceTo(r));dummy.updateMatrix();(batches[c]??=[]).push(dummy.matrix.clone())}
function texture(w,h,draw){let el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'));let map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;return new T.MeshBasicMaterial({map,side:T.DoubleSide})}
// Colours of the real park, after the photographs in the dome's 10th anniversary white paper.
const TRACK='#c0241f',TURF='#3d8c3a',CLAY='#bf6f49',PAD='#1d2f66',PADTOP='#3a5fae'
const field=texture(3072,3072,c=>{
c.scale(20,20);c.translate(76.8,76.8)
function disk(x,z,r,col){c.fillStyle=col;c.beginPath();c.arc(x,z,r,0,tau);c.fill()}
// Red turf rings the field: a thin strip along the outfield wall, a wide band in foul ground that narrows to the poles.
c.fillStyle=TRACK;c.fillRect(-80,-80,160,160)
const grass=()=>{
 c.beginPath();for(let i=0;i<=120;i++){let a=1.83+i*(tau-3.66)/120,r=68.3+offset(a);c.lineTo(r*sin(a),r*cos(a))}
 c.lineTo(-26,37.4);c.bezierCurveTo(-17,46.6,-12,58.8,0,58.8);c.bezierCurveTo(12,58.8,17,46.6,26,37.4);c.closePath()
}
const mow=()=>{for(let j=-80;j<80;j+=8){c.fillStyle='#b3fd6733';c.fillRect(j,-80,4,160)}}
grass();c.fillStyle=TURF;c.fill()
c.save();c.clip();mow()
for(let d of [-1,1]){c.save();c.translate(d*20.1,34.2);c.rotate(-d*PI/4);c.fillStyle='#ffffffbd';c.font='bold 1.6px Arial';c.textAlign='center';c.fillText('GodLights',d*-10.7,1.75);c.strokeStyle='white';c.lineWidth=.12;c.strokeRect(d>0?6:-9,-1,3,1.7);c.restore()}
c.restore()
// Base paths are clay strips with turf on both sides; the skin arc runs from line to line.
let clay=CLAY
c.beginPath();c.moveTo(0,53.2);c.lineTo(-26.4,26.8);c.arc(0,32.6,27,PI+.215,-.215);c.lineTo(0,53.2);c.closePath();c.fillStyle=clay;c.fill()
c.save();c.beginPath();c.moveTo(0,48.6);c.lineTo(17,31.6);c.lineTo(0,14.6);c.lineTo(-17,31.6);c.closePath();c.clip();c.fillStyle=TURF;c.fillRect(-20,10,40,42);mow();c.restore()
for(let s of [-1,1]){disk(s*19.4,31.6,4,clay);c.strokeStyle='white';c.lineWidth=.16;c.beginPath();c.moveTo(0,51);c.lineTo(s*76,-25);c.stroke();c.strokeRect(s*.4,50,s*1.2,2)}
disk(0,12.2,4,clay);disk(0,32.6,2.8,clay);disk(0,51,4,clay);c.strokeStyle='white';c.lineWidth=.09;for(let d of [-1,1]){c.strokeRect(.45*d,50,1.22*d,1.84);c.beginPath();c.arc(21*d,47,2.45,0,tau);c.stroke()}
c.beginPath();c.moveTo(10.35,41.95);c.lineTo(19.65,32.65);c.stroke()
for(let i=0;i<180000;i++){c.fillStyle=i%2?'#ffffff10':'#00000014';c.fillRect(Math.random()*150-75,Math.random()*150-75,.088,.09)}
})
mesh(new T.PlaneGeometry(153.6,153.6),field,0,0,0).rotation.x=-PI/2
mesh(new T.CylinderGeometry(.9,2.8,.27,48),CLAY,0,.135,32.6)
box('white',0,.28,32.6,.6,.03,.15)
for(let [x,z] of [[0,51],[19.4,31.6],[-19.4,31.6],[0,12.2]])box('white',x,.05,z,.48,.1,.48,PI/4)
const light='#ffffff',steel='#535866',dark='#20212e',wine='#861538',stone='#777886'
materials[light]=new T.MeshBasicMaterial({color:light})
function sign(txt,bg,fg,w,h){return texture(w,h,c=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.font='italic 900 '+h*.68+'px Arial';c.textAlign='center';c.fillText(txt,w/2,h*.74,w*.92)})}
let ribbon=sign('GodLights',wine,'white',1024,80),ad=sign('GOCHEOK SKY DOME',PAD,'white',1024,112)
const wallAds=[['GodLights','#ffffff'],['GOCHEOK SKY DOME','#ffd34d'],['GodLights','#ff8fae'],['SKY DOME','#ffffff'],['GOCHEOK','#9fd3ff'],['FIGHTING','#ffd34d']].map(([t,c])=>{const m=sign(t,'#0000',c,1024,112);m.transparent=true;return m})
function panel(m,r,y,a,w,h,fit=false){let R=r+offset(a),f=face(a,r),p=mesh(new T.PlaneGeometry(w,h),m,R*sin(a),y,R*cos(a));p.rotation.y=f+PI
// Boxes made by ring() are narrowed by R/r near the dugouts; a fitted panel gets the same width so it ends where the box ends.
if(fit)p.scale.x=R/r/cos(f-a)}
// 67.59 m at the crown.
function height(r){return 67.59-.00345*r*r}
function climb(a){return .46+.22*min(1,max(0,(cos(a)+.64)*2))}
function tier(j,a){return 2.1+(j+1)*climb(a)+(j>=14?3:0)}
// Words picked out in white seats on the upper outfield deck, either side of the centre board.
const GLYPH={G:'01110 10001 10000 10111 10001 10001 01110',O:'01110 10001 10001 10001 10001 10001 01110',D:'11100 10010 10001 10001 10001 10010 11100',L:'10000 10000 10000 10000 10000 10000 11111',I:'01110 00100 00100 00100 00100 00100 01110',H:'10001 10001 10001 11111 10001 10001 10001',T:'11111 00100 00100 00100 00100 00100 00100',S:'11111 10000 10000 11111 00001 00001 11111'}
for(const k in GLYPH)GLYPH[k]=GLYPH[k].split(' ')
function lettered(j,a){
 const row=23-j;if(row<0||row>6)return false
 // Two letters to a block, so the stairs fall between them.
 const u=atan2(sin(a),-cos(a))/step,q=floor(u),word={'-3':' G','-2':'OD',1:'LI',2:'GH',3:'TS'}[q]
 const col=floor((u-q-.5)*step*95/1.26+5.5),letter=word?.[floor(col/6)]
 return !!GLYPH[letter]&&col>=0&&col<11&&col%6<5&&GLYPH[letter][row][col%6]==='1'
}
function seatColor(j,a,k){
if(cos(a)<-.64)return lettered(j,a)?'#eef3f4':['#6996a5','#689bab','#75a8b2'][k%3]
// Diamond Club: burgundy seats behind the plate, 14 m from the catcher.
if(j<4&&cos(a)>.93)return ['#6d1c2c','#7b2434','#5f1726'][k%3]
return j<14?['#a2adba','#abb6c2','#99a5b3'][k%3]:['#929fae','#9ba8b6','#8996a6'][k%3]
}
// Entrances to the stands, placed from the photographs: 12 on each infield deck, 6 on the upper and 4 on the lower outfield deck.
// a: angle, j: first of the four rows it is cut into. Each belongs to one of the outside gates A to G.
const GATES={A:'홈 출입문',B:'홈 출입문',C:'중앙 출입문',D:'원정 출입문',E:'원정 출입문',F:'외야 출입문',G:'외야 출입문'}
const PORTALS=[]
for(const [first,centre,list] of [[8,0,[10,30,40,60,70,80]],[17,0,[10,20,30,50,60,70]],[10,PI,[25,40]],[15,PI,[10,25,40]]])for(const s of [-1,1])for(const deg of list){
 const side=centre?-s:s
 PORTALS.push({a:atan2(sin(centre+s*deg*PI/180),cos(centre+s*deg*PI/180)),j:first,gate:centre?side<0?'F':'G':deg<15?'C':deg<35?s>0?'B':'D':s>0?'A':'E'})
}
const rowR=j=>72+j+(j>=14?3:0)
const apart=(a,b)=>abs(atan2(sin(a-b),cos(a-b)))
// The portal cut into row j at this angle. before/after widen it by rows, for the landings in front and behind.
function portalAt(a,j,before=0,after=0){return PORTALS.find(p=>j>=p.j-before&&j<p.j+4+after&&(j>=14)===(p.j>=14)&&apart(a,p.a)<step/6)}
// The dugouts are built in under the first three rows of the stands, behind an opening in the wall.
const DUG={a:.57,from:-.156,to:.238,ceil:2.36,back:72.5}
function dug(a){const d=abs(a>PI?a-tau:a)-DUG.a;return d>DUG.from&&d<DUG.to}
// Cheering blocks: three sectors on each side of the infield, between the dugouts and the outfield opening.
const cheerSector=i=>i>=6&&i<=8||i>=27&&i<=29,STAGE_Y=3.3,STAGE_R=[71.5,74.5]
const arches=[]
// Roof: a wide skylight under a lattice of trusses running both ways, a ring truss around it, and radial trusses
// from the ring down to the wall under a dark ceiling.
const SKY=54,PALE='#c4beb3',DIM='#b3aea4'
for(const turn of [0,1])for(let n=-5;n<=5;n++){
 const c=n*9.6,span=Math.sqrt(SKY*SKY-c*c),m=2*Math.max(3,Math.round(span/5.5))
 const p=(k,h)=>{const u=span*(k*2/m-1),r=hypot(u,c);return turn?[c,height(r)-h,u]:[u,height(r)-h,c]}
 for(let k=0;k<m;k++){
  arches.push([p(k,.9),p(k+1,.9),.3,PALE],[p(k,3.6),p(k+1,3.6),.34,PALE])
  arches.push([p(k,k%2?.9:3.6),p(k+1,k%2?3.6:.9),.17,PALE])
 }
}
for(let i=0;i<36;i++){
 const a=i*step,p=(k,h,t=a)=>{const r=SKY+k*5.8;return [r*sin(t),height(r)-h,r*cos(t)]}
 for(let k=0;k<8;k++){
  arches.push([p(k,4.2),p(k+1,4.2),.48,DIM],[p(k,k%2?.9:4.2),p(k+1,k%2?4.2:.9),.26,DIM])
  // Braces between neighbouring trusses
  arches.push([p(k,4.2),p(k+1,1.4,a+step/2),.2,DIM],[p(k,4.2,a+step),p(k+1,1.4,a+step/2),.2,DIM])
  if(k%2)arches.push([p(k,4.2),p(k,4.2,a+step),.22,DIM])
 }
}
for(let [a,b,w,c] of arches)beam(c,a,b,w)

const roof=mesh(new T.LatheGeometry(Array.from({length:31},(_,i)=>new T.Vector2(i*3.5,height(i*3.5))),96),new T.MeshLambertMaterial({color:'#5d5e60',side:T.DoubleSide}),0,0,0)
let skylight=mesh(new T.LatheGeometry(Array.from({length:17},(_,i)=>new T.Vector2(i*SKY/16,height(i*SKY/16)-.28)),96),new T.MeshBasicMaterial({color:'#f7ece3',side:T.DoubleSide}),0,0,0)
for(let i=-32;i<32;i++){
 let point=j=>{let a=j*PI/128,x=90*sin(a),z=51-90*cos(a);return [x,height(hypot(x,z))-3.1,z]}
 beam('#ffca29',point(i),point(i+1),.35)
}
const hanging=[]
for(let n=0;n<8;n++){
 let a=(n+.5)*tau/8
 for(let k=0;k<5;k++){
 let r=SKY-2-k*k*.036,h=height(SKY)-6.6-k*.52
 ring('#171923',r,h,1.45,.49,.69,a)
 hanging.push([a,r,h])
 }
}
for(let i=0;i<96;i++){
let a=i*tau/96,b=(i+1)*tau/96,top=height(SKY),pt=(a,y,r=SKY)=>[r*sin(a),y,r*cos(a)]
for(let y of [top-.8,top-3.2,top-5.6])beam(PALE,pt(a,y),pt(b,y),.42)
beam(PALE,pt(a,i%2?top-5.6:top-.8),pt(b,i%2?top-.8:top-5.6),.24)
}
let glow=texture(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#ffffffee');g.addColorStop(.22,'#cce6ff55');g.addColorStop(1,'#aaccff00');c.fillStyle=g;c.fillRect(0,0,128,128)})
for(let i=0;i<144;i++){
let a=i*tau/144,next=a+tau/144,pt=(r,h,t=a)=>[r*sin(t),height(r)-h,r*cos(t)]
for(let r=60;r<=100;r+=5){
beam(steel,pt(r,.4),pt(r,.4,next),.14)
if(i%12===0){beam(steel,pt(r,.4),pt(r-5,.4),.25);beam(steel,pt(r,2.6),pt(r-5,2.6),.24);beam(steel,pt(r,2.6),pt(r-5,.4),.15);beam(steel,pt(r,.4),pt(r,2.6),.13)}
}
if(i%12===6){
for(let j=-5;j<=5;j++)for(let k=0;k<3;k++)ring(light,66,43+k*.67,.71,.52,.62,a+j*.012)
ring(dark,66.5,43.7,9,2.5,.32,a)
let sp=new T.Sprite(new T.SpriteMaterial({map:glow.map,blending:T.AdditiveBlending,depthWrite:false}));sp.position.set(65*sin(a),44,65*cos(a));sp.scale.set(21,15,1);scene.add(sp)
}
ring('#2b313e',104,17,4.62,35,1,a)
if(i%2===0){
for(let j=0;j<4;j++){
let p=(t,h)=>[102*sin(t),h,102*cos(t)],b=a+tau/72
beam('#96989b',p(a,j*9),p(b,(j+1)*9),.25)
beam('#96989b',p(b,j*9),p(a,(j+1)*9),.25)
}
}
// Plain metal wall above the stands; tall blue glazing only in the open corners behind the video boards.
for(let k=0;k<4;k++)ring(i%4?'#4c5059':steel,100.6,26+k*1.55,4.25,1.42,.17,a)
if(gap(a))for(let k=0;k<4;k++)ring('#54789a',100.4,4+k*3.1,4.1,2.8,.17,a)
if(i%2===0)ring('#d6dbe1',100.35,26,.35,12,.42,a)
const lowWall=cheerSector(floor(i/4))
if(i%4===0&&cos(a)>0&&!gap(a)&&!lowWall&&!dug(a))for(let k=0;k<5;k++)ring(stone,70.56+k*.21,.21*(k+1),2.6,.42*(k+1),.24,a)
if(dug(a)){ring(PAD,70,(DUG.ceil+3.5)/2,3.1,3.5-DUG.ceil,.4,a);ring(PADTOP,70,3.55,3.1,.13,.5,a)}
else if(lowWall){ring(PAD,70,.6,3.1,1.2,.4,a);ring(PADTOP,70,1.25,3.1,.13,.5,a)}
else if(i%4!==0||cos(a)<0||gap(a)){ring(PAD,70,1.75,3.1,3.5,.4,a);ring(PADTOP,70,3.55,3.1,.13,.5,a)}
else{ring('#123440',70,3,3.1,1,.4,a);ring(light,70,2.5,3,.08,.5,a)}
if(i%4===2&&cos(a)<0)panel(wallAds[(i>>2)%wallAds.length],69.57,1.88,a,8.4,1.05)
// Bare concrete behind the fence where there are no stands, and a ledge between the fence and the first row elsewhere.
if(gap(a))for(let r=72.6;r<103;r+=5)ring('#4b4e57',r,.03,r*tau/144+.12,.06,5.05,a)
else if(!blind(a)&&!(i%4===0&&cos(a)>0)&&!lowWall){const h=2.3,low=dug(a)?DUG.ceil+.02:0;ring('#595964',70.85,(low+h+.25)/2,3.25,h+.25-low,1.4,a)}
if(gap(a)||blind(a))continue
let deck=tier(13,a)
if(i%4){
ring('#101d30',87,deck+1.2,3.83,2.36,.8,a)
// Sixteen sky boxes behind the plate; elsewhere the concourse stays dark under the deck.
if(min(i,144-i)<=10){
 ring('#33445a',86.55,deck+1.42,3.3,1.5,.15,a);ring('#d8d4ca',86.45,deck+.72,3.4,.1,.12,a)
 ring(light,86.3,deck+2.24,3.4,.07,.3,a);for(const d of [-.019,0,.019])ring('#aeb4bb',86.42,deck+1.42,.07,1.5,.14,a+d)
}else ring('#39414f',86.5,deck+1.55,3.6,.08,.12,a)
ring('#b9b4aa',86.5,deck+2.78,3.86,.86,1.1,a)
for(let j of [6,19]){
let d=j===6?78.55:94.55
ring('#e6e8eb',d,tier(j,a)+.21,d*.044,.55,.14,a)
ring(steel,d,tier(j,a)+.8,d*.044,.08,.14,a)
}}
if(i%4===2){
panel(ribbon,86.29,deck+.38,a,11,.75)

}

}
for(let i=0;i<36;i++){
let a=i*step
if(gap(a+step/2))continue
for(let j=0;j<26;j++){
if(blind(a+step/2)&&j<14)continue
if(j<3&&cheerSector(i))continue
let r=72+j,y=tier(j,a+step/2)
if(j>=14)r+=3
for(let k=0;k<6;k++){
let t=a+(k+.5)*step/6,p=portalAt(t,j)
if(p){
 // Only the stairs beside the entrance remain of this part of the row.
 const w=r*step/6-1.74,at=p.a+(sin(t-p.a)>0?1:-1)*(1.74+w/2)/r
 ring(cos(a)>0?'#c9952f':'#8f8c88',r,y/2-.06,w,y+.12,1.07,at)
}else if(j<3&&dug(t))ring(j%2?'#595964':'#646473',r,(DUG.ceil+.25+y)/2,r*step/6+.04,y-DUG.ceil-.25,1.07,t)
else ring(j%2?'#595964':'#646473',r,y/2-.06,r*step/6+.04,y+.12,1.07,t)
}
// The ends of a stand: carry the stairs on solid concrete and close the side with a wall.
const bare=t=>gap(t)||blind(t)&&j<14
if(bare(a-step/2)){ring('#595964',r,y/2-.02,1.1,y+.02,1.07,a-.5/r);ring('#8f8c88',r,y/2+.45,.2,y+.9,1.07,a-1.1/r)}
if(bare(a+step*1.5))ring('#8f8c88',r,y/2+.45,.2,y+.9,1.07,a+step+.08/r)
const cut=portalAt(a,j)
// On the upper infield deck the stairs that lead to an entrance are painted yellow.
const yellow=j>=14&&cos(a)>0&&PORTALS.some(p=>p.j>=14&&apart(p.a,a)<.01)
if(!cut){ring(yellow?'#dba52c':'#aba7a3',r,y+.02,1.62,.045,1,a);if(yellow)ring('#d39d28',r-.56,y-.27,1.62,.62,.05,a);else ring('#ff773c',r-.405,y+.05,1.62,.02,.095,a)}
if(j<14&&cos(a)>.05&&!portalAt(a,j,1)){
 for(let side of [-1,1]){
 let t=a+side*.014
 ring('#929ca6',r,y+.46,.045,.9,.045,t)
 if(j!==13){
 let pt=(d,h)=>[(d+offset(t))*sin(t),h,(d+offset(t))*cos(t)]
 beam('#b5bec7',pt(r,y+.91),pt(r+1,y+.91+climb(t)),.055)
 }
 }
}
let n=floor((r*step-2)/.63)
for(let k=0;k<n;k++){
let t=a+step/2+(k-(n-1)/2)*.63/r,col=seatColor(j,t,k+i)
if(portalAt(t,j,1,cos(t)>0?1:0))continue
if(j<3&&cos(a)>-.5)ring('#48515d',r-.34,y+.71,.63,.065,.28,t)
chairs.push([col,r,y,t])
}
}
let h=tier(13,a+step/2);ring(stone,87,h/2,15.4,h,3.4,a+step/2)
for(let j=0;j<6;j++)ring(stone,85.8+j*.5,tier(13,a)+.25*j,2.5,1+j*.5,.54,a)
}
const gateSigns={}
for(const g in GATES)gateSigns[g]=texture(512,112,c=>{c.fillStyle='#0f7a55';c.fillRect(0,0,512,112);c.textBaseline='middle';c.fillStyle='#ffe14d';c.font='900 92px Arial';c.fillText(g,24,60);c.fillStyle='white';c.font='bold 62px sans-serif';c.fillText(GATES[g],112,60,384)})
for(const {a,j,gate} of PORTALS){
 const floorY=tier(j-1,a),back=rowR(j+3)+.5,top=tier(j+3,a)+climb(a)+.5
 ring('#8f8c88',rowR(j)+1.5,floorY/2+.01,3.7,floorY+.02,4.02,a)
 for(const s of [-1,1])for(let k=0;k<4;k++){const r=rowR(j+k),h=tier(j+k,a)+.8-floorY;ring(cos(a)>0?'#bd8a2b':'#d9d9d4',r,floorY+h/2,.24,h,1.04,a+s*1.62/r)}
 ring('#d9d9d4',back-.1,(floorY+top)/2,3.5,top-floorY,.24,a)
 ring('#12151d',back-.25,floorY+1.08,2.2,2.16,.08,a);ring(light,back-.3,floorY+2.08,1.9,.06,.08,a)
 panel(gateSigns[gate],back-.32,floorY+2.48,a,2,.44)
}
// Cheering platforms: the grey deck in front of the cheering blocks, with a LED fascia and speakers.
const stageBoards=[sign('GodLights  응원단상','#861538','white',1024,128),sign('AWAY  원정 응원단상','#1f3f7a','white',1024,128)]
for(const [n,a0] of [[0,6*step],[1,27*step]]){
 for(let k=0;k<18;k++){
  const t=a0+(k+.5)*step/6,w=73*step/6+.06
  ring('#6b7482',73,STAGE_Y/2,w,STAGE_Y,3.02,t)
  ring('#a3adbb',73,STAGE_Y+.02,w,.06,3.02,t)
  ring('#d5dbe2',71.75,STAGE_Y+.55,w,.05,.05,t)
  if(k%3===0)ring('#d5dbe2',71.75,STAGE_Y+.28,.05,.55,.05,t)
 }
 for(const d of [.26,.78]){const t=a0+3*step*d,k=cos(face(t,73)-t);panel(stageBoards[n],73-1.62/k,STAGE_Y-.6,t,16,1.1,true)}
 for(const d of [.03,.97])ring('#15171d',73.2,STAGE_Y+.95,1.1,1.9,.95,a0+3*step*d)
}
// Short runs follow the angled backstop, keeping stair openings clear.
const rails=[]
for(let i=-9;i<9;i++){
 let a=i*step,b=a+step
 for(let r of [71.53,78.51]){
 // The platform has its own railing; the stair rail would poke through its deck.
 if(r<75&&cheerSector((i+36)%36))continue
 let h=tier(r<75?0:7,a+step/2),at=(t,y)=>[(r+offset(t))*sin(t),y,(r+offset(t))*cos(t)]
 for(let k=0;k<=6;k++){
 let t=a+.016+(step-.032)*k/6
 let lo=at(t,h),hi=at(t,h+.84)
 beam('#818b95',lo,hi,.042)
 rails.push([lo,hi])
 if(k)for(let y of [.42,.84]){
 let u=at(t-(step-.032)/6,h+y),v=at(t,h+y)
 beam('#a6b2bd',u,v,.048);rails.push([u,v])
 }
 }
 }
}
const net=texture(128,128,c=>{
 c.fillStyle='#121820'
 for(let i=0;i<128;i+=16){c.fillRect(i,0,1,128);c.fillRect(0,i,128,1)}
})
net.transparent=true;net.depthWrite=false;net.opacity=.32
net.map.wrapS=net.map.wrapT=T.RepeatWrapping
net.map.repeat.set(10,13)
for(let i=-18;i<18;i++){
 let p=t=>new T.Vector3((69.64+offset(t))*sin(t),7.5,(69.64+offset(t))*cos(t))
 let u=p(i*step/2),v=p((i+1)*step/2),mid=u.clone().lerp(v,.5)
 let m=mesh(new T.PlaneGeometry(u.distanceTo(v),8),net,...mid.toArray())
 m.rotation.y=atan2(u.z-v.z,v.x-u.x)
 beam('#343947',[u.x,11.5,u.z],[v.x,11.5,v.z],.034)
 if(i%2===0)beam('#343947',[u.x,3.5,u.z],[u.x,11.5,u.z],.031)
}
const boards=[]
function mountBoard(material,a,r,y,w,h,depth){
  const radius=r+offset(a), gap=.045
  const frame=mesh(new T.BoxGeometry(w+1,h+1,depth),'#101522',radius*sin(a),y,radius*cos(a))
  frame.rotation.y=face(a,r)
  // Local +Z points at the wall. Show the legible back face to the stands.
  const plane=new T.PlaneGeometry(w,h)
  const uv=plane.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
  material.side=T.BackSide
  material.polygonOffset=true
  material.polygonOffsetFactor=-1
  material.polygonOffsetUnits=-2
  const decal=mesh(plane,material,0,0,-depth/2-gap,frame)
  decal.updateWorldMatrix(true,false)
  boards.push({decal,w,h})
}
// Boards repaint from the game state: the match line score, count and bases, the last hit, or the multiplayer room.
let boardNow=()=>({mode:'idle'})
const liveBoards=[]
function live(w,h,draw){
 const m=texture(w,h,c=>draw(c,boardNow()))
 const g=m.map.image.getContext('2d')
 liveBoards.push(()=>{draw(g,boardNow());m.map.needsUpdate=true})
 return m
}
// Home run call-out for the video boards: exit velocity, launch angle and distance.
function homerPanel(c,x,y,w,h,hr){
 const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#3a0a1c');g.addColorStop(.5,'#b01545');g.addColorStop(1,'#3a0a1c');c.fillStyle=g;c.fillRect(x,y,w,h)
 c.textAlign='center';c.fillStyle='#ffd34d';c.font='italic 900 '+h*.3+'px Arial, sans-serif';c.fillText('HOME RUN',x+w/2,y+h*.36,w*.9)
 const cols=[['타구 속도',hr.kmh,'km/h'],['발사 각도',hr.deg,'°'],['비거리',hr.m,'m']]
 cols.forEach(([l,v,u],i)=>{const cx=x+w*(i*2+1)/6
  c.fillStyle='#ffb7ca';c.font='bold '+h*.07+'px Arial, sans-serif';c.fillText(l,cx,y+h*.55)
  c.fillStyle='#fff';c.font='900 '+h*.17+'px Arial, sans-serif';c.fillText(String(v),cx,y+h*.76,w*.3)
  c.fillStyle='#ffd34d';c.font='bold '+h*.07+'px Arial, sans-serif';c.fillText(u,cx,y+h*.88)})
}
const scoreboard=live(1536,600,(c,b)=>{
c.fillStyle='#120e20';c.fillRect(0,0,1536,600);c.fillStyle='#910634';c.fillRect(0,0,1536,320);c.fillStyle='white';c.font='italic 900 220px Arial';c.textAlign='center';c.fillText(b.hr?'HOME RUN':'GodLights',768,240)
c.font='bold 54px monospace'
const rows=b.mode==='multi'?[['MULTI   '+b.code,'#ffcc57'],['PIT   '+b.pit,'white'],['BAT   '+b.bat,'white']]:(()=>{
 const m=b.m,n=m?m.inning:0
 const total=t=>m?m.runs[t]:0
 const part=t=>[0,1,2].map(k=>m&&(k<n-1||k===n-1&&(t===0||m.home))?m.line[k][t]:'-').join(' ')
 return [['TEAM   1 2 3   R','#ffcc57'],['AWAY   '+part(0)+'   '+total(0),m&&!m.home?'#7dffb0':'white'],['HOME   '+part(1)+'   '+total(1),m&&m.home?'#7dffb0':'white']]})()
rows.forEach(([t,col],i)=>{c.fillStyle=col;c.fillText(t,768,400+80*i,1400)})})
let brand=sign('서울특별시   GOCHEOK SKY DOME','#153451','white',1536,140)
let distance=live(400,144,(c,b)=>{c.fillStyle='#0b3039';c.fillRect(0,0,400,144);c.fillStyle='#ffe275';c.font='italic 900 98px Arial';c.textAlign='center';c.fillText(b.hit?b.hit.m+' m':'- m',200,106,380)})
panel(distance,69.45,2,PI,4,1.45)
let counts=live(1024,126,(c,b)=>{c.fillStyle='#101923';c.fillRect(0,0,1024,126);c.fillStyle='#ffcc46';c.font='italic 900 86px Arial';c.textAlign='center'
 const m=b.m,dots=(n,v)=>Array.from({length:n},(_,k)=>k<v?'●':'○').join(' ')
 if(b.mode==='multi')c.fillText('B '+dots(3,b.count[0])+'      S '+dots(2,b.count[1]),512,94,980)
 else c.fillText('S '+dots(2,m?m.strikes:0)+'    O '+dots(2,m?m.outs:0)+'    '+[2,3,1].map(k=>m&&m.bags.includes(k)?'◆':'◇').join(' '),512,94,980)})
for(let a of [PI]){
mountBoard(scoreboard,a,97,24.3,25,9.7,1.5)
panel(brand,96,30.2,a,25,2)
}
mountBoard(counts,0,85.94,15.6,12,1.5,.24)
box('#111722',0,7.45,-74.5,24,8.4,1)
// Twin video boards, 28.3 m x 12 m each, one on either side of centre: line-up, batter card, count, hit data, diamond, line score.
const LINEUP=[['LF','강태양',.298],['CF','한바다',.308],['3B','오세찬',.355],['DH','유나래',.292],['RF','서지후',.275],['2B','문건우',.298],['1B','백도현',.284],['C','노승우',.307],['SS','홍가람',.308]]
const bigScreen=live(1698,720,(c,b)=>{
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)},text=(t,x,y,size,col='white',align='left',weight='bold',w)=>{c.fillStyle=col;c.textAlign=align;c.font=weight+' '+size+'px Arial, sans-serif';c.fillText(t,x,y,w)}
 box(0,0,1698,720,'#15151d');box(0,0,1698,58,'#0d0d12')
 text('GOCHEOK SKY DOME',24,41,30,'#fff','left','900')
 text('GodLights',849,45,44,'#ff6f95','center','italic 900')
 text(b.clock||'--:--',1674,44,40,'#fff','right')
 // line-up
 LINEUP.forEach(([pos,name,avg],i)=>{const y=70+i*51;box(20,y,440,47,i?'#262631':'#c4224f');text(i+1,44,y+35,30,'#fff','center');text(pos,104,y+34,26,'#ffb7ca','center');text(name,150,y+35,31,'#fff','left');text('.'+String(round(avg*1000)).padStart(3,'0'),446,y+35,31,'#fff','right')})
 // batter card
 const g=c.createLinearGradient(480,70,960,530);g.addColorStop(0,'#6b1030');g.addColorStop(1,'#d0305f');c.fillStyle=g;c.fillRect(480,70,480,455)
 c.save();c.beginPath();c.rect(480,70,480,455);c.clip();c.fillStyle='#ffffff30';c.beginPath();c.arc(720,310,78,0,tau);c.fill();c.beginPath();c.ellipse(720,525,150,120,0,PI,tau);c.fill();c.restore()
 text('No. '+(b.who?.num??'-'),502,118,38,'#fff');text(b.who?.name||'플레이어',502,180,58,'#fff','left','900',430)
 // count
 const cnt=b.count||[0,0],outs=b.m?b.m.outs:0
 ;[['B',cnt[0],'#9be15d',3],['S',cnt[1],'#ffd34d',2],['O',outs,'#ff5a5a',2]].forEach(([l,n,col,max],i)=>{const y=70+i*98
  box(980,y,300,90,'#262631');text(l,1020,y+64,54,'#fff','center')
  for(let k=0;k<max;k++){c.fillStyle=k<n?col:'#474753';c.beginPath();c.arc(1090+k*68,y+45,25,0,tau);c.fill()}})
 // hit data
 box(980,364,300,161,'#262631');text('타구속도  km/h',1130,398,26,'#ffb7ca','center');text(b.hit?b.hit.kmh:'-',1130,456,58,'#fff','center','900');text(b.hit?b.hit.deg+'°  '+b.hit.m+' m':'발사각 · 비거리',1130,506,32,'#fff','center')
 // diamond
 box(1300,70,378,455,'#1c5a31')
 const cx=1489,cy=292,d=112,bag={H:[cx,cy+d],1:[cx+d,cy],2:[cx,cy-d],3:[cx-d,cy]}
 c.strokeStyle='#fff';c.lineWidth=6;c.fillStyle='#b9683f';c.beginPath();c.moveTo(...bag.H);c.lineTo(...bag[1]);c.lineTo(...bag[2]);c.lineTo(...bag[3]);c.closePath();c.fill();c.stroke()
 for(const k of [1,2,3]){c.fillStyle=b.m&&b.m.bags.includes(k)?'#ffd34d':'#fff';c.beginPath();c.arc(...bag[k],19,0,tau);c.fill()}
 c.fillStyle='#fff';c.fillRect(cx-13,cy+d-13,26,26)
 text(b.mode==='multi'?'멀티 · '+b.code:(b.m?round(b.m.inning)+'회 '+(b.m.home?'말':'초'):'경기 대기'),cx,494,38,'#fff','center','bold',350)
 // line score
 box(20,540,1658,40,'#262631')
 const L=b.m?.line||[]
 const cols=[...Array(9).keys()],x0=440,cw=118
 text('TEAM',44,571,30,'#ffb7ca');cols.forEach(k=>text(k+1,x0+k*cw+cw/2,571,30,'#ffb7ca','center'));text('R',x0+9*cw+84,571,30,'#ffb7ca','center')
 ;[['AWAY AI',0],['GodLights',1]].forEach(([nm,t],i)=>{const y=584+i*64;box(20,y,1658,60,i?'#c4224f':'#262631');text(nm,44,y+44,40,'#fff')
  cols.forEach(k=>{const on=b.m&&(k<b.m.inning-1||k===b.m.inning-1&&(t===0||b.m.home));text(on?L[k][t]:'-',x0+k*cw+cw/2,y+44,40,'#fff','center')})
  text(b.m?b.m.runs[t]:'0',x0+9*cw+84,y+46,46,'#ffd34d','center')})
 if(b.hr)homerPanel(c,0,58,1698,482,b.hr)
})
let banners=sign('GodLights','#f9fafc',wine,420,128)
for(let s of [-1,1]){
let a=2.17*s
mountBoard(bigScreen,a,84,17,28.3,12,1)
for(let j=0;j<3;j++){
let t=s*(1.66+j*.06)
ring(j%2?wine:'#e6e6df',87,21,4.8,17,.35,t)
panel(banners,86.75,22,t,4.6,1.5)
}
for(let i=0;i<9;i++){
let t=s*(1.575+i*.087),u=t+s*.087,p=(a,h)=>[88*sin(a),h,88*cos(a)]
beam('#a6acb3',p(t,0),p(t,39),.44)
for(let j=0;j<4;j++){beam('#95999b',p(t,j*10),p(u,j*10+10),.26);beam('#95999b',p(u,j*10),p(t,j*10+10),.26)}
}
}


// Dugouts follow the reference photos: navy ceiling with down lights, wooden benches in steps, a red and white sponsor wall,
// a navy rail at the front and a small turf lane with a net at one end.
const dugoutWall=texture(1920,192,c=>{
 for(let i=0;i<30;i++)for(let j=0;j<3;j++){
  const red=(i+j)%2===0
  c.fillStyle=red?'#c4202f':'#f1efe9';c.fillRect(i*64,j*64,64,64)
  c.fillStyle=red?'#ffffff':'#c4202f';c.font='italic 900 11px Arial';c.textAlign='center';c.fillText('GodLights',i*64+32,j*64+36)
 }
})
for(let s of [-1,1]){
const a=s*.57
const at=d=>a+s*d,H=DUG.ceil,mid=at((DUG.from+DUG.to)/2),wide=(DUG.to-DUG.from)*72.5+.8
ring('#16233f',72.55,H+.14,wide,.28,5,mid);ring('#7d8087',72.4,.03,wide,.06,4.9,mid);ring(dark,74.85,H/2,wide,H,.3,mid)
for(const d of [DUG.from,DUG.to])ring('#14264a',72.4,H/2,.3,H,5,at(d))
for(let k=-4;k<=4;k++)for(let m of [71.6,73.5])ring('#fff3cf',m,H-.02,.34,.03,.34,at(k*.04))
for(let k=-10;k<=10;k++)for(let m of [70.8,72.4,74])if((k+(m>71.6?1:0))%2===0)ring('#5b5e66',m,.065,.9,.02,1.6,at(k*.0121))
ring('#14264a',74.6,.55,21,1.1,.08,a)
panel(dugoutWall,74.4,1.45,a,21,1.7,true)
// stepped wooden benches
for(let k=0;k<3;k++){
 const top=.45+k*.38,r=73.3+k*.5
 ring('#c8764f',r,top/2,19.6,top,.5,a);ring('#d98d62',r,top+.01,19.6,.03,.5,a);ring('#a85e3c',r-.25,top/2,19.6,top,.03,a)
}
// bat rack, cooler and a high-back bench at the far end
ring('#a8743f',74.24,1.2,2.2,1.6,.3,at(.126))
for(let k=0;k<4;k++)ring('#2b2018',74.07,.75+k*.34,2,.06,.05,at(.126))
ring('#c4202f',72.4,.5,.8,1,.8,at(-.128))
ring('#c8764f',72.2,.5,.5,1,2.6,at(.148));ring('#c8764f',71.95,.9,.5,1.8,.14,at(.148))
// navy rail with a net in the opening; the way in is at the end nearer the plate
for(let k=-2;k<=2;k++)ring('#26324d',70.1,H/2,.12,H,.12,at(.0175+k*.066))
ring('#14264a',69.9,1.05,18.4,.18,.14,at(.0175))
for(let k=-5;k<=5;k++)ring('#14264a',69.9,.52,.16,1.05,.16,at(.0175+k*.0262))
for(let y of [.3,.6,.9])ring('#10151f',69.95,y,18.4,.03,.03,at(.0175))
ring(light,70.35,H-.05,17,.045,.12,a);panel(ribbon,69.72,2.92,a,15,.62,true)
// turf lane behind a net at the far end
ring('#2f7d3a',72.2,.07,4.6,.12,4,at(.194))
for(let y of [.5,1,1.5,2])ring('#10151f',70.1,y,5,.05,.05,at(.196))
}
// Wine coloured slab beside each stand (kept as before; no pitching track)
for(let s of [-1,1]){
ring(wine,68,.49,9,.98,3,s*1.32)
{const k=cos(face(s*1.32,68)-s*1.32);panel(ribbon,68-1.62/k,.52,s*1.32,8.8,.9,true)}
ring('#ffbc14',69,7,.22,14,.22,s*1.835)
}
for(let i=0;i<36;i++){
let a=i*step+.085;if(gap(a)||blind(a))continue
ring('#384050',87,tier(13,a)+.6,11,1.4,.4,a)
if(i%12===0&&i!==0){ring(wine,87,tier(13,a)+1.38,10,2.7,1.1,a);panel(sign(i%2?'SNACK BAR':'TEAM STORE',wine,'white',512,66),86.36,tier(13,a)+1.62,a,9,1.2)}
}
// Everything fixed is drawn in sectors, coloured per piece, so one draw covers all colours and unseen sectors are skipped.
const paint=new T.MeshLambertMaterial({color:'#fff'}),glowPaint=new T.MeshBasicMaterial({color:'#fff'}),seatPaint=new T.MeshLambertMaterial({color:'#fff',vertexColors:true})
// A seat is one shape: back, cushion and dark leg. From afar only the faces that can be seen are left.
function seatShape(near){
 const pos=[],nor=[],col=[]
 const add=(x,y,z,w,h,d,faces,shade)=>{for(const [axis,sg] of faces){
  const n=[0,0,0],u=[0,0,0],v=[0,0,0];n[axis]=sg;u[(axis+1)%3]=1;v[(axis+2)%3]=sg
  for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
   pos.push(x+(n[0]+u[0]*p+v[0]*q)*w/2,y+(n[1]+u[1]*p+v[1]*q)*h/2,z+(n[2]+u[2]*p+v[2]*q)*d/2);nor.push(...n);col.push(shade,shade,shade)}
 }}
 const sides=near?[[0,1],[0,-1]]:[]
 add(0,.54,.2,.55,.6,.11,[[2,-1],[2,1],[1,1],...sides],1)
 add(0,.28,0,.55,.12,.46,[[1,1],[2,-1],...sides],1)
 add(0,.12,0,.35,.23,.25,[[2,-1],...sides],.03)
 const g=new T.BufferGeometry
 for(const [name,list] of [['position',pos],['normal',nor],['color',col]])g.setAttribute(name,new T.Float32BufferAttribute(list,3))
 return g
}
const seatNear=seatShape(true),seatFar=seatShape(false),seatBlocks=[]
{
 const SECTORS=16,tint={},groups={}
 const put=(kind,c,m)=>{
  const a=atan2(m.elements[12],m.elements[14]),k=kind+floor((a+PI)/tau*SECTORS)%SECTORS
  ;(groups[k]??=[]).push([tint[c]??=new T.Color(c),m])
 }
 for(const c in batches){for(const m of batches[c])put(materials[c]?.isMeshBasicMaterial?'glow':m.elements[13]>34?'roof':'solid',c,m);delete batches[c]}
 for(const [c,r,y,a] of chairs){
  const f=face(a,r),R=r+offset(a)
  dummy.position.set(R*sin(a),y,R*cos(a));dummy.rotation.set(0,f,0,'YXZ');dummy.scale.set(R/r/cos(f-a),1,1);dummy.updateMatrix()
  put('seat',c,dummy.matrix.clone())
 }
 chairs.length=0
 for(const k in groups){
  const list=groups[k],seat=k.startsWith('seat'),inst=new T.InstancedMesh(seat?seatNear:cube,seat?seatPaint:k.startsWith('glow')?glowPaint:paint,list.length)
  list.forEach(([c,m],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c)})
  inst.computeBoundingSphere();inst.matrixAutoUpdate=false;scene.add(inst)
  if(seat)seatBlocks.push(inst)
 }
}
// Seats more than about 25 m away use the light shape.
function seatDetail(){for(const b of seatBlocks){const near=cam.position.distanceTo(b.boundingSphere.center)-b.boundingSphere.radius<12;b.geometry=near?seatNear:seatFar}}
// ---- 응원하기: the player cheers from the cheering blocks or the platform with thunder sticks ----
const cheer={until:0,beat:0,combo:0,last:0,side:1}
const sticks=new T.Group;sticks.visible=false;scene.add(sticks)
const stickColors=['#ff4f7a','#ffd34d'],stickMats=stickColors.map(c=>new T.MeshBasicMaterial({color:c}))
const stickArms=[-1,1].map(sg=>{
 const g=new T.Group;g.position.set(sg*.42,-.5,-.95);g.scale.setScalar(.62);sticks.add(g)
 mesh(new T.CylinderGeometry(.05,.058,.78,12),stickMats[0],0,.39,0,g).userData.stick=true
 mesh(new T.CylinderGeometry(.03,.03,.2,8),'#1d1f27',0,-.08,0,g)
 return g
})
const chants=[['GodLights!','파이팅!','GodLights 파이팅!','영웅들 파이팅!','GodLights 승리!'],['파이팅!','가자!','힘내라!','화이팅!','이겨라!']]
// 1: first-base side (home cheering), 2: third-base side (away cheering), 0: not a cheering spot
function cheerZone(){
 const a=atan2(x,z),r=hypot(x,z)-offset(a)
 if(r<STAGE_R[0]||r>86.5||!cheerSector(floor((a+tau)%tau/step)))return 0
 return sin(a)>0?1:2
}
function cheerNow(){
 const side=cheerZone()
 if(!side||room||drill||challenge||state!=='play')return
 const now=performance.now()
 cheer.combo=now-cheer.last<1300?cheer.combo+1:1
 cheer.last=cheer.beat=now;cheer.until=now+5000;cheer.side=side;tutorialHit('cheer')
 stickMats[0].color.set(stickColors[side-1])
 tell(chants[side-1][cheer.combo%5]+'  ·  '+cheer.combo+'연속 응원',1)
}
function cheerFrame(now){
 const side=cheerZone(),ok=side&&!room&&!drill&&!challenge&&state==='play'
 $('#cheerBtn').hidden=!ok
 const on=ok&&now<cheer.until&&!third
 sticks.visible=on
 if(!on)return
 sticks.position.copy(cam.position);sticks.rotation.set(0,yaw,0)
 const u=(now-cheer.beat)/1000,kick=max(0,1-u*2.4),idle=sin(now/170)*.1
 stickArms.forEach((g,i)=>{
  const sg=i?1:-1
  g.rotation.z=-sg*(.3+.55*kick*sin(u*24)+idle)
  g.rotation.x=-.3-.35*kick
 })
}
// ---- Tutorial: a short guided run on the field. Each step completes by itself; it can always be skipped. ----
const tut={on:false,i:0,x0:0,z0:0,yaw0:0,seen:false,ran:false,cheered:false,doneAt:0}
const TUTORIAL_KEY='gocheokTutorial'
const tutorialSeen=()=>{try{return localStorage.getItem(TUTORIAL_KEY)==='1'}catch{return true}}
const tutorialMark=()=>{try{localStorage.setItem(TUTORIAL_KEY,'1')}catch{}}
const TUT=[
 {t:'이동',m:()=>mobile?'왼쪽 스틱으로 걸어 보세요. 끝까지 밀면 달려요.':'WASD로 걸어 보세요. Shift를 두 번 누르면 달리기가 고정돼요.',ok:()=>hypot(x-tut.x0,z-tut.z0)>4},
 {t:'시점',m:()=>mobile?'오른쪽 화면을 드래그해서 둘러보세요.':'마우스를 움직여 둘러보세요. Alt를 누르는 동안은 커서를 쓸 수 있어요.',ok:()=>abs(yaw-tut.yaw0)>.7},
 {t:'타석으로',m:()=>'미니맵을 보고 홈플레이트 옆의 흰색 타석으로 이동하세요.',ok:()=>inBox()},
 {t:'타격',m:()=>(mobile?'배팅 버튼':'좌클릭')+'으로 투구를 시작하고, 공이 날아오면 한 번 더 눌러 스윙하세요.',ok:()=>{if(flight==='pitch')tut.seen=true;return tut.seen&&flight!=='pitch'}},
 {t:'진루',m:()=>'타구가 나가면 '+(mobile?'진루 버튼으로 달리거나 멈추고, 슬라이딩 버튼':'좌클릭이나 R로 달리거나 멈추고, 우클릭')+'으로 슬라이딩하세요. 타구가 안 나왔다면 다시 쳐 보세요.',ok:()=>tut.ran},
 {t:'응원',m:()=>'1루나 3루 쪽 회색 응원단상 뒤 응원석으로 가서 '+(mobile?'응원하기 버튼':'C')+'을 눌러 보세요. 계단은 단상 뒤쪽에 있어요.',ok:()=>tut.cheered}
]
function tutorialShow(){
 const card=$('#tutor')
 if(!tut.on){card.hidden=true;return}
 const done=tut.i>=TUT.length
 card.hidden=false
 $('#tutorStep').textContent=done?'완료':(tut.i+1)+' / '+TUT.length
 $('#tutorTitle').textContent=done?'튜토리얼 끝!':TUT[tut.i].t
 $('#tutorText').textContent=done?'자유롭게 즐기세요. 메인 화면의 튜토리얼에서 다시 볼 수 있어요.':TUT[tut.i].m()
 $('#tutorNext').hidden=done
 $('#tutorEnd').innerHTML=(done?'닫기':'종료')+'<kbd>'+(done?'N':'⇧N')+'</kbd>'
}
function tutorialStop(finished){
 tut.on=false;$('#tutor').hidden=true
 if(finished)tutorialMark()
}
function startTutorial(){
 close()
 start()
 Object.assign(tut,{on:true,i:0,x0:x,z0:z,yaw0:yaw,seen:false,ran:false,cheered:false})
 tutorialShow()
}
function enterField(){
 if(tutorialSeen())return start()
 popup('처음 오셨나요?','<p>이동, 타격, 주루, 응원을 직접 해 보면서 배우는 1분짜리 튜토리얼이 있어요.</p>')
 button(article,'튜토리얼 시작',startTutorial,true)
 button(article,'바로 입장',()=>{tutorialMark();close();start()})
}
function tutorialAdvance(){
 tut.i++;tut.seen=false;tut.ran=false;tut.x0=x;tut.z0=z;tut.yaw0=yaw
 tutorialShow()
}
function tutorialFrame(){
 if(!tut.on)return
 if(state==='menu'){tutorialStop(false);return}
 if(tut.i>=TUT.length||state!=='play'||!modal.hidden)return
 if(TUT[tut.i].ok())tutorialAdvance()
}
function tutorialHit(kind){if(tut.on&&tut.i===(kind==='cheer'?5:4)){kind==='cheer'?tut.cheered=true:tut.ran=true}}
addEventListener('keydown',e=>{
 if(!tut.on)return
 if((e.code==='KeyR'||e.code==='KeyC')&&!cheerZone())tutorialHit('run')
 if(e.code==='KeyN'&&modal.hidden){if(!e.shiftKey&&tut.i<TUT.length)tutorialAdvance();else tutorialStop(true)}
})
const player=new T.Group;scene.add(player)
function part(c,x,y,z,w,h,d){let m=mesh(cube,c,x,y,z,player);m.scale.set(w,h,d);return m}
part('white',0,1.09,0,.52,.64,.31);part(wine,0,.8,0,.51,.08,.32);part('#d99c76',0,1.58,0,.33,.35,.34);part(wine,0,1.78,0,.38,.16,.4);part(wine,0,1.72,-.21,.35,.035,.26)
let limbs=[]
for(let s of [-1,1]){limbs.push(part('white',s*.13,.46,0,.22,.68,.25),part(wine,s*.34,1.13,0,.15,.5,.23));part(dark,s*.13,.088,-.04,.23,.17,.34)}
let label=mesh(new T.PlaneGeometry(.47,.51),wine,0,1.1,.158,player)
// Team uniforms: jersey, sleeves and cap take the team colour; the chest shows nickname and number.
const lightOn=hex=>{const n=parseInt(hex.slice(1),16);return ((n>>16)*.299+((n>>8)&255)*.587+(n&255)*.114)>150}
const jerseys=new Map()
function jerseyLabel(name,num,hex){
 const key=name+'|'+num+'|'+hex
 let m=jerseys.get(key)
 if(!m){
  if(jerseys.size>60)jerseys.clear()
  const ink=lightOn(hex)?'#1b1b1f':'#ffffff'
  m=texture(256,280,c=>{c.fillStyle=hex;c.fillRect(0,0,256,280);c.fillStyle=ink;c.textAlign='center';c.font='bold 52px sans-serif';c.fillText(name,128,60,236);c.font='900 190px Arial';c.fillText(String(num),128,245,250)})
  jerseys.set(key,m)
 }
 return m
}
function dress(m,p){
 const team=TEAMS[p?.team]
 if(!team)return false
 const key=p.team+'|'+p.number+'|'+p.nickname
 if(m.userData.dressed===key)return true
 m.userData.dressed=key
 const body=mat(team[1]),trim=mat(lightOn(team[1])?'#1b1b1f':'#ffffff')
 for(const i of [0,3,4,6,9])m.children[i].material=body
 m.children[1].material=trim
 m.children[11].material=jerseyLabel(p.nickname,p.number,team[1])
 return true
}
const stock=player.children.map(c=>c.material)
function dressLocal(profile){
 if(profile&&dress(player,profile))return
 if(!player.userData.dressed)return
 player.userData.dressed=null
 player.children.forEach((c,i)=>c.material=stock[i]);uniform()
}
function uniform(){label.material=texture(256,280,c=>{c.fillStyle='white';c.fillRect(0,0,256,280);c.fillStyle=wine;c.textAlign='center';c.font='bold 56px sans-serif';c.fillText(cfg.name,128,62,245);c.font='900 195px Arial';c.fillText(cfg.num,128,247,250)})}
uniform()
let shadow=mesh(new T.CircleGeometry(.48,24),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.3}),0,.02,0);shadow.rotation.x=-PI/2
let tour=-1
let x=0,z=55,y=0,v=0,yaw=0,pitch=-.08,third=false,sit=false,state='menu',keys={},dx=0,dz=0,drag,padId,time=0
function terrain(x,z,check=true){
let a=atan2(x,z),r=hypot(x,z)-offset(a),side=abs(a-round(a/step)*step)*r
if((gap(a)||blind(a))&&r>69.45)return null
// Two levels here: the dugout for someone at field height, the front rows of the stand for anyone above it.
if(r>69.4&&r<74.6&&dug(a)){
 if(y<2){const d=abs(a)-DUG.a;return r>DUG.back||d>.222||d<-.142||r<70.3&&d>-.115?null:0}
 if(r<71.5)return null
}
if(r>100.48||abs(r-70)<.54&&(side>1.14||cos(a)<0))return null
if(r<69.5){
if(abs(abs(a)-1.32)*r<4.8&&r>66.1)return .98
return max(0,min(.27,(2.8-hypot(x,z-32.6))*.15))}
if(r>70.3&&r<71.5&&side>1.14)return null; if(r<71.5)return max(0,min(2.1,(r-70.27)*2))
if(r<STAGE_R[1]&&cheerSector(floor((a+tau)%tau/step)))return STAGE_Y
if(r>=85.5&&r<88.5){if(side>1.15&&r>86.13)return null;return tier(13,a)+(side>1.15?0:.5+floor((r-85.5)*2)*.5)}

let f=r-71.5-(r>=88.5?3:0)
const p=portalAt(a,floor(f),1,cos(a)>0?1:0)
if(p){
 const w=apart(a,p.a)*r,d=f-p.j
 if(d<0||d>=4)return tier(floor(f),a)
 if(check&&(abs(w-1.62)<.26||w<1.62&&d>3.6))return null
 return tier(w<1.62?p.j-1:floor(f),a)
}
if(check&&side>.79&&abs(f%1-.64)<.31)return null
return tier(floor(f),a)}
function move(u,w){if(room&&radiusAt(x+u,z+w)>69.25)return;let h=terrain(x+u,z+w);if(h!==null&&h<=y+.74){x+=u;z+=w}}
// Stand in an entrance, looking at the field.
function standAt({a,j}){
 clearSports();tour=-1;const r=rowR(j)+.6+offset(a)
 x=r*sin(a);z=r*cos(a);v=0;third=sit=false;y=terrain(x,z,false);yaw=atan2(x,z-18);pitch=-.12
}
function atDoor(){
 if(room||sit||slide)return null
 const a=atan2(x,z),r=hypot(x,z)-offset(a),f=r-71.5-(r>=88.5?3:0),p=r>71.5&&portalAt(a,floor(f))
 return p&&apart(a,p.a)*r<1.2&&f-p.j>2.9?p:null
}
function gateMenu(from){
 if(from){standAt(from);mode('play')}
 popup('출입문','<p class="note">나갈 출입문을 고르면 그쪽 관중석 입구로 들어갑니다.</p><div id="choices"></div>')
 const where={A:'1루 바깥쪽',B:'1루 안쪽',C:'포수 뒤',D:'3루 안쪽',E:'3루 바깥쪽',F:'외야 왼쪽',G:'외야 오른쪽'}
 for(const g in GATES)for(const upper of [false,true]){
  const p=PORTALS.find(p=>p.gate===g&&p.j>=14===upper)
  if(p)button($('#choices'),g+' '+GATES[g]+'<small>'+where[g]+(upper?' · 위층':' · 아래층')+'</small>',()=>{standAt(p);mode('play')})
 }
 button(article,from?'계속 둘러보기':'돌아가기',close,true)
}
function action(){
if(room)return
tour=-1
if(sit){sit=false;let a=atan2(x,z),r=hypot(x,z)-.38;x=sin(a)*r;z=cos(a)*r;return}
let a=atan2(x,z),r=hypot(x,z)-offset(a)
if(y<2&&r<74.6&&dug(a))return
if(r<71.5||r>=85.5&&r<88.5||r>100.49)return
if(portalAt(a,floor(r-71.5-(r>=88.5?3:0)),1,1))return
if(abs(a-round(a/step)*step)*r<1.4)a=round(a/step)*step+1.52/r
r=min(100,round(r))+offset(a);x=r*sin(a);z=r*cos(a);yaw=a;pitch=-.26;third=false;sit=true;y=terrain(x,z,false);v=0}
const ball=mesh(new T.SphereGeometry(BALL,20,14),new T.MeshBasicMaterial({color:0xfff9dc}),0,0,0)
for(let a of [-.48,.48]){
 let seam=mesh(new T.TorusGeometry(.094,.005,5,32),'#bd1740',a*.104,0,0,ball)
 seam.rotation.y=PI/2
}
let spot=mesh(new T.CircleGeometry(.18,20),new T.MeshBasicMaterial({color:0x201726,transparent:true,opacity:.42}),0,0,0)
spot.rotation.x=-PI/2
const bat=new T.Group,mitt=new T.Group
scene.add(bat,mitt)
for(let [a,b,h,l,c] of [[.025,.033,.31,.155,dark],[.036,.066,.34,.48,'#cd9059'],[.066,.069,.43,.865,'#e5b578']]){
 let m=mesh(new T.CylinderGeometry(b,a,h,14),c,0,0,-l,bat);m.rotation.x=-PI/2
}
for(let i=-2;i<=2;i++){
 let m=mesh(new T.SphereGeometry(1,9,6),i===-2?'#71371d':'#b76632',i*.064,.06-abs(i)*.021,i*i*.018,mitt)
 m.scale.set(.054,.15,.066);m.rotation.z=-i*.18
}
mesh(new T.SphereGeometry(.145,12,8),'#753b21',0,-.05,.05,mitt).scale.z=.6
const bp=ball.position,vel=new T.Vector3,origin=new T.Vector3
let solo=null,flip=null,item=null
let flight='held',age=0,wait=0,slide=0,swing=0,reach=0,arm=0,skidX=0,skidZ=0,notice='',ttl=0,bounced=false
const radiusAt=(X,Z)=>hypot(X,Z)-offset(atan2(X,Z))
function fieldOK(){return !sit&&tour<0&&radiusAt(x,z)<69.4}
function tell(s,t=1.4){notice=s;ttl=t}
function collect(){
 ruling=null;tagStart=null
 flight='held';wait=reach=swing=age=arm=ttl=0;ball.visible=spot.visible=bat.visible=mitt.visible=false
}
function clearSports(){
 stopRunner();flip=null
 $('#slide').hidden=false;hudText($('#slide').firstChild,'슬라이딩')
 $('#actions').style.display='';$('#pad').style.display=''
 ignoreBag=false;clearDefense();practicing=false;resetRun();collect();slide=0;player.rotation.x=player.rotation.z=0}
// Box edges and the pitch plane use field metres.
function inBox(X=x,Z=z){return abs(X)>=.32&&abs(X)<=1.54&&Z>=50&&Z<=51.84&&y<.18&&!slide}
let zone=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(.51,.75,.035)),new T.LineBasicMaterial({color:0xffe181}))
zone.position.set(0,.905,50.8);scene.add(zone)
function takeBox(){
 clearSports();tour=-1;x=-.82;z=51.25;y=yaw=v=0;pitch=-.12;third=false;mode('play')
}
function onRubber(){
 clearSports();tour=-1;x=0;z=32.6;y=.27;yaw=PI;v=0;pitch=-.12;third=false;mode('play')
}
let ruling=null,loft=false,bunt=false,tagStart=null
function bag(){return bagRadius(slide>0||drill?.dash>0)}
function judge(text){
 $('#safe').textContent=text;$('#safe').hidden=false;safeTime=2.2
}
function readContact(){
 measureHit()
 ruling=traceHit([...bp.toArray(),...vel.toArray()])
 if(['hr','roofHR'].includes(ruling.type)&&hitInfo)hrShow={...hitInfo,at:performance.now()+ruling.time*1000}
 else hrShow=null
 tagStart=null
}
function deadBall(type){
 const foul=type==='foul'
 if(!room&&drill){runnerResult(foul?'파울 · 다시 도전':'인정 2루타! 주자 진루',!foul);return}
 if(!room||room.batter){
  if(foul){clearSports();ignoreBag=true}
  else{
   clearSports();[x,z]=bases[1];baseNo=2;y=v=0;yaw=PI;pitch=-.1
  }
 }else collect()
 judge(foul?'파울!':'볼 데드 · 인정 2루타!')
}
function checkBallRule(){
 if(!ruling||flight!=='hit')return false
 let {roof,time,type}=ruling
 if(roof&&!ruling.touched&&age>=roof.time){
  ruling.touched=true
  if(type==='roofHR'){
   if(!room){clearDefense();homeRun()}
   collect();return true
  }
  if(type!=='double'&&time!==roof.time){
   bp.set(roof.x,roof.y-.1,roof.z)
   vel.x*=.35;vel.z*=.35;vel.y=-abs(vel.y)*.28
   judge(roof.ok?'천장 접촉 · 인플레이':'파울 지역 천장 · 포구 가능')
  }
 }
 if(age>=time&&(type==='double'||type==='foul')){
  if(!room)deadBall(type);else collect()
  return true
 }
 return false
}
function toggleLoft(){
 if(drill||!inBox()||room&&!room.batter)return
 // normal -> high -> bunt -> normal
 if(bunt){bunt=false}else if(loft){loft=false;bunt=true}else loft=true
}
$('#loft').onclick=toggleLoft
function ruleGuide(){
 popup('경기 규칙','<p>경기와 주루는 항상 1인칭입니다. 직접 달릴 때는 시선을 따라 이동 방향이 바뀝니다. 관중석·복도·관람 투어에서만 V로 시점을 전환할 수 있습니다.</p><p>베이스에 멈춰 3초가 지나면 주루가 종료됩니다. R로 계속 진루하거나 X로 직접 종료하세요. 홈런은 홈까지 돌아야 합니다.</p><p>스트라이크 존에 공이 조금이라도 걸치면 스트라이크입니다. 베이스 판정은 일반 90cm, 슬라이딩 1.2m입니다. 싱글 수비에서 태그를 피하려고 주로를 3피트 이상 벗어나거나 1루 송구를 방해하면 아웃입니다.</p><p>파울선 위는 페어입니다. 파울 뜬공도 떨어지기 전에 잡으면 아웃입니다. H 또는 타석의 타구 버튼으로 기본, 높은 타구, 번트를 고르세요.</p><p>가상 고척돔에서는 홈에서 90m 지점의 노란 경계 너머 페어 천장을 맞히면 홈런입니다. 안쪽에서 철골에 끼면 인정 2루타, 튕겨 나오면 인플레이입니다. 파울 지역 천장에 맞은 공은 포구하지 못하면 파울입니다.</p><p>가상 구장에 맞춰 단순화한 연습 규칙입니다.</p>')
 button(article,'닫기',close,true)
}

let room=null
const bases=BAGS,names=['1루','2루','3루','홈']
// Single-player defense. Keep the base receivers separate from the chasing fielders.
const defense=FIELDERS.map(([X,Z],i)=>{
 const m=player.clone()
 m.children[0].material=mat('#164569')
 m.children[4].material=mat('#112d49')
 m.children[11].material=sign(String(i+1),'#164569','white',96,96)
 const glove=mesh(new T.SphereGeometry(.16,8,6),'#af693a',-.34,.79,-.16,m)
 m.visible=false;scene.add(m)
 return {m,X,Z,glove}
})
let playAI=null,retired=false,ignoreBag=false
function clearDefense(){
 playAI=null;retired=false
 for(let f of defense)f.m.visible=false
}
function prepareDefense(){
 clearDefense()
 for(let f of defense){
  let m=f.m
  m.visible=true;m.position.set(f.X,f===defense[0] ? .27 : 0,f.Z)
  m.rotation.set(0,atan2(f.X,f.Z-51),0)
  for(let k of [5,6,8,9])m.children[k].rotation.x=0
  f.glove.position.set(-.34,.79,-.16)
 }
}
function finishRun(scored=false){
 baseIdle=0;homerLap=false;slide=0
 autoRun=runMode=beacon.visible=false
 $('#finish').hidden=true
 clearDefense();collect()
 if(!scored){ignoreBag=true;baseNo=0;safeTime=0;calls=[];$('#safe').hidden=true}
}
function retire(reason){
 if(drill){runnerResult(reason);return}
 finishRun()
 retired=true;calls.push(reason);tell(reason,2)
}
function chase(f,X,Z,dt,speed=7.7){
 const m=f.m,p=m.position,d=hypot(X-p.x,Z-p.z)
 if(d>.04){
  let a=min(1,dt*speed/d)
  p.x+=(X-p.x)*a;p.z+=(Z-p.z)*a
  p.y=max(0,min(.27,(2.8-hypot(p.x,p.z-32.6))*.15))
  m.rotation.y=atan2(p.x-X,p.z-Z)
 }
 m.children[5].rotation.x=d>.2 ? .55*sin(time*13):0
 m.children[8].rotation.x=-m.children[5].rotation.x
 m.children[6].rotation.x=d<2?1.3:0
 f.glove.position.set(-.32,d<2?1.13:.8,d<2?-.43:-.15)
}
function soloDefense(dt){
 let a=playAI
 if(!a||room||!dt)return
 a.clock+=dt
 const target=bases[a.to],receiver=defense[a.to+1]
 if(a.stage==='chase'){
  if(a.clock>.25&&baseNo>0)chase(defense[2],0,12.2,dt)
  if(!['hit','rest'].includes(flight)){playAI=null;return}
  // Fielders playing back need longer to charge a bunt.
  if(a.clock<(a.read??.18))return
  // Estimate the landing point until the first bounce, then shorten the lead.
  let lead=bounced ? .22:min(3.8,max(0,(vel.y+Math.sqrt(max(0,vel.y**2+19.62*(bp.y-1))))/9.81))
  let X=bp.x+vel.x*lead,Z=bp.z+vel.z*lead
  if(radiusAt(X,Z)>66){X=bp.x;Z=bp.z}
  let best=Infinity,nearest=null
  for(let i=0;i<defense.length;i++){
   let f=defense[i],p=f.m.position
   if(i===0||i===2||i>4){
    let d=hypot(p.x-X,p.z-Z)
    if(d<best){best=d;nearest=f}
   }
  }
  chase(nearest,X,Z,dt)
  for(let f of defense){
   let p=f.m.position
   if(hypot(p.x-bp.x,p.z-bp.z)>1.27||bp.y>p.y+2.25||vel.y>1&&!bounced)continue
   if(!bounced){if(drill)caughtFly(f);else retire('뜬공 아웃!');return}
   a.holder=f;a.to=baseNo;a.stage='field';a.clock=0
   flight='defense';vel.set(0,0,0);a.holder.m.children[6].rotation.x=1.45
   return
  }
 }else if(a.stage==='field'){
  if(receiver!==a.holder)chase(receiver,...target,dt)
  let p=a.holder.m.position
  bp.set(p.x,p.y+1.35,p.z)
  a.holder.m.rotation.y=atan2(p.x-target[0],p.z-target[1])
  a.holder.m.children[9].rotation.x=2.6-a.clock*3
  if(a.clock<.36)return
  a.start=bp.clone();a.duration=max(.06,hypot(p.x-target[0],p.z-target[1])/32,hypot(receiver.m.position.x-target[0],receiver.m.position.z-target[1])/7.7)
  a.stage='throw';a.clock=0
 }else if(a.stage==='throw'){
  chase(receiver,...target,dt)
  let t=min(1,a.clock/a.duration)
  bp.set(a.start.x+(target[0]-a.start.x)*t,a.start.y+(1.1-a.start.y)*t+4.905*a.duration**2*t*(1-t),a.start.z+(target[1]-a.start.z)*t)
  if(!drill&&a.to===0&&baseNo===0&&outOfLane(x,z)&&bp.y<2.15&&hypot(x-bp.x,z-bp.z)<.72){
   retire('쓰리피트 · 1루 송구 방해 아웃!');return
  }
  receiver.m.children[6].rotation.x=1.55
  if(t===1){
   receiver.m.position.set(target[0],0,target[1])
   a.holder=receiver;a.stage='cover';a.clock=0
  }
 }else if(a.stage==='rundown')rundown(a,dt)
}
// A runner caught between two bases who turns back is chased by the fielder with the ball while a teammate holds the other bag.
// The fielder throws ahead once the runner nears the teammate, so the ball keeps swapping ends until a tag or a safe slide.
function rundown(a,dt){
 const posts=a.posts,mate=a.mate,hold=a.holder
 chase(mate,...posts[a.mpost],dt)
 if(a.air>0){
  a.air=max(0,a.air-dt)
  const u=1-a.air/a.airT,to=mate.m.position
  bp.set(a.start.x+(to.x-a.start.x)*u,a.start.y+(1.3-a.start.y)*u+4.905*a.airT**2*u*(1-u),a.start.z+(to.z-a.start.z)*u)
  chase(hold,x,z,dt,2)
  if(!a.air){a.holder=mate;a.mate=hold;a.mpost=1-a.mpost;a.holder.m.children[6].rotation.x=1.55}
  return
 }
 const hp=hold.m.position,mp=mate.m.position
 chase(hold,x,z,dt,8.6)
 bp.set(hp.x,hp.y+1.35,hp.z)
 const dh=hypot(hp.x-x,hp.z-z),dm=hypot(mp.x-x,mp.z-z)
 const onBag=posts.some(([X,Z])=>hypot(x-X,z-Z)<=bag()+.15)
 if(baseNo>a.to){a.to=baseNo;a.stage='field';a.clock=0;return}
 if(hypot(x-posts[1][0],z-posts[1][1])<=bag()&&y<.28){
  calls.push(names[a.to-1]+' 귀루 세이프!')
  a.start=bp.clone();a.duration=max(.2,hypot(hp.x-bases[a.to][0],hp.z-bases[a.to][1])/32)
  a.stage='throw';a.clock=0;a.rx=undefined
  return
 }
 if(!onBag&&y<.28&&dh<1.15){retire('런다운 · 태그 아웃!');return}
 if(dm<7.5&&dh>2.6){
  a.start=bp.clone();a.airT=a.air=max(.2,hypot(hp.x-mp.x,hp.z-mp.z)/30)
 }
}
function resolveDefense(){
 const a=playAI
 if(!a||room||a.stage!=='cover')return
 if(baseNo>a.to){
  tagStart=null
  if(baseNo<4){a.to=baseNo;a.stage='field';a.clock=0}
  return
 }
 const [X,Z]=bases[a.to]
 const distance=hypot(x-X,z-Z)
 if(!drill&&a.to>0&&baseNo===a.to){
  const [PX,PZ]=bases[a.to-1],back=hypot(x-PX,z-PZ)
  const toward=a.rx===undefined?0:((x-a.rx)*(PX-x)+(z-a.rz)*(PZ-z))/max(.1,back)
  a.rx=x;a.rz=z
  // Only a runner between the two bags can be run down; one who overran the previous base (as at first base) just walks back.
  const sx=X-PX,sz=Z-PZ,along=((x-PX)*sx+(z-PZ)*sz)/(sx*sx+sz*sz)
  if(back>bag()+.4&&distance>1.8&&along>.08&&toward>.012&&y<.28){
   a.stage='rundown';a.clock=0;a.air=0;a.mate=defense[a.to];a.mpost=1
   a.posts=[bases[a.to],bases[a.to-1]]
   return
  }
 }
 if(a.to>0&&distance<4.5&&!tagStart)tagStart=[x,z]
 if(tagStart&&tagDeviation(tagStart,[X,Z],x,z)>=.9144){retire('쓰리피트 · 주로 이탈 아웃!');return}
 const hp=a.holder.m.position
 if(a.to===0||distance<1.45&&hypot(hp.x-X,hp.z-Z)<3)retire(names[a.to]+' 아웃!')
}

let baseIdle=0,homerLap=false
let baseNo=0,autoRun=false,runMode=false,calls=[],safeTime=0
let beacon=mesh(new T.RingGeometry(.81,.9,32),new T.MeshBasicMaterial({color:0xffd13e,side:T.DoubleSide}),0,.12,0)
beacon.rotation.x=-PI/2;beacon.visible=false
// Runner practice uses the same diamond, ball and fielders as solo batting.
let drill=null
const hitter=player.clone()
hitter.children[11].material=sign('AI',wine,'white',96,96)
hitter.position.set(-.86,0,51.22);hitter.visible=false;scene.add(hitter)
const wood=bat.clone()
hitter.add(wood);wood.position.set(.28,1.08,-.24)
function runnerMenu(){
 popup('주루 연습','<p>투수가 다리를 들면 도루하세요. 기다리면 AI 타자가 치고, 타구를 보고 진루할 수 있어요.</p><p class="note">Q 리드 · R 도루 / 진루 · E 귀루 · C 슬라이딩<br>일찍 뛰거나 리드가 길면 견제가 들어와요. 뜬공을 잡으면 귀루한 뒤 R로 태그업하세요.</p>')
 for(let i=1;i<=3;i++)button(article,names[i-1]+' 주자로 시작',()=>beginRunner(i),i===1)
 button(article,'돌아가기',close)
}
function beginRunner(i){
 clearSports();prepareDefense();tour=-1;sit=false;third=false
 baseNo=i;runMode=true;y=v=0;[x,z]=bases[i-1]
 yaw=atan2(x,z-39);pitch=-.11
 let [X,Z]=bases[i],length=hypot(X-x,Z-z)
 drill={i,t:0,set:2.65+Math.random()*.95,p:0,goal:0,ux:(X-x)/length,uz:(Z-z)/length,length,
  state:'ready',dash:0,retreat:false,steal:false,wind:i===3?1.62:1.12}
 $('#actions').style.display='none';$('#pad').style.display='none'
 hitter.rotation.set(0,0,0);wood.rotation.set(.86,-1.3,0,'YXZ')
 hitter.visible=true;hitter.position.set(-.86,0,51.22);wood.visible=true
 flight='defense';bp.set(0,1.64,32.6);vel.set(0,0,0)
 $('#callout').hidden=true;mode('play')
}
function stopRunner(){
 drill=null;hitter.visible=false
 for(let id of ['lead','backBase','retryRun','exitRun'])$('#'+id).hidden=true
}
function runnerResult(msg,success=false){
 let d=drill
 d.state='done';d.exitIn=3;d.moving=false;d.msg=msg;d.success=success
 if(success)baseNo=d.i+1
 slide=0;autoRun=false;playAI=null;beacon.visible=false
 calls=[msg];safeTime=0
}
function pickoff(d){
 d.state='pick';d.clock=0;d.pickTime=.66+Math.random()*.14
 d.goal=d.length
}
function runnerInput(code){
 let d=drill
 if(!d)return
 if(code==='KeyT'&&d.state==='done'){beginRunner(d.success&&d.i<3?d.i+1:d.i);return}
 if(d.state==='done')return
 if(code==='KeyQ'&&d.state==='ready'){
  d.goal=min(5,d.goal+1.25);d.retreat=false
 }else if(code==='KeyR'&&d.state!=='pick'){
  d.goal=d.length;d.retreat=false
  if(d.state==='ready')pickoff(d)
  else if(d.state==='pitch')d.steal=true
 }else if(code==='KeyE'){
  d.retreat=true;d.goal=0;d.dash=0
 }else if(code==='KeyC'&&d.goal!==d.p&&!d.dash){
  d.dash=.62
 }
}
function caughtFly(f){
 let d=drill
 d.state='tag';d.clock=0;d.tagged=d.p<=bag();d.from=f.m.position.clone()
 d.tagTime=.48+hypot(d.from.x-bases[d.i-1][0],d.from.z-bases[d.i-1][1])/31
 playAI=null;flight='defense';vel.set(0,0,0)
 if(d.tagged){d.p=d.goal=0;d.retreat=false}
}
function tagPlay(d,dt){
 if(!d.tagged&&d.p<=bag()){d.tagged=true;d.p=d.goal=0;d.retreat=false}
 let [X,Z]=bases[d.tagged?d.i:d.i-1]
 if(d.tagged&&!d.sent){
  if(d.goal!==d.length){
   bp.set(d.from.x,1.25,d.from.z)
   if(d.clock>2)runnerResult('타자 아웃 · 베이스 유지')
   return
  }
  d.sent=true;d.clock=0
  d.tagTime=.52+hypot(d.from.x-X,d.from.z-Z)/30
 }
 let t=min(1,max(0,(d.clock-.4)/(d.tagTime-.4)))
 let receiver=defense[d.tagged?d.i+1:d.i]
 chase(receiver,X,Z,dt)
 bp.set(d.from.x+(X-d.from.x)*t,1.3-.4*t+4.905*(d.tagTime-.4)**2*t*(1-t),d.from.z+(Z-d.from.z)*t)
 if(d.tagged&&d.p>=d.length-bag())runnerResult(names[d.i]+' 세이프! 태그업'+(d.i===3?' · 득점!':''),true)
 else if(t>=1)runnerResult(!d.tagged?'귀루 실패 · 더블 아웃':d.p<=bag()?'귀루 세이프!':'태그 아웃!')
}

function runnerMotion(dt){
 let d=drill
 if(d.state==='done')return
 d.t+=dt
 if(d.state==='ready'&&d.p>3.95)pickoff(d)
 if(d.state==='ready'&&d.t>=d.set){d.state='pitch';d.clock=0}
 let direction=Math.sign(d.goal-d.p)
 let speed=d.dash>0?6+9*d.dash:d.goal===d.length?9.65:d.retreat?10:3.5
 d.p+=direction*min(abs(d.goal-d.p),speed*dt)
 d.dash=max(0,d.dash-dt)
 x=bases[d.i-1][0]+d.ux*d.p;z=bases[d.i-1][1]+d.uz*d.p
 let lead=defense[d.i]
 if(d.i===2&&d.state!=='hit')chase(lead,0,12.2,dt)
 if(direction)d.face=atan2(-d.ux*direction,-d.uz*direction)
 d.moving=direction!==0
 if(d.state==='ready')return
 d.clock+=dt
 let pitcher=defense[0].m,catcher=defense[4].m
 if(d.state==='tag'){tagPlay(d,dt);return}
 if(d.state==='pick'){
  let u=min(1,d.clock/d.pickTime)
  let [X,Z]=bases[d.i-1]
  pitcher.rotation.y=atan2(-X,32.6-Z);pitcher.children[9].rotation.x=2.3*u
  bp.set(X*u,1.6-u+.8*u*(1-u),32.6+(Z-32.6)*u)
  if(u===1)runnerResult(d.p<=bag()?'귀루 세이프!':'견제 아웃!')
  return
 }
 if(d.state==='pitch'){
  let t=min(1,d.clock/d.wind)
  pitcher.children[5].rotation.x=-1.3*sin(PI*t)
  pitcher.children[9].rotation.x=t<.5?1.3-4*t:-.7+6*(t-.5)
  let u=max(0,min(1,(d.clock-d.wind)/.87))
  bp.set(0,1.85-.83*u+3.7*u*(1-u),32.6+18.4*u)
  if(d.i===1)chase(defense[2],0,12.2,dt)
  if(!d.steal)wood.rotation.set(.86*(1-u),-1.3+max(0,u-.8)*6,0,'YXZ')
  if(u===1){
   d.clock=0
   if(d.steal){
    d.state='throw';catcher.position.z=51.6
    d.arrival=d.i===3 ? .34:.45+hypot(bases[d.i][0],bases[d.i][1]-51)/31
   }else{
    d.state='hit';flight='hit';age=0;bounced=false;origin.copy(bp)
    let angle=(Math.random()-.5)*1.23
    let fast=Math.random()<.55
    vel.set(26*sin(angle),fast?2.2:14.2,-26*cos(angle))
    readContact();playAI={stage:'chase',clock:0,to:d.i}
   }
  }
 }else if(d.state==='throw'){
  let [X,Z]=bases[d.i],u=d.i===3?min(1,d.clock/d.arrival):max(0,min(1,(d.clock-.45)/(d.arrival-.45)))
  catcher.children[9].rotation.x=min(2.2,5*d.clock)
  bp.set(X*u,1.25-.65*u+3*u*(1-u),51+(Z-51)*u)
  if(d.clock>=d.arrival&&d.p<d.length-bag())runnerResult(d.retreat&&d.p<=bag()?'귀루 세이프!':names[d.i]+' 도루 실패 · 아웃!')
 }else if(d.state==='hit'){
  wood.rotation.y=min(1.4,-.1+d.clock*6)
  let u=min(1,d.clock/3.35)
  hitter.position.set(-.86+20.26*u,0,51.22-19.62*u)
  hitter.rotation.y=-PI/4;wood.visible=d.clock<.24
  hitter.children[5].rotation.x=u===1?0:.55*sin(14*d.clock)
  hitter.children[8].rotation.x=-hitter.children[5].rotation.x
  if(playAI?.stage==='cover'&&d.p<d.length-bag())runnerResult(d.p<=bag()?'잔루 · 베이스 유지':names[d.i]+' 아웃!')
 }
 if(d.p>=d.length-bag()&&d.state!=='done'&&!(d.state==='hit'&&flight==='hit'&&!bounced)){
  runnerResult(names[d.i]+' 세이프!'+(d.steal?' 도루 성공':'')+(d.i===3?' · 득점!':''),true)
 }
}
function runnerHUD(dt){
 if(drill.state==='done'){
  drill.exitIn-=dt
  if(drill.exitIn<=1e-6){exitDrill();return}
 }
 let d=drill,done=d.state==='done'
 for(let id of ['finish','absPitch','returnBox','throwBall','hitBall','catchBall'])$('#'+id).hidden=true
 $('#advance').hidden=$('#slide').hidden=$('#backBase').hidden=done
 $('#exitRun').hidden=false;$('#retryRun').hidden=!done;$('#lead').hidden=d.state!=='ready'
 hudText($('#advance').firstChild,d.state==='tag'?'태그업':d.state==='hit'?'진루':'도루')
 hudText($('#retryRun'),d.success&&d.i<3?'다음 투구':'다시 도전')
 beacon.visible=!done
 let [X,Z]=bases[d.retreat?d.i-1:d.i];beacon.scale.setScalar(bag()/.9);beacon.position.set(X,.12,Z)
 statusLine=done?('T · 계속하기　'+Math.ceil(d.exitIn)+'초 후 연습 종료'):d.state==='tag'?(!d.tagged?'뜬공 포구! 귀루하세요':d.sent?'태그업 송구!':'타자 아웃 · 태그업 가능'):d.state==='ready'?'세트 · 리드 '+d.p.toFixed(1)+' m':d.state==='pick'?'견제! 지금 귀루':d.state==='pitch'?(d.steal?'도루 중':'다리 들기 · 도루 기회'):d.state==='throw'?'포수 송구!':'AI 타격 · '+names[d.i]+'까지 '+Math.ceil(d.length-d.p)+' m'
 $('#status').className=['pick','pitch','hit','tag'].includes(d.state)?'go':''
 $('#safe').hidden=!done
 if(done)hudText($('#safe'),d.msg)
}

function resetRun(){
 baseIdle=0;homerLap=false
 baseNo=safeTime=0;runMode=autoRun=beacon.visible=false;calls=[];$('#safe').hidden=true
}
// Baserunning race: the players bat in turn, each keeps one runner on base, and the first runner home wins.
const PLAYS=['아웃','안타','홈런','삼진','볼넷','인정 2루타','데드볼']
const spot4=n=>n===4?'홈인':n?names[n-1]:'주자 없음'
function duelTag(r){return r.players.slice(0,2).map((p,i)=>p.nickname+' '+spot4(r.duel.at[i])).join(' · ')}
// Hit by a pitch: the call, and the batter flinching.
let flinch=0
function plunked(r){
 judge('데드볼!')
 if(r.batter)flinch=.45
 else if(rivals[1].visible)rivals[1].userData.flinch=.45
}
function flinchStep(dt){
 if(flinch>0){flinch=max(0,flinch-dt)}
 const m=rivals[1],left=m.userData.flinch||0
 if(left>0){m.userData.flinch=max(0,left-dt);m.rotation.z=.35*sin(PI*(1-m.userData.flinch/.45))}
}
function duelResult(d){
 const [kind,from,to]=d.event,gain=['','안타','2루타','3루타','홈런'][to-from]
 const who=d.players[1]?.nickname||'타자',play=kind===1?(to===4?'주루':gain):PLAYS[kind]
 return who+' '+play+'  ·  '+(to===4?'홈인!':from===to?(from?'주자 '+spot4(from)+' 그대로':'진루 없음'):(from?spot4(from)+' → ':'')+spot4(to)+(from?'':' 진루'))
}
function raceResult(d){
 const win=d.event[3],name=i=>d.players[i]?.nickname||'상대'
 let text=duelResult(d)
 if(win===0||win===1)text+='  ·  '+name(win)+' 승리!'
 else if(win===2)text+='  ·  둘 다 홈인! 3루에서 연장'
 else if(win===3)text+='  ·  '+name(0)+' 마지막 타석'
 return text
}
// ---- Leading off, pickoffs and steals ----
const holdPhase=r=>!!r?.duel&&['ready','miss','foul'].includes(r.phase)&&[1,2].includes(r.duel.at[1])&&!r.duel.steal
const leadNow=r=>{
 const l=r.duel.lead
 return max(0,min(LEAD_MAX,l.m+(l.dir>0?1.4:-5.5)*(performance.now()-r.duelAt)/1000))
}
function holdAct(){
 const r=room
 if(!holdPhase(r))return
 if(r.batter){send('lead');return}
 if(!r.pitcher||r.duel.pick)return
 if(hypot(x,z-32.6)>.95)return tell('마운드 위에서 견제하세요')
 if(r.duel.picks<1)return tell('이번 타석 견제를 다 썼어요')
 if(beatStart!==null)close()
 send('pick')
}
function holdText(r){
 const m=leadNow(r)
 return r.duel.pick?'견제!':m<.1?names[r.duel.at[1]-1]+' 주자 대기':'리드 '+m.toFixed(1)+' m'+(m>=STEAL_LEAD?' · 투구하면 도루':'')
}
function holdHUD(){
 const r=room,on=holdPhase(r)&&(r.batter||r.pitcher)
 $('#hold').hidden=!on
 if(on)hudText($('#hold').firstChild,r.batter?(r.duel.lead.dir>0?'귀루':'리드'):'견제 '+r.duel.picks)
 const info=$('#holdInfo')
 if(info)hudText(info,on?holdText(r):'')
}
// Pushed with every state: start the pickoff throw and announce what became of the runner.
function holdSync(r,d){
 r.duelAt=performance.now()-min(175,(r.rtt||0)/2)
 const p=d.duel?.pick,n=d.duel?.note
 if(p&&!r.picking){
  r.picking=true
  r.tossAt={bag:p.bag,x:0,z:32.6,ms:p.ms,hold:.35,age:p.age/1000}
  collect();flight='defense'
  tell(r.batter?'견제! E로 귀루':names[p.bag]+' 견제!',1)
 }else if(!p&&r.picking){r.picking=false;r.tossAt=null;if(flight==='defense')collect()}
 if(n&&n.id!==r.noteId){
  const first=r.noteId===undefined
  r.noteId=n.id
  if(!first)judge({pickout:'견제 아웃!',pickoff:'귀루 세이프!',steal:names[n.to-1]+' 도루 성공!',caught:'도루 실패 · 아웃!'}[n.kind])
 }
 if(!d.duel)r.noteId=undefined
 else if(!n)r.noteId=0
}
// ---- The computer's eight fielders. Both screens and the server work out the same play from the hit. ----
function roomFielders(dt){
 const r=room,play=r.phase==='hit'?r.play:null,t=play?(performance.now()-r.playAt)/1000:0
 for(let k=1;k<defense.length;k++){
  const f=defense[k],p=f.m.position
  if(!f.m.visible){f.m.visible=true;p.set(f.X,0,f.Z)}
  if(play&&play.k===k){
   const late=max(0,t-fieldReact(k)),reach=hypot(play.x-f.X,play.z-f.Z),go=min(1,late*FIELD_PACE/max(.1,reach-.8))
   const near=max(0,1-.8/max(.8,reach))*go
   chase(f,f.X+(play.x-f.X)*near,f.Z+(play.z-f.Z)*near,dt,30)
   if(go<1||!near)f.m.rotation.y=atan2(p.x-play.x,p.z-play.z)
   continue
  }
  // Everyone else covers the bags while the ball is in play.
  const bag=play?{1:0,2:play.k===1?0:1,3:2,4:3,5:play.k===3?2:play.k===2?1:-1}[k]??-1:-1
  const [X,Z]=bag>=0?bases[bag]:[f.X,f.Z]
  chase(f,X,Z,dt,6.5)
  if(hypot(p.x-X,p.z-Z)<.1)f.m.rotation.y=k===4?0:atan2(p.x,p.z-51)
 }
}

// The runners left on base. During a hit the batter's runner moves up with every base the batter touches.
function raceRunners(d,dt){
 const now=performance.now(),st=d?.duel?.steal,since=d?.duel?(now-(d.duelAt||now))/1000:0
 const holding=!d?.duel?.lead||d.phase==='hit'?0:st?st.m+STEAL_PACE*max(0,since-st.wait/1000):d.duelAt?leadNow(d):0
 for(const i of [0,1]){
  const m=rivals[i+2],pl=d?.players?.[i],at=d?.duel?.at?.[i]||0
  const goal=min(4,at+(i===1&&d?.phase==='hit'?pl?.b||0:0)),over=['duelEnd','duelDone'].includes(d?.phase)
  // A batter who has just reached base stands there in person until the next at-bat.
  if(!pl||!at||at===4||over&&i===1&&!d.event[1]){m.visible=false;m.userData.leg=null;continue}
  // Slots swap every at-bat, so a model that now stands for the other player starts over at that runner's base.
  const who=pl.number+'|'+pl.nickname
  if(m.userData.who!==who){m.userData.who=who;m.userData.leg=null;m.visible=false}
  const leg=m.userData.leg||=at
  const side=i?.75:-.75,out=n=>n===4?[side,51]:[bases[n-1][0]+Math.sign(bases[n-1][0])*.5+(n===2?side:0),bases[n-1][1]+(n===2?-.6:side)]
  if(!m.visible){[m.position.x,m.position.z]=out(leg);m.position.y=0;dress(m,pl)}
  m.visible=true;m.rotation.x=0
  const [X,Z]=out(leg),ex=X-m.position.x,ez=Z-m.position.z,far=hypot(ex,ez),step=min(far,8.6*dt)
  if(i===1&&leg===goal&&leg<3&&far<8&&holding){
   // Off the bag: the lead, then the dash for the next base.
   const [NX,NZ]=out(leg+1),u=min(1,holding/27.4)
   m.position.x=X+(NX-X)*u;m.position.z=Z+(NZ-Z)*u;m.rotation.y=atan2(-(NX-X),-(NZ-Z))
   continue
  }
  if(far>.05){m.position.x+=ex/far*step;m.position.z+=ez/far*step;m.rotation.y=atan2(-ex,-ez)}
  else if(leg!==goal)m.userData.leg+=Math.sign(goal-leg)
  else m.rotation.y=atan2(m.position.x,m.position.z-51)
 }
}
function canRun(){return !solo&&!retired&&baseNo<4&&(room?room.phase==='hit'&&room.batter:fieldOK()&&!['pitch','fly'].includes(flight))}
function advance(){
 if(drill)return runnerInput("KeyR")
 if(!canRun())return
 autoRun=!autoRun;third=false;runMode=true
 if(autoRun){baseIdle=0;let [X,Z]=bases[baseNo];turn=[atan2(x-X,z-Z),-.23]}
}
$('#lead').onclick=()=>runnerInput('KeyQ')
$('#backBase').onclick=()=>runnerInput('KeyE')
$('#retryRun').onclick=()=>runnerInput('KeyT')
function exitDrill(){
 const scored=drill?.success&&drill.i===3
 clearSports();ignoreBag=true
 if(scored)baseNo=4
 tell('주루 연습 종료',1.6)
 mode('play')
}
$('#exitRun').onclick=exitDrill
$('#advance').onclick=()=>challenge?.runner?trainingKey('KeyR'):advance
$('#finish').onclick=()=>{if(room)send('stop');else finishRun()}
function verdict(i,b){
 calls.push((i?'P'+i+' · ':'')+names[b-1]+' 세이프!'+(b===4?' 득점!':''))
}
let statusLine=''
function hudText(node,value){if(node.textContent!==value)node.textContent=value}
function checkBaseIdle(dt){
 const live=room?room.phase==='hit'&&room.batter&&!room.hr&&!room.longFly:runMode&&!homerLap
 if(!live||baseNo<1||baseNo>=4||autoRun||slide||y>.28||keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||hypot(dx,dz)>.05){
  baseIdle=0;return
 }
 const [X,Z]=bases[baseNo-1]
 if(hypot(x-X,z-Z)>1.25){baseIdle=0;return}
 baseIdle+=dt
 if(baseIdle+1e-6<3){
  statusLine=names[baseNo-1]+' 안착 · '+Math.ceil(3-baseIdle)+'초 후 종료 · '+(mobile?'진루 버튼':'R 진루')
  return
 }
 if(room){
  if(!room.pending)send('stop')
  statusLine='주루 종료 중'
 }else{
  finishRun();tell('주루 종료',1.6);statusLine=notice
 }
}
function running(dt){
 if(drill)return runnerHUD(dt)
 let enabled=canRun()
 $('#advance').hidden=!enabled
 $('#finish').hidden=room?!!room.hr||!!room.longFly||!(room.batter&&room.phase==='hit'&&baseNo>0):!runMode
 hudText($('#finish'),'주루 종료')
 beacon.visible=enabled&&(runMode||!!room)
 if(enabled){
  let [X,Z]=bases[baseNo],d=hypot(X-x,Z-z)
  beacon.scale.setScalar(bag()/.9);beacon.position.set(X,.12,Z)
  hudText($('#advance').firstChild,autoRun?'정지':names[baseNo]+' 진루')
  if(runMode||room)statusLine=names[baseNo]+'까지 '+Math.ceil(d)+' m  ·  '+(mobile?'진루 버튼':'R 진루')+' / 슬라이딩'+(room?.duel?.at[1]?'  ·  내 주자 '+spot4(min(4,room.duel.at[1]+baseNo+(room.duel.steal&&baseNo?1:0))):'')
  if(d>1||autoRun)ignoreBag=false
  if(!ignoreBag&&d<=bag()&&y<.28){
   // The advance button brakes on the bag by itself.
   if(autoRun)skate=null
   autoRun=false
   if(room)send('base',[baseNo+1])
   else{runMode=true;verdict(0,++baseNo);if(baseNo===4)finishRun(true)}
  }
 }
 checkBaseIdle(dt)
 if(!room){
  resolveDefense()
  if(baseNo===4){
   if(safeTime>0||calls.length)statusLine='홈 도착 · 득점!'
   else if(hypot(x,z-51)>4)baseNo=0
  }
  if(retired)statusLine=ttl>0?notice:'아웃 · 타석에서 다음 공을 준비하세요'
 }
 safeTime-=dt
 if(safeTime<=0&&calls.length){$('#safe').textContent=calls.shift();safeTime=1.45}
 if(calls.length>0&&safeTime>.65)safeTime=.65
 $('#safe').hidden=safeTime<=0
}
const rivals=['#11acaf','#cb2348','#3567ee','#eb8322','#8052c9','#6caa2a'].map((c,i)=>{
 let m=player.clone()
 m.children[0].material=m.children[4].material=mat(c)
 m.children[11].material=sign('P'+(i+1),c,'white',128,128)
 m.visible=false;scene.add(m);return m
})
// Keep local controls immediate. Only remote avatars follow network samples.
// Advance a short playback buffer on the remote clock, independent of input and physics.
function samplePeer(m,pl,reset){
 const [X,Y,Z,A,L,S,G]=pl.p,t=pl.t
 let q=m.userData.motion
 if(!reset&&q&&t<=q.t)return
 const point={x:X,y:Y,z:Z,a:A,lean:L?1.24:0,t}
 const gap=q?t-q.t:0
 if(reset||!q||gap>1200||hypot(X-q.x,Z-q.z)>9){
  q=m.userData.motion={...point,frames:[point],cursor:t-85,age:0,vx:0,vz:0,period:105}
  m.position.set(X,Y,Z);m.rotation.set(point.lean,A,0,'YXZ')
 }else{
  if(gap>=24&&gap<650){
   const weight=gap>320?.12:.32
   q.period+=(min(gap,260)-q.period)*weight
   let vx=(X-q.x)*1000/gap,vz=(Z-q.z)*1000/gap
   const cap=min(1,13/max(.01,hypot(vx,vz)))
   q.vx=vx*cap;q.vz=vz*cap
  }else if(gap>=650){q.vx=q.vz=0}
  q.frames.push(point)
  if(q.frames.length>8)q.frames.shift()
  Object.assign(q,point)
  q.age=0
 }
 m.children[6].rotation.x=G?1.7:0;m.children[9].rotation.x=S?1.5:0
}
function smoothPeers(dt){
 const f=1-Math.exp(-dt*24)
 for(const m of rivals){
  const q=m.userData.motion
  if(!m.visible||!q)continue
  q.age+=dt*1000
  const buffer=min(205,max(58,q.period*.7+(room?.jitter||0)*.55))
  const error=q.t+q.age-buffer-q.cursor
  q.cursor=max(q.t-340,q.cursor+dt*1000*max(.7,min(1.45,1+error*.0025)))
  const samples=q.frames
  while(samples.length>1&&samples[1].t<=q.cursor)samples.shift()
  const a=samples[0],b=samples[1]||a
  const u=min(1,max(0,(q.cursor-a.t)/max(1,b.t-a.t)))
  // Slow down during a missing packet without pulling a running player backwards.
  const extra=max(0,q.cursor-q.t),limit=min(210,q.period*1.35)
  const lead=limit*(1-Math.exp(-extra/limit))*.001
  const p=m.position
  p.x+=(a.x+(b.x-a.x)*u+q.vx*lead-p.x)*f
  p.y+=(a.y+(b.y-a.y)*u-p.y)*f
  p.z+=(a.z+(b.z-a.z)*u+q.vz*lead-p.z)*f
  const turn=b.a-a.a,diff=a.a+atan2(sin(turn),cos(turn))*u-m.rotation.y
  m.rotation.y+=atan2(sin(diff),cos(diff))*f
  m.rotation.x+=(a.lean+(b.lean-a.lean)*u-m.rotation.x)*f
 }
}
function poseNow(){return [x,y,z,yaw%tau,+!!slide,+!!swing,+!!reach,+!!flip]}
// Gameplay events go straight down the open socket. `pending` holds the id until the server acknowledges.
function send(op,event=[]){
 const r=room
 if(!r||r.pending||r.sock?.readyState!==1)return
 const id=r.pending=(r.actionId=(r.actionId||0)+1)
 r.sock.send(JSON.stringify({t:'a',id,op,event,rev:r.rev,pose:poseNow()}))
 clearTimeout(r.ackTimer)
 r.ackTimer=setTimeout(()=>{if(r.pending===id)r.pending=0},2500)
}
// A fielded grounder is thrown to the next bag. The runner keeps going until the ball arrives.
function tossStart(r,t){
 r.tossAt={...t,age:min(.3,(r.rtt||0)/2000)}
 collect();flight='defense'
 tell(names[t.bag]+' 송구!'+(r.batter?'  달려요!':''),t.ms/1000)
}
function tossStep(dt){
 const t=room.tossAt
 if(!t||flight!=='defense')return
 t.age+=dt
 // The first part of the wait is picking the ball up.
 const [X,Z]=bases[t.bag],air=t.ms/1000-t.hold,u=min(1,max(0,(t.age-t.hold)/air))
 bp.set(t.x+(X-t.x)*u,1.3+4.9*air*air*u*(1-u),t.z+(Z-t.z)*u)
}
function applyRoom(r,d){
 let initial=r.rev<0,changed=r.rev!==d.rev,swap=r.slot!==d.slot
 Object.assign(r,d,{longFly:changed?d.phase==='hit'&&!!clearance(d.event):r.longFly,pitcher:d.slot===0,batter:d.slot===1})
 if(initial||changed&&['ready','pitch'].includes(d.phase))resetRun()
 if(changed||baseNo!==d.players[d.slot].b)baseIdle=0
 baseNo=d.players[d.slot].b
 for(let [seq,i,b] of d.calls){
  if(seq>(r.last||0)&&!initial)verdict(i,b)
  r.last=max(r.last||0,seq)
 }
 rivals.forEach((m,i)=>{
  let pl=d.players[i]
  let visible=!!(i!==d.slot&&pl?.active&&pl.p.length>=4)
  if(visible)samplePeer(m,pl,!m.visible||swap||changed&&d.phase==='ready')
  if(pl)dress(m,pl)
  if(i<2||pl)m.visible=visible
 })
 if(initial||swap||changed&&d.phase==='ready'){
  if(r.pitcher)onRubber()
  else if(r.batter)takeBox()
  else{onRubber();[x,z]=[[14,28],[-14,28],[11,5],[-11,5]][d.slot-2];y=0;yaw=atan2(x,z-51)}
 }
 if(initial)dressLocal(glUser?.profile)
 if(d.toss&&!r.tossAt)tossStart(r,d.toss)
 else if(!d.toss&&!r.picking)r.tossAt=null
 if(d.hr&&!r.hrShown){r.hrShown=true;homeRun()}
 holdSync(r,d)
 if(!changed)return
 if(beatStart!==null)close()
 let lag=max(0,((d.serverTime-d.changed||0)+min(350,(r.rtt||0)/2))/1000)
 r.play=d.phase==='hit'?fieldPlan(d.event):null;r.playAt=performance.now()-lag*1000
 if(d.phase==='pitch'){
  r.hrShown=false
  if(r.batter&&!inBox())takeBox()
  feed('pitch',d.event,d.event[5]);wait=max(.12,windup-lag)
 }else if(d.phase==='hit'&&!r.batter){
  collect();flight='hit';bounced=false;bp.fromArray(d.event);vel.fromArray(d.event,3);origin.copy(bp);readContact()
  age=min(.5,lag)
  bp.addScaledVector(vel,age);bp.y-=4.905*age*age;vel.y-=9.81*age
  tell('타구!  ·  G 캐치')
 }else if(['double','foul'].includes(d.phase)){deadBall(d.phase)
 }else if(['duelEnd','duelDone'].includes(d.phase)){
  runMode=false;slide=0;beacon.visible=false;autoRun=false;collect()
  if(d.event[0]===6)plunked(r)
  tell(raceResult(d),d.phase==='duelDone'?6:3.8)
  if(r.local&&d.phase==='duelDone')setTimeout(()=>singleResult(r),2800)
 }else if(['end','miss','out'].includes(d.phase)){
  runMode=false;slide=0;beacon.visible=false
  autoRun=false;collect();if(d.phase==='miss'){delivery=d.event;if(d.res==='HBP')plunked(r);else pitchResult(d.event[6])}tell({end:baseNo===4?'득점!':'주루 종료',miss:d.res==='K'?'삼진!':d.res==='BB'?'볼넷!':d.res==='HBP'?'데드볼! 1루 진루':d.res==='lean'?'몸을 들이대서 볼  '+d.count.join(' - '):(inside(delivery)||d.event[6]?'스트라이크!':'볼!')+(['HBP','lean'].includes(d.res)?'':'  '+(d.count?d.count[0]+' - '+d.count[1]:'')),out:'아웃!'}[d.phase],2)
 }
}
// ---- WebSocket transport: one socket per room, server pushes state and positions ----
const wsURL=q=>(location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/ws?'+new URLSearchParams(q)
function connect(r){
 if(room!==r)return
 clearTimeout(r.timer)
 const op=r.rev<0?r.op:'join'
 const query={code:r.code,k:r.key,op}
 if(op==='create'){query.title=r.title||'';query.listed=r.listed?'1':'0'}
 const ws=r.sock=r.local?localSocket(r.local,r.me,r.them,()=>!modal.hidden||document.hidden):new WebSocket(wsURL(query),['gl-v1'])
 let opened=false
 ws.onopen=()=>{
  if(room!==r||r.sock!==ws)return ws.close()
  opened=true;r.failures=0;r.pending=0;r.lastPose=0;r.signature=null
  pingRoom(r);streamPose(r)
 }
 ws.onmessage=e=>{if(room===r&&r.sock===ws)onNet(r,JSON.parse(e.data))}
 ws.onclose=e=>{if(room===r&&r.sock===ws)netClosed(r,e,opened)}
}
function pingRoom(r){
 clearInterval(r.pinger)
 const ping=()=>{if(r.sock?.readyState===1)r.sock.send(JSON.stringify({t:'k',c:performance.now()}))}
 ping();r.pinger=setInterval(ping,2000)
}
// Positions: 20 Hz while anything changes, a one-second heartbeat while standing still.
function streamPose(r){
 clearInterval(r.streamer)
 r.streamer=setInterval(()=>{
  const ws=r.sock
  if(room!==r||ws?.readyState!==1||ws.bufferedAmount>8192)return
  const now=performance.now(),pose=[x,y,z,yaw%tau,+!!slide,+!!(swing||arm),+!!reach,+!!flip].map(n=>+n.toFixed(3))
  const signature=pose.map((v,i)=>round(v*(i===3?40:100))).join(',')
  if(signature===r.signature&&now-r.lastPose<1000)return
  r.signature=signature;r.lastPose=now
  ws.send(JSON.stringify({t:'p',p:pose}))
 },50)
}
function onNet(r,m){
 if(m.t==='s'){
  r.error=false
  applyRoom(r,m)
 }else if(m.t==='p'){
  const pl=r.players?.[m.i]
  if(!pl)return
  pl.p=m.p;pl.t=m.s
  const transit=performance.now()-m.s
  if(r.transit!=null)r.jitter=(r.jitter||0)*.9+abs(transit-r.transit)*.1
  r.transit=transit
  const model=rivals[m.i]
  if(m.i!==r.slot&&pl.active&&m.p.length>=4){samplePeer(model,pl,!model.visible);model.visible=true}
 }else if(m.t==='ack'){
  if(m.id===r.pending){r.pending=0;clearTimeout(r.ackTimer)}
 }else if(m.t==='k'){
  const elapsed=performance.now()-m.c
  r.rtt=r.rtt?r.rtt*.7+elapsed*.3:elapsed
 }
}
function netClosed(r,e,opened){
 clearInterval(r.pinger);clearInterval(r.streamer)
 if(e.code===4401){leave(false);return expireLogin()}
 if(e.code===4409){leave(false);popup('이미 참가한 방','같은 계정으로 이 방에 접속 중이에요.');button(article,'로비로',showRooms);return}
 if(e.code===4404||e.code===4410||e.code===4400){leave(false);popup('방에 연결할 수 없어요','<p>방 번호를 확인해 주세요. 투수와 타자 두 자리만 들어갈 수 있고, 그 외에는 방 목록에서 관전으로 입장해요.</p>');button(article,'돌아가기',lobby);return}
 r.error=true;r.failures=(r.failures||0)+1
 if(!opened){
  // Browsers hide the HTTP status of a failed upgrade, so ask the lobby API whether the login is still valid.
  fetch('/api/rooms',{cache:'no-store'}).then(res=>{if(res.status===401&&room===r){leave(false);expireLogin()}}).catch(()=>{})
  if(r.rev<0&&r.failures>=3){leave(false);popup('접속 실패','<p>잠시 후 다시 시도해 주세요.</p>');button(article,'돌아가기',lobby);return}
 }
 r.timer=setTimeout(()=>connect(r),min(1500,100*2**min(4,r.failures-1)))
}
function enterRoom(code,op,options={}){
 if(!/^[A-Z0-9]{8}$/.test(code)){$('#roomError').textContent='8자리 코드를 확인해 주세요.';return}
 room={code,op,key:crypto.randomUUID().replaceAll('-',''),rev:-1,players:[],...options}
 popup('방 연결 중…');button(article,'취소',()=>{leave();showRooms()});connect(room)
}
// ---- Single player: the multiplayer rules against a computer opponent, all inside the browser ----
function singleMenu(){
 popup('싱글 모드','<b class="gold">AI와 1:1 주루 레이스</b><p>번갈아 타석에 서고, 진루한 주자는 다음 내 타석까지 루에 남아요. 먼저 홈에 들어오면 이겨요. 로그인 없이 할 수 있어요.</p><p class="note">내가 먼저 쳐요. 투구, 견제, 도루, 번트, 데드볼까지 멀티플레이와 규칙이 같아요.</p>')
 for(const id of ['easy','normal','hard'])button(article,LEVELS[id].name,()=>startSingle(id),id===(cfg.ai||'normal'))
 button(article,'뒤로',close)
}
function startSingle(level){
 cfg.ai=level;try{localStorage.dome=JSON.stringify(cfg)}catch{}
 if(room)leave(false)
 const p=glUser?.profile,team=p?.team||'red'
 room={code:'AI',local:level,op:'create',key:'me',rev:-1,players:[],
  me:{nick:p?.nickname||cfg.name||'플레이어',number:p?.number??(+cfg.num||0),team},them:{nick:'AI',number:27,team:team==='blue'?'orange':'blue'}}
 connect(room)
}
function singleExit(){leave(false);mode('menu')}
function singlePause(){
 popup('싱글 모드 · '+LEVELS[room.local].name,'<p>'+(room.duel?duelTag(room):'')+'</p><p class="note">타자  좌클릭 스윙 · H 타구 변경(번트) · E 리드와 귀루<br>투수  좌클릭 투구 · 우클릭 캐치 · E 견제(타석당 2번)<br>타격한 뒤 좌클릭이나 R로 출발하고, 달리는 중에는 좌클릭으로 정지, 우클릭으로 슬라이딩해요.<br>이 창이 열려 있으면 AI가 공을 던지지 않아요.</p>')
 button(article,'계속하기',close,true)
 button(article,'처음부터 다시',()=>startSingle(room.local))
 button(article,'난이도 바꾸기',singleMenu)
 button(article,'메인 화면',singleExit)
}
function singleResult(r){
 if(room!==r||r.phase!=='duelDone'||state!=='play'||!modal.hidden)return
 const won=r.event[3]===r.slot
 popup(won?'승리!':'패배','<div class="record"><small>싱글 모드 · '+LEVELS[r.local].name+'</small><h3>'+(won?'먼저 홈에 들어왔어요':'AI가 먼저 홈에 들어왔어요')+'</h3>'+r.duel.n+'타석 만에 끝났어요</div>')
 button(article,'한 판 더',()=>{send('duel');close()},true)
 button(article,'난이도 바꾸기',singleMenu)
 button(article,'메인 화면',singleExit)
}
function leave(notify=true){
 let r=room;room=null;rivals.forEach(m=>m.visible=false);clearDefense();dressLocal(null)
 for(const id of ['slide','hitBall','catchBall','throwBall'])$('#'+id).hidden=false
 if(r){
  clearTimeout(r.timer);clearTimeout(r.ackTimer);clearInterval(r.pinger);clearInterval(r.streamer)
  const ws=r.sock
  if(ws){
   if(notify&&ws.readyState===1)ws.send(JSON.stringify({t:'a',id:0,op:'leave',event:[],rev:r.rev,pose:[]}))
   ws.close(1000)
  }
 }
 start()
}
function lobby(){
 if(room?.local)return singlePause()
 if(room){
  popup('멀티플레이 · '+room.code,'<p class="note">왕복 '+round(room.rtt||0)+' ms · 실시간 연결</p><p>내 번호 P'+(room.slot+1)+' · '+room.players.length+'/2명<br>투수  좌클릭 투구 · 우클릭 캐치 · E 견제(타석당 2번)<br>타자  좌클릭 스윙 · H 타구 변경(번트) · E 리드와 귀루<br>타격한 뒤 좌클릭이나 R로 출발해요. 달리는 중에는 좌클릭으로 정지, 우클릭으로 슬라이딩해요. 투수를 뺀 여덟 자리는 AI 야수가 맡고, 송구보다 먼저 베이스를 밟으면 살아요.</p><p>주루 레이스는 번갈아 치고, 주자는 다음 내 타석까지 루에 남아요. 먼저 홈에 들어오면 이기는데, 먼저 친 쪽이 들어오면 상대에게 마지막 타석이 한 번 있어요. 둘 다 들어오면 3루에서 연장이에요.</p><p>투구에 맞으면 데드볼로 1루에 가요. 투수는 조준 창의 데드볼(D)로 일부러 맞힐 수 있고, 타자는 옆으로 피할 수 있어요. 몸을 들이대면 볼이에요.</p><p>3 m 이상 리드한 채 투구가 나오면 도루해요. 멀리 나갈수록 성공하기 쉽지만 견제에 걸릴 수 있어요.</p>')
  const roster=document.createElement('div')
  roster.className='roster'
  room.players.forEach((pl,i)=>{
   const line=document.createElement('div')
   line.textContent='P'+(i+1)+' · '+(pl.nickname||'선수')+(room.slot===i?' (나)':'')+'　'+(!pl.active?'연결 대기':i===0?'투수':i===1?'타자':'수비')
   if(room.slot===i)line.className='gold'
   roster.append(line)
  })
  article.append(roster)
  button(article,'계속하기',close,true)
  if(room.online&&room.slot<2&&!room.duel&&!['hit','pitch'].includes(room.phase))button(article,'포지션 순환',()=>{send('swap');close()})
  if(room.host&&room.online&&(room.duel||!['hit','pitch'].includes(room.phase)))button(article,room.phase==='duelDone'?'주루 레이스 다시 하기':room.duel?'주루 레이스 중단':'주루 레이스 시작',()=>{send('duel');close()},true)
  if(room.host)button(article,'위치와 공 초기화',()=>{send('reset');close()})
  article.querySelector('p').prepend(document.createTextNode((room.listed?'공개':'비공개')+' · '+room.title+' '),document.createElement('br'))
  button(article,'방 나가기',()=>{leave();showRooms()});return
 }
 showRooms()
}
let roomTimer,roomFetch
function stopListing(){
 clearTimeout(roomTimer);roomFetch?.abort();roomFetch=null
}
function showRooms(){
 if(!glUser)return checkLogin()
 popup('멀티플레이','<div id="roomsPanel"><div class="accountBar"><strong id="accountName"></strong><span><button id="mpProfile">프로필</button><button id="mpLogout">로그아웃</button></span></div><div class="roomTools"><button class="primary" id="createRoom">＋ 방 만들기</button><button id="privateJoin">코드로 참가</button></div><div class="roomsTitle"><b id="roomCount">공개 방</b><button id="reloadRooms">↻ 새로고침</button></div><div id="roomList" aria-live="polite">방을 찾고 있어요…</div><small id="listState"></small></div>')
 $('#accountName').textContent='#'+glUser.profile.number+' '+glUser.profile.nickname+' 님'
 $('#accountName').style.borderLeft='6px solid '+TEAMS[glUser.profile.team][1];$('#accountName').style.paddingLeft='8px'
 $('#mpProfile').onclick=()=>profileForm(false)
 $('#mpLogout').onclick=logoutMulti
 $('#createRoom').onclick=newRoom
 $('#privateJoin').onclick=codeRoom
 $('#reloadRooms').onclick=listRooms
 button(article,'돌아가기',close)
 listRooms()
}
async function listRooms(){
 const list=$('#roomList')
 if(!list||modal.hidden||room)return
 stopListing()
 const controller=roomFetch=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),6000)
 $('#reloadRooms').disabled=true
 try{
  const res=await fetch('/api/rooms',{cache:'no-store',signal:controller.signal})
  if(res.status===401&&controller===roomFetch)return expireLogin()
  if(res.status===403&&controller===roomFetch){glUser.profile=null;return profileForm(true)}
  if(!res.ok)throw Error()
  let {rooms}=await res.json()
  if(controller!==roomFetch)return
  $('#roomCount').textContent='공개 방  '+rooms.length
  $('#listState').textContent=(crowdText()?crowdText()+' · ':'')+'5초마다 갱신 · 방당 최대 2명'
  let key=JSON.stringify(rooms)
  if(list.dataset.snapshot===key)return
  list.dataset.snapshot=key
  let scroll=list.scrollTop
  list.replaceChildren()
  if(!rooms.length){
   let p=document.createElement('p')
   p.textContent='아직 공개 방이 없어요. 첫 방을 만들어 보세요!'
   list.append(p)
  }
  for(let item of rooms){
   let row=document.createElement('div'),info=document.createElement('div'),name=document.createElement('b'),detail=document.createElement('small'),join=document.createElement('button')
   row.className='roomRow'
   name.textContent=item.title
   detail.textContent=(['duelEnd','duelDone'].includes(item.phase)?'주루 레이스':item.occupants===1?'상대 대기 중':['pitch','hit'].includes(item.phase)?'경기 중':'자유 연습')+'  ·  '+item.occupants+'/2명'
   join.disabled=item.occupants>=2
   join.textContent=join.disabled?'정원 마감':'참가'
   join.setAttribute('aria-label',item.title+' '+join.textContent)
   join.onclick=()=>enterRoom(item.code,'join')
   const watch=document.createElement('button')
   watch.textContent='관전';watch.onclick=()=>watchGame(item.code)
   info.append(name,detail);row.append(info,watch,join);list.append(row)
  }
  list.scrollTop=scroll
 }catch{
  if(controller!==roomFetch)return
  $('#listState').textContent='목록을 불러오지 못했어요. 잠시 후 다시 시도할게요.'
  if(!list.dataset.snapshot)list.textContent=''
 }finally{
  clearTimeout(timeout)
  if(controller===roomFetch){
   $('#reloadRooms').disabled=false
   roomTimer=setTimeout(listRooms,5000)
  }
 }
}
function newRoom(){
 popup('방 만들기','<label for="roomTitle">방 이름</label><input id="roomTitle" placeholder="자동으로 이름 붙이기" maxlength="20" autocomplete="off"><p><label for="visibility">공개 범위</label><select id="visibility"><option value="listed">공개 · 로비에 표시</option><option value="unlisted">비공개 · 코드로만 참가</option></select></p><small class="roomNote">공개 방은 누구나 참가할 수 있어요. 이름에 개인정보를 넣지 마세요.</small>')
 const create=()=>enterRoom(crypto.randomUUID().slice(0,8).toUpperCase(),'create',{title:$('#roomTitle').value.trim(),listed:$('#visibility').value==='listed'})
 button(article,'방 만들기',create,true)
 button(article,'로비로',showRooms)
 $('#roomTitle').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!e.repeat)create()}}
}
function codeRoom(){
 popup('코드로 참가','<input id="code" maxlength="8" placeholder="방 코드 8자리" autocomplete="off" autocapitalize="characters"><small id="roomError" role="alert"></small>')
 const join=()=>enterRoom($('#code').value.trim().toUpperCase(),'join')
 button(article,'방 참가',join,true);button(article,'로비로',showRooms)
 $('#code').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!e.repeat)join()}}
}
$('#duel').onclick=lobby
function roomHUD(){
 $('#photo').hidden=!!room
 let r=room
 hudText($('#duel'),r?.local?'AI · '+LEVELS[r.local].name:r?r.code+' · '+r.players.length+'/2':'멀티플레이')
 $('#returnBox').hidden=baseNo===4&&hypot(x,z-51)<4|| (r?r.slot>1||['hit','pitch','duelEnd','duelDone'].includes(r.phase):(!fieldOK()||inBox()||runMode))
 hudText($('#returnBox'),r?.pitcher?'마운드로':'타석으로')
 $('#absPitch').hidden=hypot(x,z-32.6)<1||!!room||runMode||flight!=='held'||inBox()
 if(!r)$('#throwBall').disabled=practicing
 if(!r){if(practicing)hudText($('#throwBall').firstChild,'투구 중');if(runMode)for(let id of ['#hitBall','#catchBall','#throwBall'])$(id).hidden=true;return}
 let msg=r.error?'재연결 중':!r.online?'방 코드 '+r.code+' · 상대 대기 중':r.phase==='pitch'?(r.pitcher?'투구 중':'타석 안에서 스윙'):r.phase==='hit'?(r.pitcher?'G · 타구 캐치':'수비 결과 대기 중'):r.pitcher?'마운드에서 '+(mobile?'투구 버튼':'좌클릭 투구')+'':'투구 대기 중'
 if(r.slot>1&&r.phase!=='hit')msg='P'+(r.slot+1)+' · 수비 대기 중'
 if(!r.online||r.error||ttl<=0&&(flight!=='pitch'||r.pitcher))statusLine=msg
 if(r.duel&&r.online&&ttl<=0)statusLine=duelTag(r)+(r.phase==='duelDone'?'':'　'+(holdPhase(r)&&leadNow(r)>.1?holdText(r):statusLine))
 // Only the buttons that do something right now.
 const live=r.phase==='hit'
 $('#throwBall').hidden=!r.pitcher||live;$('#hitBall').hidden=!r.batter||live;$('#catchBall').hidden=r.batter||!live
 $('#slide').hidden=!live
 if(r.batter?inBox():r.pitcher&&hypot(x,z-32.6)<.95)$('#returnBox').hidden=true
 $('#throwBall').disabled=!r.online||['pitch','hit'].includes(r.phase);hudText($('#throwBall').firstChild,'ABS 투구');hudText($('#hitBall').firstChild,'스윙')
}
$('#returnBox').onclick=()=>{
 if(room&&['hit','pitch','duelEnd','duelDone'].includes(room.phase)||flight==='pitch')return
 if(room?.pitcher)onRubber();else takeBox()
}

function slideNow(){
 if(drill)return runnerInput("KeyC")
 if(!fieldOK()||slide||y>terrain(x,z,false)+.05)return
 let u=(+!!keys.KeyD-!!keys.KeyA)+dx,w=(+!!keys.KeyW-!!keys.KeyS)-dz
 let a=autoRun&&baseNo<4?atan2(x-bases[baseNo][0],z-bases[baseNo][1]):yaw-(hypot(u,w)>.05?atan2(u,w):0)
 skidX=-sin(a);skidZ=-cos(a);slide=.82
}
let choice=12,beatStart=null,delivery=[0,.905,0,1,1],offered=false,practicing=false
let taps=[],tempo=0,windup=1
const inner=[6,7,8,11,12,13,16,17,18]
function aim(){
 $('#callout').hidden=true
 popup('ABS 투구')
 article.insertAdjacentHTML('beforeend','<div id="aim"><div id="nine"></div><div><b id="course"></b><select id="pitchKind" aria-label="구종"><option>직구</option><option>체인지업</option><option>강속구</option></select><p>같은 박자로 세 번 누르세요.<br>세트 → 다리 들기 → 릴리스</p><div id="pace"></div><button id="release" class="primary"></button><button id="cancelAim">취소</button></div></div>')
 const kind=$('#pitchKind')
 for(let n=0;n<25;n++){
  let b=document.createElement('button'),j=inner.indexOf(n)
  b.textContent=j===-1?'볼':j+1
  b.className=j===-1?'outside':'inside'
  b.setAttribute('aria-label',(floor(n/5)+1)+'행 '+(n%5+1)+'열 '+(j<0?'유인구':'스트라이크 존'))
  b.onclick=()=>selectAim(n);$('#nine').append(b)
 }
 if(room){
  const row=document.createElement('div');row.id='pitchRow';$('#pitchKind').replaceWith(row);row.append(kind)
  button(row,'데드볼'+(mobile?'':'　D'),()=>selectAim(PLUNK));row.lastChild.id='plunk'
 }
 beatStart=performance.now();selectAim(choice===PLUNK?12:choice)
 if(room&&holdPhase(room)){article.insertAdjacentHTML('beforeend','<p class="note" id="holdInfo"></p>');button(article,'견제 · E',holdAct)}
 $('#release').onclick=()=>releasePitch();$('#cancelAim').onclick=close
}
// Not a cell of the grid: throws at the batter on purpose.
const PLUNK=25
function selectAim(n){
 choice=n;taps=[]
 $('#plunk')?.setAttribute('aria-pressed',String(n===PLUNK))
 Array.from($('#nine').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)))
 $('#course').textContent=n===PLUNK?'타자를 맞혀요. 맞으면 1루를 내줘요.':'투수 시점 · '+(inner.includes(n)?'존 안 '+(inner.indexOf(n)+1)+'번':'존 밖 유인구')
 $('#release').textContent=mobile?'① 세트 · 탭':'① 세트　F'
 let pace=room?room.tempo:tempo
 $('#pace').textContent=pace?'내 리듬  '+pace.toFixed(2)+'초 / 박':'첫 투구로 리듬 설정'
}
function releasePitch(now=performance.now()){
 if(beatStart===null)return
 let gap=(now-taps[taps.length-1])/1000
 if(gap<.16)return
 if(gap>1.8)taps=[]
 taps.push(now)
 if(taps.length===1){
  $('#release').textContent=mobile?'② 다리 들기 · 탭':'② 다리 들기　F';$('#pace').textContent='●　○　○';return
 }
 if(taps.length===2){
  $('#release').textContent=mobile?'③ 릴리스 · 탭':'③ 릴리스　F';$('#pace').textContent='●　●　○　'+gap.toFixed(2)+'초';return
 }
 let a=(taps[1]-taps[0])/1000,b=gap
 let target=choice===PLUNK?[-2,1]:[choice%5-1,floor(choice/5)-1],kind=$('#pitchKind').selectedIndex||0
 close()
 if(room){if(room.pitcher&&room.online)send('pitch',[...target,a,b,kind])}
 else{
  let result=cadence(a,b,tempo);tempo=result.tempo
  onRubber();feed('pitch',[...locate([...target,result.error]),a+b,kind],a+b);practicing=true
 }
}
let bannerUntil=0
function flash(label,detail='',hr=false){
 let el=$('#callout')
 el.className=hr?'homer':''
 el.hidden=false
 $('#judgement').textContent=label
 $('#detail').textContent=detail
 $('#plot').hidden=hr||delivery[3]===-2
 if(!hr){
  let [X,Y,beat,col,row]=delivery
  $('#actual').style.left=(50-X*100/.51)+'%'
  $('#actual').style.top=(50-(Y-.905)*100/.75)+'%'
  let [tx,ty]=aimPoint(col,row)
  $('#target').style.left=(50-tx*100/.51)+'%'
  $('#target').style.top=(50-(ty-.905)*100/.75)+'%'
 }
 bannerUntil=performance.now()+(hr?3600:2050)
}
function pitchResult(swung){
 let err=abs(delivery[2])
 flash(swung?'헛스윙 스트라이크':inside(delivery)?'스트라이크':'볼',
 'ABS  ·  '+(err<.16?'안정된 리듬':err<.4?'좋은 리듬':'흔들린 리듬')+'  ·  '+round(100*(1-err))+'%')
}
function homeRun(){if(!room&&runMode)homerLap=true;flash('HOME RUN','홈런!　·　베이스를 돌아 홈으로',true)}

$('#absPitch').onclick=aim
function shoot(){
 if(room){
  if(!room.pitcher||!room.online||['pitch','hit','duelEnd','duelDone'].includes(room.phase))return
  if(hypot(x,z-32.6)>.95)return tell('마운드 위에서 투구하세요')
  aim();return
 }
 if(!fieldOK()||practicing||playAI)return
 if(flight!=='held'){collect();tell('공 회수',.7);return}
 if(hypot(x,z-32.6)<1)return aim()
 let a=max(-.75,min(1.45,pitch+.22))
 bp.set(x-.6*sin(yaw),y+(slide?.48:1.43),z-.6*cos(yaw))
 vel.set(-sin(yaw)*cos(a),sin(a),-cos(yaw)*cos(a)).multiplyScalar(31)
 origin.copy(bp);flight='throw';arm=.36;age=0;bounced=false;tell('송구  ·  112 km/h',.75)
}
function feed(kind,course=[0,1.08,0,1,1],durationBeforeRelease=1){
 delivery=course;offered=false;practicing=false;$('#callout').hidden=true
 clearSports();if(kind==='fly'){x=0;z=16;y=yaw=v=0;pitch=.055;third=false}
 flight=kind;wait=windup=min(2.5,max(.45,durationBeforeRelease));bp.set(0,kind==='pitch'?1.85:1.1,kind==='pitch'?32.6:-7)
 let duration=kind==='pitch'?pitchLength(delivery[6]):1.86
 vel.set(kind==='pitch'?delivery[0]/duration:0,((kind==='pitch'?delivery[1]:1.08)-bp.y)/duration+4.905*duration,((kind==='pitch'?50.8:z-.65)-bp.z)/duration)
 bounced=false
}
// Seconds between the last frame and now: a press is timed from the moment it happens.
function sinceFrame(){return max(0,min(.12,(performance.now()-last)/1000))}
function strike(){
 if(solo)return soloAct()
 if(!room&&!challenge&&item!=='bat')return tell('B · 배트 장착')
 if(playAI||!fieldOK())return
 if(room&&!room.batter)return
 if(!inBox())return tell('홈 옆 흰색 타석 안으로 이동하세요')
 if(room&&flight!=='pitch')return tell('상대 투구를 기다리세요')
 if(flight==='held'){feed('pitch');prepareDefense();return}
 if(!swing&&!wait){offered=true;swing=.38+sinceFrame();reach=0}
}
function glove(){
 if(solo)return soloAct('catch')
 if(!room&&!challenge&&item!=='glove')return tell('C · 글러브 장착')
 if(playAI||!fieldOK())return
 if(flight==='pitch'||room&&(room.batter||flight!=='hit'))return
 if(flight==='held'){feed('fly');return}
 if(!wait){reach=.46;swing=0}
}
function physics(dt){
 let active=fieldOK()||!!room
 zone.visible=active&&hypot(x,z-51)<7

 if(!room&&!runMode)for(let id of ['#throwBall','#hitBall','#catchBall'])if($(id).hidden)$(id).hidden=false
 $('#sports').hidden=$('#status').hidden=!active
 if(!active){clearSports();return}
 ttl-=dt;arm=max(0,arm-dt)
 let incoming=flight==='pitch'||flight==='fly'
 if(wait>0)wait=wait<=dt+.00001?0:wait-dt
 else if(flight!=='held'&&flight!=='rest'&&flight!=='defense'){
 let steps=Math.ceil(dt/.008)
 for(let i=0;i<steps;i++){
 let h=dt/steps
 age+=h;bp.addScaledVector(vel,h);bp.y-=4.905*h*h;vel.y-=9.81*h
 if(checkBallRule())break
 let dist=hypot(bp.x-x,bp.z-z),high=bp.y-y
 if(reach>i*h&&dist<1.85&&high>-.15&&high<(slide?1.4:2.38)&&(age>.24||incoming)){
 if(room)send('out',[+!bounced]);collect();reach=.21;tell(room&&bounced?'잡았다! 송구!':'캐치 성공  ·  송구 가능');break
 }
 if(inBox()&&inside(delivery)&&abs(bp.z-50.8)<.32&&swing>i*h&&swing-i*h<.35&&swing-i*h>.025&&flight==='pitch'){
 let timing=flight==='pitch'?(age+swing-(i+1)*h-.38+.15-pitchLength(delivery[6]))*12:bp.z-z+.65,angle=yaw+timing*.26-delivery[0]*.32
 let force=max(29,38.4-abs(timing)*13-abs(delivery[0])*4-abs(delivery[1]-1.08)*1.6)
 if(room&&(bunt||loft||abs(yaw%tau)<=.79||abs(yaw%tau)>=5.49)){
 vel.fromArray(roomContact(bunt?'bunt':loft?'loft':'normal',timing,delivery,yaw))
 }else if(bunt){
 vel.fromArray(buntContact(timing,angle))
 }else if(loft){
 let distanceSpeed=max(4,42-abs(timing)*40)
 vel.set(-sin(angle)*distanceSpeed,38,-cos(angle)*distanceSpeed)
 }else if(abs(timing)>1.61||abs(yaw%tau)>.79&&abs(yaw%tau)<5.49){
 let foulAngle=abs(timing)>1.61?Math.sign(timing)*.97:yaw
 vel.set(-sin(foulAngle)*24,8,-cos(foulAngle)*24)
 }else if(!room&&abs(timing)>1.12){
 let dir=timing*.32
 vel.set(-sin(dir)*23,2.3,-cos(dir)*23)
 }else if(!room&&abs(timing)>.74){
 let dir=timing*.25
 vel.set(-sin(dir)*24,15.4,-cos(dir)*24)
 }else vel.set(-sin(angle)*force,force*.47,-cos(angle)*force)
 if(!room){runMode=true;playAI={stage:'chase',clock:0,to:0,read:bunt?.6:.18}}else send('hit',[...bp.toArray(),...vel.toArray()])
 readContact();manualLook=false;origin.copy(bp);flight='hit';incoming=false;age=0;bounced=false
 tell(bunt?(abs(timing)>.9?'번트 뜬공':'번트!'):abs(timing)<.6?'정타!':timing<0?'빠른 스윙':'늦은 스윙',.8)
 }
 if(flight==='pitch'&&room?.batter&&!offered&&bp.z>z&&!inside(delivery)&&bodyHit(delivery,[x,y,z])){send('miss',[0]);collect();break}
 if(incoming&&bp.z>(flight==='pitch'?52.2:z+2.5)){
 if(flight==='pitch'){
  if(room?.batter)send('miss',[+offered])
  if(!room){clearDefense();if(practicing)pitchResult(offered);else flash(offered?'헛스윙 스트라이크':inside(delivery)?'스트라이크':'볼','타격 연습 · 다음 공은 B')}
  collect();tell(practicing?'F · 다시 투구':'다음 투구 준비');practicing=false
 }else{collect();tell('놓쳤어요  ·  다시 도전')}
 break}
 let r=radiusAt(bp.x,bp.z)
 if(r>69.5){
 if(bp.y>3.6){
 let homer=flight==='hit'&&!bounced&&abs(bp.x)<51-bp.z
 // The ruling trace and this fence are slightly different shapes. A ball that leaves the field is judged by the
 // trace, so a foul ball over the fence is called foul instead of silently collected.
 const call=flight==='hit'&&!homer&&ruling&&ruling.type!=='live'&&['foul','double'].includes(ruling.type)?ruling.type:null
 if(call&&!room){deadBall(call);if(!drill)collect();break}
 if(!room){clearDefense();if(homer)homeRun()}
 collect();tell(homer?'홈런!':'펜스 밖  ·  공 회수',2);break
 }
 let a=face(atan2(bp.x,bp.z),70),dot=vel.x*sin(a)+vel.z*cos(a)
 if(dot>0){vel.x-=1.63*dot*sin(a);vel.z-=1.63*dot*cos(a)}
 bp.x*=.99;bp.z*=.99
 }
 let floorY=.105+max(0,min(.27,(2.8-hypot(bp.x,bp.z-32.6))*.15))
 if(bp.y<floorY){
 if(!bounced&&flight==='hit')tell('타구 비거리  '+round(hypot(bp.x-origin.x,bp.z-origin.z))+' m',3)
 bounced=true;bp.y=floorY;vel.y=abs(vel.y)*.46
 if(vel.y<.55){vel.y=0;vel.multiplyScalar(Math.exp(-2*h))}
 else {vel.x*=.72;vel.z*=.72}
 if(vel.length()<.25){
 // A ball that comes to rest in foul ground is foul even if the trace and the fence bounce disagreed.
 if(!room&&flight==='hit'&&ruling&&!fair(bp.x,bp.z)){hrShow=null;deadBall('foul');if(!drill)collect();break}
 flight='rest';break}
 }
 }
 }else if(flight==='rest'&&reach&&bp.distanceTo(new T.Vector3(x,y,z))<1.8){collect();tell('공을 주웠어요')}
 soloDefense(dt)
 swing=max(0,swing-dt);reach=max(0,reach-dt)
 if(!drill&&!manualLook&&drag==null&&!autoRun&&!room?.pitcher&&flight==='hit'&&age<.7) pitch=min(.26,pitch+dt*.56)
 let low=slide? .53:1.19
 ball.visible=flight!=='held'||third&&(!room||room.pitcher&&room.phase!=='pitch')
 if(flight==='held')bp.set(x+.38*cos(yaw)-.26*sin(yaw),y+low-.19,z-.38*sin(yaw)-.26*cos(yaw))
 ball.rotation.x+=dt*vel.length();spot.visible=flight!=='held';spot.position.set(bp.x,.022+max(0,min(.27,(2.8-hypot(bp.x,bp.z-32.6))*.15)),bp.z)
 if(solo?.kind==='ghost')ball.visible=false
 bat.visible=item==='bat'
 bat.position.set(x+(x<0?.24:-.24)*cos(yaw)-.45*sin(yaw),y+low,z-.24*sin(yaw)-.45*cos(yaw))
 bat.rotation.set(swing?-.12:.94,(inBox()?0:yaw)+(x<0?-1:1)*(swing?bunt?1.05:1.5+2*(swing/.38-.6):bunt?1.05:1.22),0,'YXZ')
 mitt.visible=item==='glove'
 mitt.position.set(x-.29*cos(yaw)-.63*sin(yaw),y+low+(reach?.18:-.2),z+.29*sin(yaw)-.63*cos(yaw));mitt.rotation.y=yaw
 if(flight==='pitch'&&(practicing||room?.pitcher)&&wait>0){
 let t=1-wait/windup
 limbs[0].rotation.x=-1.18*sin(PI*t)
 limbs[1].rotation.x=1.4*(1-t)
 limbs[3].rotation.x=t<.5?1.3-4*t:-.7+6*(t-.5)
}
if(room&&!room.pitcher&&flight==='pitch'&&wait>0){
 let t=1-wait/windup
 rivals[0].children[5].rotation.x=-1.18*sin(PI*t)
 rivals[0].children[9].rotation.x=t<.5?1.3-4*t:-.7+6*(t-.5)
}else rivals[0].children[5].rotation.x=0
if(arm||swing||bat.visible)limbs[3].rotation.x=arm?arm*6:1.34
 if(mitt.visible||swing)limbs[1].rotation.x=reach?1.95:1.23
 let status=ttl>0?notice:flight==='held'?(inBox()?(mobile?'배팅 버튼으로 시작':(item==='bat'?'좌클릭 · 투구 시작':'B · 배트 장착')):'타석으로 이동하면 배팅 가능'):flight==='hit'||flight==='throw'||flight==='rest'?'공까지 '+round(hypot(bp.x-x,bp.z-z))+' m  ·  우클릭 캐치 · K 회수':''
 let left=((flight==='pitch'?50.8:z-.65)-bp.z)/vel.z
 if(flight==='pitch'||flight==='fly'){
 let label=flight==='pitch'?'스윙':'캐치'
 status=practicing?'ABS · 투구 중':wait?'준비  ·  '+label+' 버튼을 한 번 더 누르세요':left<.32&&left>-.02?'지금 '+label+'!':left<0?'':label+'까지 '+left.toFixed(1)+'초'
 }
 statusLine=status
 $('#status').className=status.startsWith('지금')?'go':''
 if(!room&&!practicing)hudText($('#throwBall').firstChild,flight==='held'?(hypot(x,z-32.6)<1?'ABS 투구':'슈팅'):'회수')
 if(!room)hudText($('#hitBall').firstChild,flight==='held'?'배팅':'스윙')
 $('#loft').hidden=!!drill||!inBox()||!!room&&!room.batter||runMode
 hudText($('#loft'),bunt?'번트':loft?'높은 타구':'기본 타구')
 $('#hitBall').disabled=!inBox()
 hudText($('#catchBall').firstChild,flight==='held'?'캐칭':'캐치')
 roomHUD()
 $('#baseSelect').hidden=!!room||runMode||!!drill||flight!=='held'||inBox()||practicing
 if(!room&&!runMode&&!drill){
  const loose=flight!=='held'
  $('#throwBall').hidden=flight==='pitch'
  $('#catchBall').hidden=loose
  if(flight==='pitch')$('#recall').hidden=true
  if(loose)hudText($('#throwBall').firstChild,flight==='rest'?'줍기':'캐치')
  $('#recall').hidden=!loose||flight==='pitch'
 }else $('#recall').hidden=true

}
$('#baseSelect').onclick=()=>{
 popup('송구할 베이스','<p class="note">숫자 1~4 또는 아래 버튼을 사용하세요.</p>')
 names.forEach((name,i)=>button(article,name+' 송구',()=>{close();sendBase(i)}))
 button(article,'취소',close)
}
$('#relay').onclick=()=>trainingKey('Digit2')
$('#flipBat').onclick=batFlip
$('#hold').onclick=holdAct
$('#recall').onclick=()=>collect()
$('#slide').onclick=()=>fieldAction('KeyC');$('#throwBall').onclick=smartF;$('#hitBall').onclick=()=>{if(challenge)return trainingKey('KeyB');autoEquip('bat');strike()};$('#catchBall').onclick=()=>{if(challenge)return trainingKey('KeyF');autoEquip('glove');glove()}

function jump(){if(slide)return;if(sit)return action();if(y<=terrain(x,z,false)+.03)v=5.7}
// Trace the whole shoulder offset, retract immediately, ease back out after clearing a wall.
const boomVector=new T.Vector3()
let boom=1,shoulder=0,wasThird=false,dragMask=0,manualLook=false
const seatedShins=[-1,1].map(side=>part("white",side*.13,.59,-.35,.21,.34,.21))
function canSpectate(){
 return !room&&!challenge&&!drill&&!runMode&&!autoRun&&!slide&&
  (sit||tour>=0||radiusAt(x,z)>=69.5||!!solo)
}
function syncView(){
 const allowed=canSpectate()
 // Easy fielding is seen from behind: the circle to stand in lies beside the feet, out of view in first person.
 if(!allowed)third=!!challenge?.easy&&!challenge.bat
 $('#view').hidden=!allowed
 player.visible=third
}
// Turning toward a base takes a moment, and stairs lift the eyes smoothly instead of one step at a time.
let turn=null,lift=0,eyeAt=[0,0,0]
function followCamera(dt,lean){
 if(turn){
  const k=1-Math.exp(-12*dt),off=atan2(sin(turn[0]-yaw),cos(turn[0]-yaw))
  yaw+=off*k;pitch+=(turn[1]-pitch)*k
  if(!autoRun||abs(off)<.01)turn=null
 }
 const rise=y-eyeAt[1]
 if(hypot(x-eyeAt[0],z-eyeAt[2])>1||abs(rise)>1)lift=0
 else if(v===0&&rise>.05)lift=max(-.8,lift-rise)
 lift*=Math.exp(-13*dt);eyeAt=[x,y,z]
 if(trackBall&&flight!=='held'&&!drill&&!challenge){
  yaw=atan2(x-bp.x,z-bp.z);pitch=atan2(bp.y-y-1.6,hypot(x-bp.x,z-bp.z))
 }
 cam.rotation.set(pitch,yaw,.09*sin(flinch*28)*flinch,'YXZ')
 cam.position.set(x,y+lift+(sit?1.1:1.66-lean*.99),z)
 if(!player.visible){wasThird=false;return}
 if(sit){cam.position.y+=.42;cam.rotation.x=max(-1.45,pitch-.34)}
 const target=fieldOK() ? .82 : 0
 if(!wasThird){boom=1;shoulder=target}
 wasThird=true
 shoulder+=(target-shoulder)*(1-Math.exp(-10*dt))
 const arm=boomVector.set(shoulder,0,3.6).applyQuaternion(cam.quaternion)
 arm.y+=.55
 let limit=1
 for(let j=1;j<=32;j++){
  let t=j/32,X=x+arm.x*t,Z=z+arm.z*t,Y=cam.position.y+arm.y*t
  let h=terrain(X,Z,false),a=atan2(X,Z),r=hypot(X,Z)-offset(a)
  let roof=y<2&&r>69.6&&dug(a)&&Y>DUG.ceil-.1
  let seat=r>71.5&&terrain(X,Z)==null&&Y<h+1.04
  if(h===null||Y<h+.27||roof||seat){limit=max(0,(j-2)/32);break}
 }
 boom=min(limit,boom+(1-boom)*(1-Math.exp(-7*dt)))
 cam.position.addScaledVector(arm,boom)
 if(boom<.19)player.visible=false
}
function lookBy(horizontal,vertical){
 if(!horizontal&&!vertical)return
 manualLook=true;turn=null
 let scale=cfg.s*Math.tan(cam.fov*PI/360)/Math.tan(68*PI/360)
 yaw-=horizontal*scale
 pitch=max(-1.45,min(1.45,pitch-vertical*scale))
}

// ---- Solo practice: bat flip, ghost swings in an empty outfield, and catch ball with a throwing partner ----
const partner=player.clone(),partnerArm=player.children.indexOf(limbs[3])
partner.children[0].material=partner.children[4].material=mat('#2a6f4f')
partner.children[11].material=sign('PT','#2a6f4f','white',128,128)
partner.visible=false;scene.add(partner)
function flipStart(o,X,Y,Z,h){
 const s=Math.random()<.5?-1:1
 return {o,h,p:new T.Vector3(X,Y,Z),v:new T.Vector3(-sin(h)*2.6+cos(h)*s*.9,5.4,-cos(h)*2.6-sin(h)*s*.9),a:0,w:13+Math.random()*3,rest:0,n:0}
}
// Spins end over end, bounces twice and settles on the ground; returns false once it has been lying there a while.
function flipStep(f,dt){
 if(f.w){
  f.v.y-=9.81*dt;f.p.addScaledVector(f.v,dt);f.a+=f.w*dt
  if(f.p.y<=.07){
   f.p.y=.07
   if(f.v.y<-1.5&&f.n<2){f.v.y*=-.34;f.v.x*=.55;f.v.z*=.55;f.w*=.5;f.n++}
   else{f.v.set(0,0,0);f.w=0;f.a=Math.round(f.a/PI)*PI}
  }
 }else f.rest+=dt
 f.o.visible=true;f.o.position.copy(f.p);f.o.rotation.set(f.a,f.h,0,'YXZ')
 return f.rest<2.4
}
function flipLocal(dt){if(flip&&!flipStep(flip,dt)){flip=null;bat.visible=false}}
function rivalFlips(dt){
 if(!room?.players)return
 rivals.forEach((m,i)=>{
  const on=!!room.players[i]?.p?.[7]&&m.visible
  let f=m.userData.flip
  if(on&&!f&&!m.userData.flipped){
   const b=m.userData.flipBat||=(()=>{const o=bat.clone();scene.add(o);return o})()
   f=m.userData.flip=flipStart(b,m.position.x,m.position.y+1.15,m.position.z,m.rotation.y);m.userData.flipped=true
  }
  if(!on)m.userData.flipped=false
  if(f&&!flipStep(f,dt)){f.o.visible=false;m.userData.flip=null}
 })
}
function canFlip(){
 if(flip||item!=='bat'||state!=='play'||watching||drill||sit)return false
 if(challenge?.runner)return false
 return !room||room.batter
}
function batFlip(){
 if(!canFlip())return
 flip=flipStart(bat,x,y+1.15,z,yaw)
 if(!room&&!challenge&&!solo)item=null
 tell('배트 플립!',1.4)
}
// Items: the bat (B) and the glove (C) are held one at a time in free play; the other modes hand out the one they need.
function equip(k){
 if(room||challenge||solo||drill||state!=='play')return
 item=item===k?null:k
 if(item==='bat')flip=null
 tell(item?(k==='bat'?'배트 장착':'글러브 장착'):(k==='bat'?'배트 해제':'글러브 해제'),1)
}
function autoEquip(k){if(!room&&!challenge&&!solo&&!drill&&item!==k){item=k;if(k==='bat')flip=null}}
let wasPlace=null
function itemFrame(){
 if(room)item=room.batter?'bat':room.pitcher?'glove':null
 else if(challenge)item=challenge.runner?null:challenge.bat?'bat':'glove'
 else if(solo)item=solo.kind==='ghost'?'bat':'glove'
 else if(drill)item=null
 else{
  // Stepping into the batter's box takes the bat, stepping onto the field takes the glove. B and C still override.
  const place=!fieldOK()?'':inBox()?'bat':'glove'
  if(place!==wasPlace&&!runMode&&!flip){
   if(place!=='glove'||item!=='bat'||flight==='held')item=place||null
   wasPlace=place
  }
 }
}
function soloOff(){
 solo=null;partner.visible=false;flip=null
 for(const id of ['slide','returnBox','throwBall','hitBall','catchBall'])$('#'+id).hidden=false
 hudText($('#slide').firstChild,'슬라이딩');hudText($('#throwBall').firstChild,'슈팅');hudText($('#hitBall').firstChild,'배팅');hudText($('#catchBall').firstChild,'캐칭')
 mitt.visible=false
}
function soloHUD(){
 const g=solo.kind==='ghost'
 $('#sports').hidden=$('#status').hidden=false
 for(const id of ['slide','returnBox','throwBall','hitBall','catchBall','loft','recall','absPitch','advance','finish','lead','backBase','exitRun','baseSelect','relay'])$('#'+id).hidden=true
 if(g){$('#hitBall').hidden=false;hudText($('#hitBall').firstChild,'스윙')}
 else{$('#catchBall').hidden=false;$('#throwBall').hidden=false;hudText($('#catchBall').firstChild,'캐치');hudText($('#throwBall').firstChild,'송구')}
 $('#hint').hidden=true;$('#compare').hidden=true
 statusLine=soloLine()
 hudText($('#zone'),g?'고스트 스윙　'+solo.n+'회':'캐치볼　'+solo.dist+' m　성공 '+solo.rounds+'　최고 '+solo.best)
}
function soloLine(){
 const s=solo
 if(s.kind==='ghost')return flip?'배트 플립!':'좌클릭 · 스윙　Q · 배트 플립'
 return s.msg||({ready:'파트너가 던집니다',in:'공을 보고 캐치!',held:'송구! · 상대를 바라보고 좌클릭',out:'송구 중',miss:'놓쳤어요'})[s.st]||''
}
function soloAct(kind){
 if(!solo)return
 if(solo.kind==='ghost'){
  if(swing||flip)return
  swing=.38;solo.n++;tell(['휘익!','깔끔한 스윙','풀스윙!','부드러워요'][solo.n%4],.8)
 }else catchAct(kind)
}
function soloPause(){
 popup(solo.kind==='ghost'?'고스트 스윙':'캐치볼',solo.kind==='ghost'?'<p>공 없이 마음껏 휘둘러 보세요. 스윙은 좌클릭 또는 화면의 스윙 버튼, 배트 플립은 Q입니다.</p>':'<p>파트너가 던진 공을 우클릭으로 캐치하고, 파트너를 바라본 채 좌클릭으로 송구하세요. 3번 성공할 때마다 거리가 4 m씩 멀어집니다.</p>')
 button(article,'계속하기',close,true);button(article,'연습 종료',()=>mode('menu'))
}
function ghostStart(){
 close();clearSports();tour=-1;x=0;z=0;y=v=yaw=0;pitch=-.1;third=false;mode('play')
 solo={kind:'ghost',n:0};tell('고스트 스윙',1.5)
}
const CATCH_Z=8
function catchStart(){
 close();clearSports();tour=-1;x=0;z=CATCH_Z;y=v=0;yaw=PI;pitch=-.1;third=false;mode('play')
 solo={kind:'catch',st:'ready',t:0,dist:12,rounds:0,streak:0,best:0,msg:'',msgT:0}
 partner.visible=true;partner.position.set(0,0,CATCH_Z+solo.dist);partner.rotation.set(0,0,0)
 bp.set(0,1.3,CATCH_Z+solo.dist-.3)
}
function catchMsg(m){solo.msg=m;solo.msgT=1.6}
function catchGo(st){solo.st=st;solo.t=0}
function catchAct(kind){
 const s=solo
 if(s.st==='held'&&kind!=='catch'){
  const pz=CATCH_Z+s.dist,want=atan2(x,z-pz),diff=Math.atan2(sin(yaw-want),cos(yaw-want))
  s.err=sin(diff)*s.dist;s.from=bp.clone();s.dur=max(.45,s.dist/(19+s.dist*.2));s.good=abs(s.err)<=3.2
  arm=.36;catchGo('out');return
 }
 if(s.st==='in'&&kind!=='throw')reach=.46
}
function catchStep(dt){
 const s=solo
 // stay near the spot
 const dx=x,dz=z-CATCH_Z,d=hypot(dx,dz)
 if(d>6){x=dx/d*6;z=CATCH_Z+dz/d*6}
 swing=0;reach=max(0,reach-dt);arm=max(0,arm-dt)
 s.t+=dt;s.msgT=max(0,s.msgT-dt);if(!s.msgT)s.msg=''
 const pz=CATCH_Z+s.dist
 partner.position.z+=(pz-partner.position.z)*min(1,dt*4)
 partner.rotation.y=0
 const pa=partner.children[partnerArm]
 const lerpBall=(a,b,u,arc)=>bp.set(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u+arc*4*u*(1-u),a.z+(b.z-a.z)*u)
 pa.rotation.x=0
 if(s.st==='ready'){
  bp.set(0,1.3,partner.position.z-.3)
  pa.rotation.x=-2.4*min(1,max(0,(s.t-.6)/.5))
  if(s.t>1.15){
   const spread=min(2.2,.5+s.rounds*.12)
   s.from=bp.clone();s.to=new T.Vector3(x+(Math.random()-.5)*2*spread,.9+Math.random()*.9,z)
   s.dur=max(.75,s.dist/(11+s.dist*.2));catchGo('in')
  }
 }else if(s.st==='in'){
  const u=min(1,s.t/s.dur);lerpBall(s.from,s.to,u,.6+s.dist*.04);pa.rotation.x=1.2*(1-min(1,s.t*3))
  if(reach&&u>.55&&hypot(bp.x-x,bp.z-z)<2.1&&abs(bp.y-(y+1.3))<1.4){catchGo('held');catchMsg('캐치!');return}
  if(u>=1){s.streak=0;catchMsg('놓쳤어요');s.lastV=s.to.clone().sub(s.from).setY(0).normalize().multiplyScalar(5);catchGo('miss')}
 }else if(s.st==='held'){
  bp.set(x+.38*cos(yaw)-.26*sin(yaw),y+1.0,z-.38*sin(yaw)-.26*cos(yaw))
  if(s.t>5){s.err=9;s.good=false;s.from=bp.clone();s.dur=.8;arm=.36;catchGo('out')}
 }else if(s.st==='out'){
  const u=min(1,s.t/s.dur),to=new T.Vector3(partner.position.x+s.err,1.2,partner.position.z)
  lerpBall(s.from,to,u,.5+s.dist*.03)
  if(u>=1){
   if(s.good){s.rounds++;s.streak++;s.best=max(s.best,s.streak);catchMsg('굿 송구! '+s.streak+'연속');if(s.rounds%3===0&&s.dist<40)s.dist+=4;catchGo('ready')}
   else{s.streak=0;catchMsg('송구가 빗나갔어요');s.lastV=new T.Vector3(s.err*.4,0,3);catchGo('miss')}
  }
 }else if(s.st==='miss'){
  bp.addScaledVector(s.lastV,dt);bp.y=max(.11,bp.y)
  if(s.t>1.4)catchGo('ready')
 }
 ball.visible=spot.visible=true;ball.rotation.x+=dt*10;spot.position.set(bp.x,.022,bp.z)
 zone.visible=bat.visible=false;mitt.visible=true
 mitt.position.set(x-.29*cos(yaw)-.63*sin(yaw),y+(reach?1.52:1.06),z+.29*sin(yaw)-.63*cos(yaw));mitt.rotation.y=yaw
 if(arm)limbs[3].rotation.x=arm*6
 limbs[1].rotation.x=reach?1.95:1.23
 hudText($('#status'),soloLine())
}
// A runner who stops at full speed skids on for a couple of metres instead of stopping dead. Walking has no skid.
let skate=null
function skateStep(dt,X,Z,moving){
 // Being placed somewhere else (batter's box, mound, a seat) ends the skid.
 if(skate&&hypot(x-skate.x,z-skate.z)>.6)skate=null
 const pace=hypot(X,Z)/dt
 if(sit||slide||drill||challenge||y>.4||radiusAt(x,z)>69)skate=null
 else if(moving&&pace>6.5)skate={a:X/dt/pace,b:Z/dt/pace,v:pace}
 else if(skate){
  skate.v-=22*dt
  if(skate.v<.4)skate=null
  else if(moving){if(pace>0){skate.a=X/dt/pace;skate.b=Z/dt/pace}}
  else for(let i=0;i<3;i++){move(skate.a*skate.v*dt/3,0);move(0,skate.b*skate.v*dt/3)}
 }
}
function update(dt){
itemFrame()
if(watching)return watchStep(dt)
if(drill)runnerMotion(dt)
if(room){smoothPeers(dt);flinchStep(dt);rivalFlips(dt);raceRunners(room,dt);roomFielders(dt);tossStep(dt);holdHUD()}
else if(!$('#hold').hidden)$('#hold').hidden=true
let u=(+!!keys.KeyD-!!keys.KeyA)+dx,w=(+!!keys.KeyW-!!keys.KeyS)-dz,n=hypot(u,w),speed=(sprint||keys.ShiftLeft||keys.ShiftRight||hypot(dx,dz)>.86?10:4.7)*dt/max(1,n)
lookBy((+!!keys.ArrowRight-!!keys.ArrowLeft)*dt*2,(+!!keys.ArrowDown-!!keys.ArrowUp)*dt*1.5)
if(drill||challenge?.runner||challenge?.bat||challenge&&challenge.stage!=='live'){u=w=n=0}
if(!sit&&n)tour=-1
if(n||!canRun())autoRun=false
if(autoRun&&!slide){
 let [X,Z]=bases[baseNo]
 let heading=atan2(x-X,z-Z);w=cos(yaw-heading);u=sin(yaw-heading);n=1;speed=min(10*dt,hypot(x-X,z-Z))
}
if(slide){
 let speed=13*slide/.82*dt
 for(let k=0;k<4;k++){
 let X=x+skidX*speed/4,Z=z+skidZ*speed/4
 if(radiusAt(X,Z)>69.25||terrain(X,Z)==null){slide=0;break}
 move(X-x,Z-z)
 }
 slide=max(0,slide-dt);u=w=n=0
}
const stepX=(u*cos(yaw)-w*sin(yaw))*speed,stepZ=(-w*cos(yaw)-u*sin(yaw))*speed
skateStep(dt,stepX,stepZ,!!n)
if(!sit){for(let i=0;i<3;i++){move((u*cos(yaw)-w*sin(yaw))*speed/3,0);move(0,(-w*cos(yaw)-u*sin(yaw))*speed/3);let ground=terrain(x,z,false);if(ground!=null)y=max(y,ground)}v-=16*dt;y+=v*dt;let base=terrain(x,z,false)??0;if(y<=base){y=base;v=0}}
{const p=state==='play'&&modal.hidden&&atDoor();if(p){gateMenu(p);return}}
if(skate){skate.x=x;skate.z=z}
let lean=drill?min(1,drill.dash*7,(.62-drill.dash)*7):min(1,slide*7,(.82-slide)*7)
syncView()
player.position.set(x,y+lean*.14-(sit?.34:0),z);player.rotation.set(lean*1.31,slide?atan2(-skidX,-skidZ):autoRun&&baseNo<4?atan2(x-bases[baseNo][0],z-bases[baseNo][1]):yaw,0,'YXZ');shadow.visible=!sit;shadow.position.set(x,(terrain(x,z,false)||0)+.016,z)
if(drill){player.rotation.y=drill.face??yaw;n=drill.moving?1:0}
limbs.forEach((m,i)=>m.rotation.x=n?sin(time*12)*.48*(i===0||i===3?1:-1):0)
for(const i of [0,2]){
 seatedShins[i/2].visible=sit
 const leg=limbs[i],shoe=player.children[i===0?7:10]
 leg.position.y=sit?.76:.46;leg.position.z=sit?-.18:0
 leg.scale.y=sit?.42:.68
 if(sit)leg.rotation.x=PI/2
 shoe.position.y=sit?.43:.088;shoe.position.z=sit?-.39:-.04
}
$('#flipBat').hidden=!canFlip()||!!room&&!['hit','duelEnd','duelDone'].includes(room.phase)
if(solo?.kind==='catch'){catchStep(dt);soloHUD();followCamera(dt,lean);hudText($('#view'),third?'1인칭 전환':'3인칭 전환');return}
if(challenge){trainingStep(dt);flipLocal(dt);ttl=$('#status').className==='go'?0:ttl-dt;hudText($('#status'),ttl>0?notice:statusLine);followCamera(dt,challenge?.runner&&challenge.dive?.7:lean);hudText($('#view'),third?'1인칭 전환':'3인칭 전환');return}
if(!drill||drill.state!=='done')physics(dt)
flipLocal(dt);if(solo)soloHUD()
if(drill){bat.visible=mitt.visible=zone.visible=false;$('#sports').hidden=$('#status').hidden=false}
running(dt)
hudText($('#status'),statusLine)
followCamera(dt,lean)
let r=hypot(x,z)-offset(atan2(x,z))
$('#compare').hidden=tour<0
hudText($('#zone'),drill?names[drill.i-1]+' 주자':tour>=0?spots[tour][0]:sit?'좌석 체험':r<69.5?'그라운드':y<2&&r<74.6&&dug(atan2(x,z))?'더그아웃':portalAt(atan2(x,z),floor(r-71.5-(r>=88.5?3:0)))?'출입구':r<71.5||r>=85.5&&r<88.5?'관중 복도':r<78.5?'1층 관중석':r<85.5?'2층 관중석':r<94.5?'3층 관중석':'4층 관중석')
hudText($('#view'),third?'1인칭 전환':'3인칭 전환')
hudText($('#act'),sit?'일어나기':'착석')
$('#hint').hidden=tour>=0||fieldOK()
hudText($('#hint'),sit?'E · 일어나기':r>71.5?'계단을 따라 이동   ·   E 착석':mobile?'왼쪽 이동 · 오른쪽 시점 조작':'WASD 이동　 Shift 달리기　 Space 점프　 마우스 시점　 좌클릭 동작 · 우클릭 캐치　 U 메뉴　 / 단축키')
}
const hud=$('#hud'),menu=$('#menu'),modal=$('#modal'),article=$('article')
function reset(){sprint=false;trackBall=false;pressed.clear();keys={};drag=padId=null;dx=dz=0;$('#stick').style.transform=''}
function mode(m){if(m==='play'&&state!=='photo')wasThird=false;if(m==="menu"){clearSports();soloOff()}state=m;reset();menu.hidden=m!='menu';hud.hidden=m!='play';$('#shot').hidden=m!='photo';modal.hidden=true;player.visible=shadow.visible=false;if(m==='play')lockMouse();else unlock()}
function start(){clearSports();tour=-1;x=0;z=55;y=v=yaw=0;pitch=-.08;sit=third=false;mode('play')}
// Approximate viewpoints in the virtual bowl. Row labels identify video references.
const spots=[
 ['T07 · C열',-.45,73,35,'테이블석'],
 ['T17 · E열',-.615,74,33,'더그아웃 위'],
 ['109 · K열',-.825,77,31,'3루 내야'],
 ['206 · H열',-.657,84,29,'내야 전경'],
 ['207 · B열',-.94,80,32,'응원석 뒤'],
 ['207 · N열',-.94,85,32,'맨 뒷줄'],
 ['210 · 측면',-1.477,82,26,'외야 방향'],
 ['1루 더그아웃',.57,59,24,'그라운드 투어']
]
function visit(i){
 clearSports()
 i=(i+spots.length)%spots.length
 let [,a,r,target]=spots[i],R=r+offset(a)
 x=R*sin(a);z=R*cos(a);v=0;third=sit=false
 if(r>70){y=9;action()}
 else y=terrain(x,z,false)
 tour=i
 yaw=atan2(x,z-target);pitch=-atan2(y+(sit?1.16:1),hypot(x,z-target))
 mode('play')
}
function away(){
 popup('3루 원정석 투어','<p class="note">영상 속 구도를 참고한 가상 시야입니다. 실제 좌석 위치와 차이가 있어요.</p><div id="choices"></div>')
 spots.forEach(([label,,,,desc],i)=>button($('#choices'),label+'<small>'+desc+'</small>',()=>visit(i),tour===i))
 button(article,'전체 좌석으로',seats)
}
$('#prevSeat').onclick=()=>visit(tour-1)
$('#nextSeat').onclick=()=>visit(tour+1)
$('#allSeats').onclick=away
function seats(){
popup('좌석 체험')
button(article,'3루 원정석 투어  ·  8개 시점',away,true)
button(article,'출입문으로 입장  ·  A~G',()=>gateMenu())
for(let [name,a,r] of [['포수 뒤 · 다이아몬드클럽',.036,74],['1루 · 응원석',1.14,81],['3루 · 응원석',-1.14,81],['1루 상단 · 전경',.96,97],['3루 상단 · 전경',-.96,97],['내야 · 3층',.44,91],['내야 · 4층',-.26,98],['중앙 상단 · 홈 정면',.017,100],['외야 · 우중간',2.52,80]]){
button(article,name,()=>{x=(r+offset(a))*sin(a);z=(r+offset(a))*cos(a);v=0;sit=false;y=9;action();yaw=atan2(x,z-18);pitch=-atan2(y+1,hypot(x,z-18));if(r===97){yaw=atan2(x,z-16);pitch=-.255}if(r===100){x=0;z=r+offset(0);yaw=0;pitch=-.264};mode('play')})}
button(article,'돌아가기',close)
}
function button(parent,t,fn,main=false){let b=document.createElement('button');b.innerHTML=t;b.onclick=fn;if(main)b.className='primary';parent.append(b)}
function popup(t,body=''){unlock();stopListing();reset();article.scrollTop=0;modal.hidden=false;article.innerHTML='<h2>'+t+'</h2>'+body
const expression={'조작 안내':'question','일시정지':'calm'}[t]
if(expression){const icon=new Image();icon.src='./pixel/face_'+expression+'.png';icon.alt='';article.querySelector('h2').prepend(icon)}}
function close(){stopListing();beatStart=null;modal.hidden=true;lockMouse()}
function save(){try{localStorage.dome=JSON.stringify(cfg)}catch{}close()}
function character(){popup('캐릭터 설정','유니폼 이름<input maxlength=10 id=nm><p>등번호<input type=text inputmode=numeric maxlength=2 id=no></p>');$('#nm').value=cfg.name;$('#no').value=cfg.num;button(article,'저장',()=>{cfg.name=$('#nm').value.trim().toUpperCase()||'SHIN';cfg.num=$('#no').value.replace(/[^0-9]/g,'')||'9';uniform();save()},true);button(article,'취소',close)}
function settings(){
 popup('환경 설정','그래픽 품질<select id="quality"><option>낮음</option><option>보통</option><option>높음</option></select><p>시점 감도<input id="sense" type=range min=.3 max=2 step=.1>조준점 크기<input id="size" type=range min=4 max=16>조준점 불투명도<input id="opacity" type=range min=.2 max=1 step=.1></p><label><input id="adaptive" type=checkbox>자동 해상도 조절</label><br><label><input id="eco" type=checkbox>저전력 모드 · 최대 30 FPS</label>')
 $('#quality').selectedIndex=cfg.q;$('#sense').value=cfg.s;$('#size').value=cfg.aimSize;$('#opacity').value=cfg.aimOpacity
 for(const k of ['adaptive','eco'])$('#'+k).checked=cfg[k]
 button(article,'적용',()=>{
  cfg.q=$('#quality').selectedIndex;cfg.s=+$('#sense').value;cfg.aimSize=+$('#size').value;cfg.aimOpacity=+$('#opacity').value
  for(const k of ['adaptive','eco'])cfg[k]=$('#'+k).checked
  qualityCap=qualityTop=1.6;qualityRose=false;resize();save()
 },true)
 button(article,'취소',close)
}
function pause(){if(watching)return watchMenu();if(solo)return soloPause();if(challenge)return challengePause();if(room)return lobby();popup('일시정지');for(let [t,f] of [['계속하기',close],['주루 연습',runnerMenu],['경기 규칙',ruleGuide],['홈플레이트로 이동',start],['좌석 체험',seats],['캐릭터 설정',character],['환경 설정',settings],['메인 화면',()=>mode('menu')]])button(article,t,f,f===close)}
let icons=['M6 3L20 12 6 21Z','M5 13V6Q5 3 8 3H16Q19 3 19 6V13M3 11V17H21V11M7 17V21M17 17V21M7 13H17','M8 3L2 6 4 12 7 11V21H17V11L20 12 22 6 16 3Q12 10 8 3Z','M10 2H14L15 5 18 6 21 6 23 10 20 12 21 16 18 20 15 19 14 22H10L9 19 6 20 3 17 4 14 1 11 3 7 6 7 9 5Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12']
icons.splice(1,0,'M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0M1 20v-2a6 5 0 0 1 12 0v2M15 14q7-1 7 5v1')
icons.splice(2,0,'M12 2 22 12 12 22 2 12Z M8 12l4 4 4-4 M12 7v9')
icons.splice(1,0,'M6 3H18V9A6 6 0 0 1 6 9ZM6 5H2Q2 12 7 12M18 5H22Q22 12 17 12M12 15V21M7 21H17')
icons.splice(4,0,'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6ZM8 11L11 14L16 9')
icons.splice(2,0,'M5 8h14v11H5ZM12 8V4M9 13h.01M15 13h.01M2 12v4M22 12v4')
;['경기장 입장','솔로 게임','싱글 모드','멀티플레이','주루 연습','수비 연습','좌석 체험','캐릭터 설정','환경 설정'].forEach((t,i)=>button($('nav'),'<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+t+(i?'':'<kbd>ENTER</kbd>'),[enterField,loginSolo,singleMenu,lobby,runnerMenu,fieldMenu,seats,character,settings][i],!i))
const soloBtn=$('nav').children[1]
soloBtn.hidden=true
function applyAdmin(me){soloBtn.hidden=!me?.admin;soloExtras?.forEach(b=>b.hidden=!me?.admin);badges(mainNav)}
button($('nav'),'<svg viewBox="0 0 24 24"><path d="M4 3H20V14L12 21L4 14Z M9 8H15L12 11L15 14H9"/></svg>3이닝 경기',miniMenu)
button($('nav'),'<svg viewBox="0 0 24 24"><path d="M4 20V12M12 20V4M20 20V8"/></svg>기록 · 리플레이',statsMenu)
button($('nav'),'<svg viewBox="0 0 24 24"><path d="M4 20 13 11M12 4l8 8-3 3-8-8ZM3 21l3-1-2-2Z"/></svg>고스트 스윙',ghostStart)
button($('nav'),'<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0M7 7q5 5 0 10M17 7q-5 5 0 10"/></svg>캐치볼',catchStart)
const soloExtras=[...$('nav').children].slice(-2)
soloExtras.forEach(b=>b.hidden=true)
button($('nav'),'<svg viewBox="0 0 24 24"><path d="M12 3 2 8l10 5 10-5ZM6 10.5V15c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/></svg>튜토리얼',startTutorial)
button($('nav'),'<svg viewBox="0 0 24 24"><path d="M16 11a3 3 0 1 0-8 0M4 20v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1M3 9.5a2.5 2.5 0 0 1 3-2.4M21 9.5a2.5 2.5 0 0 0-3-2.4"/></svg>팀',clubMenu)
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})
if(!document.fullscreenEnabled)$('#full').hidden=true
$('#jump').onclick=()=>fieldAction('Space');$('#act').onclick=action;$('#tutorNext').onclick=tutorialAdvance;$('#tutorEnd').onclick=()=>tutorialStop(true);$('#advance').addEventListener('click',()=>tutorialHit('run'));$('#slide').addEventListener('click',()=>tutorialHit('run'));$('#cheerBtn').onclick=cheerNow;$('#view').onclick=()=>{third=canSpectate()&&!third};$('#pause').onclick=pause
$('#help').onclick=()=>{popup('조작 안내','<p>WASD 이동 · Shift 달리기 · Space 점프<br>마우스 이동 또는 방향키로 둘러보기<br>Z 중앙 고정 · Alt를 누른 동안 커서 사용<br>타석에서 좌클릭 스윙 · 수비 위치에서 좌클릭 송구, 우클릭 캐치 · 주루 중 좌클릭 진루와 정지, 우클릭 슬라이딩<br>배트와 글러브는 위치에 따라 자동으로 바뀌어요(B, C로 직접 변경)<br>트랙패드 두 손가락으로 시점 이동 · V 관람 시점 전환<br>E 착석 / 일어나기 · P 포토 모드</p><p>ABS 투구 · 가운데 9칸 또는 바깥 볼 코스 선택<br>F를 같은 박자로 세 번 눌러 투구하세요<br>노란 원은 목표, 흰 점은 실제 도착점입니다.<br>주루 연습 · Q 리드 / R 도루·진루 / E 귀루 / T 다음 투구<br>싱글 타격 시 자동 수비 · 뜬공과 1루 송구에 주의하세요.<br>R 다음 베이스 진루 / 정지<br>F 슬라이딩 · 우클릭 캐치 · 좌클릭 송구 · K 회수 · 1~4 베이스 송구<br>흰색 타석에서 좌클릭으로 투구 시작 후 다시 눌러 스윙 · 타석 밖에서 우클릭으로 수비 연습 · Q 타구 추적(배트 없을 때)<br>연습을 시작한 뒤 공이 닿기 직전에 같은 버튼을 다시 누르세요. 날아오는 공이나 떨어진 공 근처에서 글러브로 우클릭하면 잡을 수 있어요.</p><p>펜스의 밝은 출입구를 지나 계단을 올라가세요. 타석에서 배팅, 마운드에서 ABS 투구 버튼을 사용하세요. 미니맵의 흰색은 공, 하늘색은 나, 파란색은 수비수, 분홍색은 다른 선수, 주황색은 예상 낙하지점입니다. 모바일에서는 왼쪽 스틱을 끝까지 밀면 달립니다. 오른쪽을 드래그해 시점을 바꿔보세요.</p>');button(article,'경기 규칙',ruleGuide);button(article,'확인',close,true)}
$('#photo').onclick=()=>{if(room)return lobby();mode('photo')};$('#back').onclick=()=>mode('play')
$('#snap').onclick=()=>{renderer.render(scene,cam);let a=document.createElement('a');a.download='Gocheok.png';a.href=renderer.domElement.toDataURL();a.click()}
const guide=$('#keyGuide')
let freeMouse=false,locking=false,pauseOnUnlock=false,unlockEscUntil=0
function locked(){return document.pointerLockElement===hud}
function unlock(){
 // Menus, photo mode and Alt deliberately release the pointer.
 pauseOnUnlock=false
 if(locked())document.exitPointerLock()
}
function lockMouse(){
 if(!playing()||state!=='play'||freeMouse||locked()||locking||!hud.requestPointerLock||!matchMedia('(any-pointer:fine)').matches||navigator.userActivation?.isActive===false)return
 locking=true
 try{hud.requestPointerLock()?.catch(()=>{locking=false})}catch{locking=false}
}
document.addEventListener('pointerlockerror',()=>{locking=false})
document.addEventListener('pointerlockchange',()=>{
 locking=false;steady=steadyMouse()
 const active=locked(),lost=pauseOnUnlock&&!active
 pauseOnUnlock=active
 $('#reticle').hidden=!active
 if(!playing()||state!=='play'||freeMouse){
  if(active)unlock()
  return
 }
 // Some browsers consume Escape and only report the loss of pointer lock.
 if(lost){
  unlockEscUntil=performance.now()+120
  pause()
 }
})
let steady=steadyMouse()
function mouseLook(e){
 const gain=min(.005,max(.0024,3.2/max(640,innerHeight))),[mx,my]=steady(e.movementX||0,e.movementY||0,e.timeStamp)
 lookBy(mx*gain,my*gain*.86)
}
document.addEventListener('mousemove',e=>{
 if(locked()&&playing()&&!freeMouse&&!e.altKey){
  mouseLook(e)
 }
})
function mouseHit(){
 if(watching)return
 if(solo&&state==='play'){soloAct('throw');return}
 if(challenge&&!challenge.bat){trainingKey(challenge.runner?'KeyR':'KeyF');return}
 // On the bases the left button goes or stops, and the right button slides.
 if(state==='play'&&!drill&&!challenge&&canRun()&&(room||runMode)){advance();return}
 if(room){
  if(state==='play'&&!drill&&!runMode&&fieldOK()&&(!inBox()||!['held','pitch'].includes(flight))){smartF();return}
  if(state!=='play'||drill||runMode||!inBox())return
  if(flight==='held'||flight==='pitch')strike()
  return
 }
 if(state!=='play'||drill||runMode||!fieldOK())return
 if(challenge){if(inBox())trainingKey('KeyB');return}
 if(inBox())autoEquip('bat')
 else if(!item)autoEquip('glove')
 if(item==='bat')strike()
 else if(item==='glove'){if(flight==='held')shoot();else tell('우클릭 · 캐치')}
 else tell('B 배트 · C 글러브 장착')
}
// Right click: catch with the glove.
function rightHit(){
 if(watching||state!=='play'||drill)return
 if(solo){soloAct('catch');return}
 if(challenge){if(!challenge.bat&&!challenge.runner)trainingKey('KeyG');return}
 if(!challenge&&canRun()&&(room||runMode)){slideNow();return}
 if(!room&&runMode)return
 if(!inBox())autoEquip('glove')
 glove()
}
document.addEventListener('mousedown',e=>{
 if(locked()&&playing()&&!freeMouse&&!e.altKey){if(e.button===0)mouseHit();else if(e.button===2)rightHit()}
})
function openKeys(){
 if(guide.open){guide.close();return}
 unlock();reset();guide.showModal();guide.scrollTop=0
}
guide.addEventListener('close',()=>{reset();lockMouse()})
$('#keysClose').onclick=openKeys
$('#keysMenu').onclick=openKeys
const mainNav=$('nav')
const quickButtons=root=>Array.from(root.querySelectorAll('button')).filter(b=>!b.closest('[hidden],#aim,#roomList,#mpLogout,#mpProfile,#pfTeams,.clubList,#clColors'))
function badges(root){
 if(root===article&&(modal.hidden||beatStart!==null))return
 quickButtons(root).forEach((b,i)=>{
  if(i<10)b.dataset.hot=String((i+1)%10)
 })
}
badges(mainNav)
new MutationObserver(()=>badges(article)).observe(article,{childList:true,subtree:true})
const shortcuts={KeyM:'duel',KeyJ:'absPitch',KeyT:'returnBox',KeyX:'finish',KeyL:'allSeats',KeyI:'help',BracketLeft:'prevSeat',BracketRight:'nextSeat',KeyP:'photo',KeyV:'view',KeyU:'pause'}
for(const [code,id] of Object.entries(shortcuts)){
 const b=$('#'+id)
 b.title=(b.textContent||b.getAttribute('aria-label')||id)+' · '+(code==='BracketLeft'?'[':code==='BracketRight'?']':code.slice(3))
}
function fire(b){
 if(b&&!b.disabled&&!b.closest('[hidden]')&&b.getClientRects().length)b.click()
}
function menuKeys(e,root,digit){
 const active=document.activeElement
 const items=Array.from(root.querySelectorAll('button,input,select')).filter(b=>!b.disabled&&b.getClientRects().length)
 const index=items.indexOf(active)
 if(e.code==='Tab'){
  e.preventDefault()
  items[index<0?(e.shiftKey?items.length-1:0):(index+(e.shiftKey?-1:1)+items.length)%items.length]?.focus()
  return
 }
 if(index>=0&&active.matches('input,select')){
  if(e.key==='Enter'&&active.matches('input')&&!e.repeat){
   e.preventDefault()
   if(items[index+1]?.matches('input,select'))items[index+1].focus()
   else fire(root.querySelector('button.primary'))
  }
  return
 }
 if(digit!==null){e.preventDefault();fire(quickButtons(root)[(digit+9)%10]);return}
 if(e.code.startsWith('Arrow')){
  e.preventDefault()
  const step=(e.code==='ArrowLeft'||e.code==='ArrowUp'?-1:1)*(root===mainNav&&['ArrowUp','ArrowDown'].includes(e.code)?2:1)
  items[index<0?0:(index+step+items.length)%items.length]?.focus()
 }else if(e.key==='Enter'||e.code==='Space'){
  e.preventDefault()
  if(index>=0)fire(active)
  else if(root===mainNav)start()
  else if(items[0]?.matches('input,select'))items[0].focus()
  else fire(root.querySelector('button.primary')||items[0])
 }
}
onkeydown=e=>{
 if(e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.defaultPrevented)return
 const k=e.code,digit=/^(Digit|Numpad)\d$/.test(k)?Number(k.slice(-1)):null
 if(e.repeat&&!k.startsWith('Arrow')&&!e.target.matches?.('input,select')){e.preventDefault();return}
 if(k==='Slash'&&!e.target.matches?.('input,select')){e.preventDefault();openKeys();return}
 if(guide.open)return
 if(k==='Escape'&&performance.now()<unlockEscUntil){e.preventDefault();return}
 if(k==='KeyY'&&!e.target.matches?.('input,select')){e.preventDefault();if(document.fullscreenEnabled)$('#full').click();return}
 if(!modal.hidden){
  if(k==='Escape'){e.preventDefault();if(room?.rev<0)fire(article.querySelector('button'));else close();return}
  if(beatStart!==null){
  if(k==='KeyE'&&room){e.preventDefault();if(!e.repeat)holdAct();return}
  if(k==='KeyD'&&room){e.preventDefault();selectAim(PLUNK);return}
   if(k==='KeyH'){const sel=$('#pitchKind');sel.selectedIndex=(sel.selectedIndex+1)%3;return}
   if(e.target.matches?.('select')&&k.startsWith('Arrow'))return
   const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5}[k]
   if(step){e.preventDefault();if(choice===PLUNK)return selectAim(12);if(abs(step)===5||floor(choice/5)===floor((choice+step)/5))selectAim(max(0,min(24,choice+step)));return}
   if(k==='KeyF'||k==='Space'||k==='Enter'||k==='NumpadEnter'){e.preventDefault();releasePitch();return}
   if(digit){e.preventDefault();selectAim(inner[digit-1])}
   return
  }
  if($('#roomsPanel')){
   const id={KeyN:'createRoom',KeyJ:'privateJoin',KeyR:'reloadRooms'}[k]
   if(id){fire($('#'+id));return}
  }
  menuKeys(e,article,digit);return
 }
 if(state==='menu'){menuKeys(e,mainNav,digit);return}
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 if(state==='photo'){
  if(k==='KeyP'||k==='Escape')mode('play')
  if(k==='Enter'||k==='NumpadEnter'||k==='KeyK'){e.preventDefault();$('#snap').click()}
  return
 }
 if(k==='AltLeft'||k==='AltRight'){e.preventDefault();freeMouse=true;unlock();return}
 if(k==='KeyZ'){freeMouse=false;lockMouse();return}
 if(['KeyW','KeyA','KeyS','KeyD','KeyB','KeyG'].includes(k))lockMouse()
 if(k==='Escape'||k==='KeyU'){pause();return}
 if(watching){if(k==='KeyM')watchMenu();return}
 if(k==='KeyQ'&&!drill&&canFlip()){batFlip();return}
 if(k==='KeyQ'&&!drill&&!challenge&&!solo){trackBall=!trackBall;tell(trackBall?'공 추적 켜짐':'공 추적 꺼짐');return}
 if(k==='ShiftLeft'||k==='ShiftRight'){
  const now=performance.now()
  if(now-lastShift<330){sprint=!sprint;tell(sprint?'전력 질주 고정':'전력 질주 해제');lastShift=-1000}
  else lastShift=now
 }
 if(digit>=1&&digit<=4){sendBase(digit-1);return}
 if(challenge){
  keys[k]=true;trainingKey(k)
  return
 }
 if(drill){
  if(k==='KeyX'){fire($('#exitRun'));return}
  if(['KeyR','KeyE','KeyQ','KeyT','KeyC','KeyB','KeyG','KeyF','Space','KeyJ'].includes(k)){runnerInput(k);return}
 }
 if(shortcuts[k]){fire($('#'+shortcuts[k]));return}
 if(k==='KeyO'){ruleGuide();return}
 keys[k]=true
 ;({KeyH:toggleLoft,KeyR:advance,KeyC:()=>cheerZone()?cheerNow():room?fieldAction('KeyC'):equip('glove'),KeyF:()=>room||solo?smartF():fieldAction('KeyC'),KeyK:()=>{if(!room&&!runMode&&!practicing&&flight!=='pitch')collect()},KeyB:()=>room?strike():equip('bat'),KeyG:glove,Space:()=>fieldAction('Space'),KeyE:()=>holdPhase(room)?holdAct():action()})[k]?.()
}
onkeyup=e=>{
 if(e.code==='Escape')unlockEscUntil=0
 delete keys[e.code]
 if(e.code==='AltLeft'||e.code==='AltRight'){freeMouse=false;lockMouse()}
}
onblur=interrupt
let combined=true,sessionKey='',challenge=null,requestSeq=0
function playerLabel(row){
 return validNickname(row.nickname)?row.nickname:'선수 '+row.player
}
// Multiplayer accounts: GL Account proves who you are, the service keeps its own session and profile.
// Login starts only from the button, never automatically, even when GL Account is already signed in.
let glUser=null
function logoutGame(){
 sessionKey=soloName='';soloLast=null;++requestSeq;close()
}
function glLogin(note){
 popup('멀티플레이 로그인','<b class="gold">GL Account로 로그인하세요</b><p>멀티플레이는 GL Account 계정과 프로필로 입장해요. GL에 이미 로그인되어 있어도 이 버튼을 눌러야 로그인돼요.</p><b id="err"></b>')
 if(note)$('#err').textContent=note
 button(article,'GL Account로 로그인',()=>{location.href='/auth/login'},true)
 button(article,'뒤로',close)
}
function expireLogin(){
 glUser=null;applyAdmin(null);glLogin('로그인이 만료되었어요. 다시 로그인해 주세요.')
}
async function checkLogin(){
 const seq=++requestSeq
 popup('멀티플레이','계정을 확인하는 중…')
 try{
  const res=await fetch('/api/me',{cache:'no-store',signal:AbortSignal.timeout(8000)})
  if(seq!==requestSeq||modal.hidden)return
  if(res.status===401){glUser=null;applyAdmin(null);return glLogin()}
  if(!res.ok)throw Error()
  glUser=await res.json();applyAdmin(glUser)
  glUser.profile?showRooms():profileForm(true)
 }catch{
  if(seq!==requestSeq||modal.hidden)return
  popup('연결 실패','계정 확인에 실패했어요. 잠시 후 다시 시도해 주세요.')
  button(article,'다시 시도',checkLogin,true);button(article,'뒤로',close)
 }
}
// ---- Teams: found a team, join with an invite code, manage the roster ----
const CLUB_MAX=15
async function clubCall(body){
 const res=await fetch('/api/club',{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:undefined,body:body&&JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(8000)})
 if(res.status===401){expireLogin();return null}
 return {status:res.status,...await res.json().catch(()=>({}))}
}
async function clubMenu(){
 const seq=++requestSeq
 popup('팀','계정을 확인하는 중…')
 try{
  const me=await fetch('/api/me',{cache:'no-store',signal:AbortSignal.timeout(8000)})
  if(seq!==requestSeq||modal.hidden)return
  if(me.status===401){glUser=null;applyAdmin(null);return glLogin()}
  if(!me.ok)throw Error()
  glUser=await me.json();applyAdmin(glUser)
  if(!glUser.profile)return profileForm(true)
  const d=await clubCall()
  if(seq!==requestSeq||modal.hidden||!d)return
  if(d.status!==200)throw Error()
  clubShow(d)
 }catch{
  if(seq!==requestSeq||modal.hidden)return
  popup('연결 실패','팀 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
  button(article,'다시 시도',clubMenu,true);button(article,'뒤로',close)
 }
}
function clubShow(d){
 const c=d.club
 if(!c){
  popup('팀','<p>소속된 팀이 없어요. 팀을 만들거나 초대 코드로 가입하세요.</p><p class="note">한 계정은 한 팀에만 속할 수 있어요. 팀은 최대 '+CLUB_MAX+'명까지예요.</p>')
  button(article,'팀 창단',clubCreate,true);button(article,'초대 코드로 가입',clubJoin);button(article,'뒤로',close)
  return
 }
 popup('팀','<div class="club"><i></i><b></b><small></small></div><div class="clubList"></div><p class="note">팀 대결은 준비 중이에요. 지금은 팀을 꾸리고 선수를 모을 수 있어요.</p><b id="err"></b>')
 const head=article.querySelector('.club');head.firstChild.style.background=TEAMS[c.color]?.[1]||'#888';head.children[1].textContent=c.name;head.children[2].textContent=c.members.length+' / '+CLUB_MAX+'명'
 const list=article.querySelector('.clubList')
 for(const m of c.members){
  const row=document.createElement('div'),label=document.createElement('span');row.className='row'
  label.textContent='#'+m.number+'　'+m.nickname+(m.captain?'　주장':'')+(m.me?'　(나)':'')
  row.append(label)
  if(c.captain&&!m.me){
   const kick=document.createElement('button');kick.type='button';kick.textContent='내보내기'
   kick.onclick=()=>clubAct({op:'kick',nickname:m.nickname},kick)
   row.append(kick)
  }
  list.append(row)
 }
 button(article,'초대 코드 '+c.invite+' 복사',async e=>{
  try{await navigator.clipboard.writeText(c.invite);e.currentTarget.textContent='복사했어요'}catch{e.currentTarget.textContent='코드: '+c.invite}
 },true)
 button(article,'팀 나가기',()=>clubConfirm('팀 나가기',c.captain&&c.members.length>1?'주장이 가장 오래된 팀원에게 넘어가요.':'마지막 팀원이 나가면 팀이 사라져요.','팀 나가기',{op:'leave'},c))
 if(c.captain)button(article,'팀 해체',()=>clubConfirm('팀 해체','팀과 명단이 모두 삭제되고 복구할 수 없어요.','팀 해체',{op:'disband'},c))
 button(article,'닫기',close)
}
async function clubAct(body,btn){
 if(btn)btn.disabled=true
 try{
  const d=await clubCall(body)
  if(!d||modal.hidden)return
  if(d.status===200)return clubShow(d)
  const why={name:'이미 사용 중인 팀 이름이에요.',invite:'초대 코드를 찾지 못했어요.',full:'팀이 가득 찼어요.',member:'이미 팀에 속해 있어요.'}[d.why]||'처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
  if(btn)btn.disabled=false
  const err=$('#err');if(err)err.textContent=why
 }catch{
  if(modal.hidden)return
  if(btn)btn.disabled=false
  const err=$('#err');if(err)err.textContent='연결에 실패했어요. 잠시 후 다시 시도해 주세요.'
 }
}
function clubConfirm(title,text,label,body,c){
 popup(title,'<p></p>');article.querySelector('p').textContent=text
 button(article,'취소',()=>clubShow({club:c}),true)
 button(article,label,e=>clubAct(body,e.currentTarget))
}
function clubCreate(){
 const pick={color:glUser?.profile?.team||'red'}
 popup('팀 창단','<label>팀 이름<input id="clName" maxlength="12" autocomplete="off" placeholder="예) 고척 이글스"></label><b>팀 컬러</b><div id="clColors" class="swatches"></div><p class="note">이름은 한글·영문·숫자 2~12자이고 다른 팀과 겹칠 수 없어요. 창단하면 주장이 돼요.</p><b id="err"></b>')
 const draw=()=>{for(const b of $('#clColors').children)b.setAttribute('aria-pressed',String(b.dataset.team===pick.color))}
 for(const [id,[name,hex]] of Object.entries(TEAMS)){
  const b=document.createElement('button');b.type='button';b.dataset.team=id;b.title=name;b.setAttribute('aria-label',name);b.style.background=hex
  b.onclick=()=>{pick.color=id;draw()};$('#clColors').append(b)
 }
 draw()
 button(article,'창단하기',e=>{
  const name=$('#clName').value.normalize().trim().replace(/\s+/g,' ')
  if(!/^[가-힣A-Za-z0-9 ]{2,12}$/u.test(name)||!/[가-힣A-Za-z]/u.test(name))return $('#err').textContent='팀 이름은 한글·영문을 포함한 2~12자(숫자와 공백 가능)로 입력하세요.'
  clubAct({op:'create',name,color:pick.color},e.currentTarget)
 },true)
 button(article,'취소',clubMenu)
}
function clubJoin(){
 popup('초대 코드로 가입','<label>초대 코드<input id="clCode" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="8자리"></label><b id="err"></b>')
 button(article,'가입하기',e=>{
  const invite=$('#clCode').value.trim().toUpperCase()
  if(!/^[A-Z0-9]{8}$/.test(invite))return $('#err').textContent='초대 코드 8자리를 입력하세요.'
  clubAct({op:'join',invite},e.currentTarget)
 },true)
 button(article,'취소',clubMenu)
}
function jerseyPreview(hex,number){
 const ink=lightOn(hex)?'#1b1b1f':'#ffffff'
 return '<svg viewBox="0 0 120 110" role="img" aria-label="유니폼 미리보기"><path d="M38 6L6 22 16 48 30 42V104H90V42L104 48 114 22 82 6Q60 30 38 6Z" fill="'+hex+'" stroke="#00000055" stroke-width="2"/><text x="60" y="78" text-anchor="middle" font-family="Arial" font-weight="900" font-size="46" fill="'+ink+'">'+number+'</text></svg>'
}
function profileForm(isNew){
 const have=glUser.profile,pick={team:have?.team||'red'}
 popup(isNew?'프로필 만들기':'프로필','<div class="profile"><div id="jersey"></div><div><label>닉네임<input id="pfName" maxlength="10" autocomplete="off" placeholder="예) 고척히어로"></label><label>등번호<input id="pfNum" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="0~99"></label></div></div><b>팀 컬러</b><div id="pfTeams" class="swatches"></div><p class="note">닉네임과 등번호, 팀 컬러가 다른 선수에게 보이고 유니폼에 반영돼요. 닉네임은 한글·영문을 포함한 1~10자이고 다른 사람과 겹칠 수 없어요.</p><b id="err"></b>')
 $('#pfName').value=have?.nickname||(validNickname(cfg.name)?cfg.name:'')
 $('#pfNum').value=have?String(have.number):/^\d{1,2}$/.test(cfg.num)?cfg.num:''
 const draw=()=>{
  $('#jersey').innerHTML=jerseyPreview(TEAMS[pick.team][1],$('#pfNum').value.replace(/\D/g,'').slice(0,2)||'0')
  for(const b of $('#pfTeams').children)b.setAttribute('aria-pressed',String(b.dataset.team===pick.team))
 }
 for(const [id,[name,hex]] of Object.entries(TEAMS)){
  const b=document.createElement('button')
  b.type='button';b.dataset.team=id;b.title=name;b.setAttribute('aria-label',name+' 팀');b.style.background=hex
  b.onclick=()=>{pick.team=id;draw()}
  $('#pfTeams').append(b)
 }
 $('#pfNum').oninput=draw;draw()
 button(article,isNew?'가입하기':'저장',async e=>{
  const nickname=$('#pfName').value.normalize().trim(),num=$('#pfNum').value.trim()
  if(!validNickname(nickname))return $('#err').textContent='닉네임은 한글·영문을 포함한 1~10자로 입력하세요. 숫자 5자리는 연속으로 쓸 수 없어요.'
  if(!/^\d{1,2}$/.test(num))return $('#err').textContent='등번호는 0~99 사이 숫자로 입력하세요.'
  e.currentTarget.disabled=true
  try{
   const res=await fetch('/api/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({nickname,number:num,team:pick.team}),signal:AbortSignal.timeout(8000)})
   if(modal.hidden)return
   if(res.status===401)return expireLogin()
   if(res.status===409){e.currentTarget.disabled=false;return $('#err').textContent='이미 사용 중인 닉네임이에요.'}
   if(!res.ok)throw Error()
   glUser.profile=await res.json();showRooms()
  }catch{
   if(modal.hidden)return
   e.currentTarget.disabled=false;$('#err').textContent='저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
 },true)
 button(article,'취소',isNew?close:showRooms)
 if(!isNew)button(article,'탈퇴하기',leaveService)
}
function leaveService(){
 popup('탈퇴하기','프로필(닉네임·등번호·팀 컬러)과 이 서비스의 로그인 정보가 삭제되고 복구할 수 없어요. GL Account와 솔로 랭킹 기록은 그대로예요.')
 button(article,'취소',()=>profileForm(false),true)
 button(article,'탈퇴하기',async e=>{
  e.currentTarget.disabled=true
  try{
   const res=await fetch('/api/profile/delete',{method:'POST',headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(8000)})
   if(modal.hidden)return
   if(!res.ok&&res.status!==401)throw Error()
   glUser=null;applyAdmin(null);dressLocal(null)
   popup('탈퇴했어요','프로필과 로그인 정보를 삭제했어요. 다시 이용하려면 새로 가입해 주세요.');button(article,'확인',close,true)
  }catch{
   if(modal.hidden)return
   popup('탈퇴하지 못했어요','잠시 후 다시 시도해 주세요.');button(article,'다시 시도',leaveService,true);button(article,'취소',()=>profileForm(false))
  }
 })
}
async function logoutMulti(){
 glUser=null;applyAdmin(null)
 close()
 fetch('/api/logout',{method:'POST',headers:{'content-type':'application/json'},body:'{}',keepalive:true}).catch(()=>{})
}
// ---- Solo game, run at a school event: one device, one student after another ----
// A finished game is kept on this device first and sent afterwards, so a dropped connection never loses a record.
let soloName='',soloLast=null,soloNote='',syncing=null
const stored=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage[k]||'null');localStorage[k]=JSON.stringify(v)}catch{}return v??null}
let queueCopy=[]
const queue=()=>stored('gocheokQueue')||queueCopy
const setQueue=list=>{queueCopy=list;stored('gocheokQueue',list)}
const soloBoards=stored('gocheokBoards')||{},known={}
const boardKind=(both=combined)=>both?'total':'bat'
const gameScore=g=>g.combined?totalParts(g.swings).reduce((a,b)=>a+b):g.swings.reduce((a,n)=>a+hitPoints(n),0)
async function soloPost(body){
 const res=await fetch('/api/solo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)})
 if(!res.ok)throw Object.assign(Error('solo'),{status:res.status})
 const d=await res.json(),kind=boardKind(body.combined)
 soloBoards[kind]=d.rows;stored('gocheokBoards',soloBoards)
 if(body.key)known[body.key]={player:d.player,...known[body.key],[kind]:{best:d.best,rank:d.rank}}
 return d
}
const why=e=>e.status===401||e.status===403?'관리자 로그인이 풀렸어요. 기록은 이 기기에 보관돼요.':'인터넷 연결이 안 돼요. 기록은 이 기기에 보관하고, 연결되면 저장해요. 다음 사람도 그대로 할 수 있어요.'
// Send what is waiting. Returns the error that stopped it, or null once everything is saved.
function syncSolo(){
 return syncing??=(async()=>{
  // Yield first: with nothing to send this would finish before `syncing` is even set, and stay set.
  await null
  try{
   for(const g of queue().filter(g=>!g.bad)){
    try{
     await soloPost({op:'record',key:g.key,nickname:g.nickname,combined:g.combined,swings:g.swings,at:g.at})
     setQueue(queue().filter(q=>q.id!==g.id))
    }catch(e){
     if(e.status!==400)return e
     setQueue(queue().map(q=>q.id===g.id?{...q,bad:true}:q))
    }
   }
   return null
  }finally{syncing=null}
 })()
}
// The ranking with the games that are still waiting on this device mixed in.
function soloRows(both){
 const rows=(soloBoards[boardKind(both)]||[]).map(r=>({...r}))
 for(const g of queue())if(g.combined===both){
  const id=known[g.key]?.player||'#'+g.key.slice(0,7),best=gameScore(g),row=rows.find(r=>r.player===id)
  if(!row)rows.push({player:id,nickname:g.nickname,best})
  else if(best>row.best)row.best=best
 }
 return rows.sort((a,b)=>b.best-a.best).slice(0,20)
}
const myRow=row=>row.player===known[sessionKey]?.player||row.player==='#'+sessionKey.slice(0,7)
const places=rows=>rows.map(r=>1+rows.filter(o=>o.best>r.best).length)
function loginSolo(){sessionKey&&soloLast?soloHome():loginPlayer()}
function nextPlayer(){sessionKey=soloName='';soloLast=null;soloNote='';loginPlayer()}
function loginPlayer(){
 ++requestSeq
 popup('솔로 게임','<b class="gold">'+(combined?'종합 챌린지 · 타격 5 / 주루 3 / 수비 2':'10구 타격 챌린지')+'</b><p>학번과 이름을 입력하면 짧은 튜토리얼 뒤에 바로 시작해요.</p><label>학번<input autocomplete="off" id="student" inputmode="numeric" maxlength="5" placeholder="숫자 5자리"></label><br><br><label>이름<input id="studentName" autocomplete="off" maxlength="24" placeholder="이름 입력"></label><p class="note">입력한 이름이 랭킹에 표시돼요. 학번은 저장하지 않아요. 같은 기기에서 해야 같은 사람으로 기록돼요.</p><b id="err"></b>')
 const enter=async()=>{
  const num=$('#student').value,name=$('#studentName').value.normalize().trim().replace(/\s+/g,'')
  if(!/^\d{5}$/.test(num)||!/^\p{L}{1,24}$/u.test(name))return $('#err').textContent='학번 5자리와 이름을 확인하세요.'
  // The ranking shows the name itself, cut to the length the board holds.
  const nickname=[...name].slice(0,10).join('')
  if(!validNickname(nickname))return $('#err').textContent='이름은 한글이나 영문으로 입력하세요.'
  try{
   const device=localStorage.gocheokDevice ||= crypto.randomUUID()
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(device+'|'+num+'|'+name))
   if(modal.hidden||!$('#student'))return
   sessionKey=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
   soloName=nickname;soloLast=null;++requestSeq
   soloTutorial()
  }catch{sessionKey='';$('#err').textContent='브라우저 저장 공간을 허용해 주세요.'}
 }
 $('#student').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#studentName').focus()}}
 $('#studentName').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!e.repeat)enter()}}
 button(article,'도전 시작',enter,true)
 button(article,combined?'10구 타격으로 바꾸기':'종합 챌린지로 바꾸기',()=>{const typed=[$('#student').value,$('#studentName').value];combined=!combined;loginPlayer();[$('#student').value,$('#studentName').value]=typed})
 button(article,'순위 화면',()=>openBoard())
 button(article,'뒤로',close)
 $('#student').focus()
}
// Before the game, one try at each kind of play with nothing counted. A miss gets one more try. It can be skipped.
const tapOr=(touch,key)=>mobile?touch:key
const LESSONS=[
 {n:1,t:'타격',m:()=>'공이 홈플레이트에 올 때 <b class="gold">'+tapOr('스윙 버튼','좌클릭')+'</b>으로 치세요. 화면에 <b class="gold">지금 스윙!</b>이 뜨는 순간이 좋아요.'},
 {n:6,t:'주루',m:()=>'<b class="gold">지금 출발</b>이 뜨면 <b class="gold">'+tapOr('출발 버튼','좌클릭 또는 R')+'</b>을 누르세요. 달리기는 자동이에요. 베이스 앞에서 <b class="gold">'+tapOr('슬라이딩 버튼','C 키')+'</b>로 미끄러지면 더 빨라요.'},
 {n:9,t:'수비 · 땅볼',m:()=>'<b class="gold">'+tapOr('왼쪽 스틱','A와 D')+'</b>로 노란 원까지 가서 <b class="gold">지금 캐치!</b>가 뜨면 <b class="gold">'+tapOr('캐치 버튼','좌클릭')+'</b>으로 잡으세요. 잡은 뒤 <b class="gold">'+tapOr('1루 송구 버튼','좌클릭')+'</b>을 한 번 더 누르면 1루로 던져요.'},
 {n:10,t:'수비 · 뜬공',m:()=>'똑같이 노란 원으로 가서 <b class="gold">지금 캐치!</b>가 뜨면 <b class="gold">'+tapOr('캐치 버튼','좌클릭')+'</b>으로 잡으세요. 뜬공은 던지지 않아도 돼요.'}
]
const lessons=()=>combined?LESSONS:LESSONS.slice(0,1)
const startSolo=()=>beginChallenge(combined?'종합':'bat')
function soloTutorial(i=0){
 const list=lessons(),l=list[i]
 // The last lesson leads straight into the real game.
 if(!l){startSolo();tell('이제부터 점수가 기록돼요',2.4);return}
 popup('튜토리얼 '+(i+1)+' / '+list.length+' · '+l.t,'<p>'+l.m()+'</p><p class="note">연습이라 점수에 들어가지 않아요.</p>')
 button(article,'연습해 보기',()=>practise(i),true)
 button(article,'건너뛰고 바로 도전',startSolo)
}
function practise(i){
 beginChallenge('종합',{i,title:lessons()[i].t,tries:0})
}
function lessonDone(c){
 const l=c.lesson
 if(!c.score&&++l.tries<2){c.n--;nextBall();tell('한 번 더 해 볼게요',1.6);return}
 soloTutorial(l.i+1)
}
function finishSolo(swings){
 const g={id:crypto.randomUUID(),key:sessionKey,nickname:soloName,combined,swings,at:Date.now()}
 setQueue([...queue(),g]);soloLast=g
 soloHome()
}
// Shown at once from what the device knows, then again when the server has answered.
async function soloHome(){
 const seq=++requestSeq,key=sessionKey
 soloNote='';drawSolo()
 let error=await syncSolo()
 if(!error)try{await soloPost({op:'login',key,combined,nickname:soloName})}catch(e){error=e}
 if(seq!==requestSeq||modal.hidden)return
 soloNote=error?why(error):'';drawSolo(error)
}
function drawSolo(error){
 const last=soloLast,score=last&&gameScore(last),parts=last&&combined?totalParts(last.swings):null
 const rows=soloRows(combined),at=rows.findIndex(myRow),mine=known[sessionKey]?.[boardKind()]
 const best=at>=0?rows[at].best:mine?.best,rank=at>=0?places(rows)[at]:mine?.rank
 popup('솔로 게임','<div class="record"><small>PLAYER · '+soloName+'</small><h3>'+(last?'이번 경기 '+score+'점'+(combined?' · '+grade(score):''):combined?'종합 챌린지':'10구 타격 챌린지')+'</h3>'+(best!=null?'최고 '+best+'점　·　공동 순위 포함 '+rank+'위':'아직 기록이 없어요')+'</div><p class="note">'+(parts?'타격 '+parts[0]+' / 500　·　주루 '+parts[1]+' / 300　·　수비 '+parts[2]+' / 200':combined?'타격 500점 · 주루 300점 · 수비 200점':'10구 타격')+'</p>'+(soloNote?'<b class="gold" role="status">'+soloNote+'</b>':''))
 button(article,'다음 사람',nextPlayer,true)
 button(article,'순위 화면',()=>openBoard())
 if(error?.status===401||error?.status===403)button(article,'관리자 다시 로그인',()=>glLogin())
 if(best!=null)button(article,'내 랭킹 기록 삭제',()=>{
  popup('내 기록 삭제','최고점 '+best+'점이 랭킹에서 삭제됩니다. 복구할 수 없어요.')
  button(article,'취소',loginSolo,true);button(article,'삭제하기',removeSolo)
 })
 button(article,'메인 화면',logoutGame)
}
async function removeSolo(){
 const seq=++requestSeq,both=combined,key=sessionKey
 popup('솔로 게임','삭제하는 중…')
 let error=null
 try{
  await syncing
  await soloPost({op:'login',key,combined:both,nickname:soloName})
  await soloPost({op:'remove',key,combined:both})
  setQueue(queue().filter(g=>g.key!==key||g.combined!==both));soloLast=null
 }catch(e){error=e}
 if(seq!==requestSeq||modal.hidden)return
 soloNote=error?'삭제하지 못했어요. 인터넷 연결을 확인하고 다시 시도하세요.':'';drawSolo()
}
// ---- Ranking for the big screen: here, or in a second window on a projector (/#board) ----
const boardEl=$('#soloBoard');let boardTimer=0,boardError=null,boardOpen=false,boardBoth=true
function drawBoard(){
 const rows=soloRows(boardBoth).slice(0,10),rank=places(rows),waiting=queue().length
 $('#boardTitle').textContent=boardBoth?'종합 챌린지 순위':'10구 타격 순위'
 $('#boardRows').innerHTML=rows.map((r,i)=>'<li'+(rank[i]===1?' class="first"':'')+'><b>'+rank[i]+'</b><span>'+playerLabel(r)+'</span><strong>'+r.best+'</strong></li>').join('')||'<li class="none">첫 기록에 도전하세요</li>'
 $('#boardNote').textContent=waiting?'저장 대기 '+waiting+'건':boardError?'연결이 끊겨 마지막 순위를 보여 주고 있어요':''
}
async function refreshBoard(){
 clearTimeout(boardTimer)
 boardError=await syncSolo()
 const both=boardBoth
 if(!boardError)try{await soloPost({op:'board',combined:both})}catch(e){boardError=e}
 if(!boardOpen)return
 drawBoard();clearTimeout(boardTimer);boardTimer=setTimeout(refreshBoard,5000)
}
function openBoard(){unlock();boardOpen=true;boardBoth=combined;boardEl.hidden=false;drawBoard();refreshBoard();$('#boardClose').focus()}
function closeBoard(){clearTimeout(boardTimer);boardOpen=false;boardEl.hidden=true;if(location.hash==='#board')history.replaceState(null,'','/')}
$('#boardClose').onclick=closeBoard
$('#boardMode').onclick=()=>{boardBoth=!boardBoth;drawBoard();refreshBoard()}
$('#boardWindow').onclick=()=>window.open('/#board','btourBoard','popup,width=1280,height=720')
window.addEventListener('keydown',e=>{if(!boardOpen)return;e.stopImmediatePropagation();if(e.code==='Escape'){e.preventDefault();closeBoard()}},true)
// Another window of this browser may have finished a game.
window.addEventListener('storage',e=>{if((e.key==='gocheokQueue'||e.key==='gocheokBoards')&&boardOpen){Object.assign(soloBoards,stored('gocheokBoards'));drawBoard()}})
window.addEventListener('online',()=>{if(queue().length)syncSolo()})
setInterval(()=>{if(queue().some(g=>!g.bad)&&!soloBtn.hidden)syncSolo()},20000)
function grade(s){return s>=900?'S':s>=800?'A':s>=700?'B':s>=600?'C':s>=500?'D':'F'}
let watching=null
function watchGame(code){
 const w=watching={code,rev:-1,key:crypto.randomUUID().replaceAll('-','')}
 start();x=0;z=59;y=5;pitch=-.19;yaw=0;hud.className='watch'
 function show(d){
  rivals.forEach((m,i)=>{
   const pl=d.players[i]
   const visible=!!(pl?.p.length>=4&&pl.active)
   if(visible)samplePeer(m,pl,!m.visible)
   if(pl)dress(m,pl)
   if(i<2||pl)m.visible=visible
  })
 }
 function open(){
  if(watching!==w)return
  const ws=w.sock=new WebSocket(wsURL({code,k:w.key,op:'watch'}),['gl-v1'])
  let opened=false
  ws.onopen=()=>{opened=true;w.error=false;w.failures=0}
  ws.onmessage=e=>{
   if(watching!==w||w.sock!==ws)return
   const m=JSON.parse(e.data)
   if(m.t==='p'){
    const pl=w.players?.[m.i]
    if(!pl)return
    pl.p=m.p;pl.t=m.s
    const model=rivals[m.i]
    if(pl.active&&m.p.length>=4){samplePeer(model,pl,!model.visible);model.visible=true}
    return
   }
   if(m.t!=='s')return
   const d={...m,elapsed:max(0,(m.serverTime-m.changed)/1000)}
   show(d)
   if(w.rev!==d.rev){
    collect()
    if(d.phase==='hit'){flight='hit';bp.fromArray(d.event);vel.fromArray(d.event,3)}
    if(d.phase==='pitch'){
     flight='pitch';wait=max(0,d.event[5]-d.elapsed);bp.set(0,1.85,32.6)
     const len=pitchLength(d.event[6]);vel.set(d.event[0]/len,(d.event[1]-1.85)/len+4.905*len,18.2/len)
    }
    const t=d.phase==='pitch'?max(0,d.elapsed-d.event[5]):d.elapsed
    if(flight!=='held'){bp.addScaledVector(vel,t);bp.y-=4.905*t*t;vel.y-=9.81*t}
   }
   Object.assign(w,d);w.error=false
  }
  ws.onclose=e=>{
   if(watching!==w||w.sock!==ws)return
   if(e.code===4401){stopWatch();return expireLogin()}
   if(e.code===4404||e.code===4410||e.code===4400){stopWatch();return}
   w.error=true;w.failures=(w.failures||0)+1
   if(!opened)fetch('/api/rooms',{cache:'no-store'}).then(res=>{if(res.status===401&&watching===w){stopWatch();expireLogin()}}).catch(()=>{})
   w.timer=setTimeout(open,min(1500,200*2**min(3,w.failures-1)))
  }
  // Keep the connection warm through idle proxies.
  clearInterval(w.pinger)
  w.pinger=setInterval(()=>{if(ws.readyState===1)ws.send(JSON.stringify({t:'k',c:0}))},15000)
 }
 open()
}
function stopWatch(){
 clearTimeout(watching?.timer);clearInterval(watching?.pinger);const ws=watching?.sock;watching=null;ws?.close(1000);hud.className=''
 rivals.forEach(m=>m.visible=false);mode('menu');showRooms()
}
function watchStep(dt){
 smoothPeers(dt)
 const w=watching
 raceRunners(w,dt)
 if(wait>0)wait-=dt
 else if(flight!=='held'){
  bp.addScaledVector(vel,dt);vel.y-=9.81*dt
  if(bp.y<.1){bp.y=.1;vel.y=abs(vel.y)*.42;vel.x*=.68;vel.z*=.68}
  if(hypot(bp.x,bp.z)>74||bp.z>53)collect()
 }
 ball.visible=flight!=='held'
 player.visible=shadow.visible=zone.visible=beacon.visible=bat.visible=mitt.visible=false
 cam.position.set(x,y,z);cam.rotation.set(pitch,yaw,0,'YXZ')
 $('#hint').hidden=$('#compare').hidden=$('#sports').hidden=$('#safe').hidden=true
 $('#status').hidden=false
 hudText($('#zone'),'관전 · '+w.code+(w.players?.[1]?.nickname?' · 타자 '+w.players[1].nickname:''))
 hudText($('#status'),w.error?'다시 연결 중':(w.hr?'홈런!':({hit:'타구',pitch:'투구',out:'아웃',end:'주루 종료',duelEnd:'주루 종료',duelDone:'주루 레이스 종료'})[w.phase]||'경기 대기')+'　·　U 관전 메뉴')
}
function watchMenu(){
 popup('관전 중')
 button(article,'계속 보기',close,true)
 for(const [label,X,Y,Z] of [['포수 뒤',0,5,59],['1루 관중석',40,12,38],['3루 관중석',-40,12,38],['중앙 외야',0,12,-66]]){
  button(article,label,()=>{x=X;y=Y;z=Z;yaw=atan2(X,Z-20);pitch=-.22;close()})
 }
 button(article,'관전 종료',stopWatch)
}
let historyStats={games:0,wins:0,hits:0,hr:0,top:0},latestHit=null
try{Object.assign(historyStats,JSON.parse(localStorage.domeStats||'{}'))}catch{}
function saveStats(){try{localStorage.domeStats=JSON.stringify(historyStats)}catch{}}
function statsMenu(){
 const s=historyStats
 popup('기기 통산 기록','<div class="record"><small>3이닝 경기</small><h3>'+s.games+'경기 · '+s.wins+'승</h3>솔로·3이닝　'+s.hits+'안타 · '+s.hr+'홈런<br>최고 타구 속도 '+s.top+' km/h</div>')
 if(latestHit)button(article,'최근 타구 궤적 다시 보기',replayHit,true)
 button(article,'뒤로',close)
}
function replayHit(){
 const h=latestHit
 popup('타구 궤적 리플레이','<canvas id="replay" width="640" height="440"></canvas><p class="note">'+h.report+'<br>첫 착지 또는 펜스까지의 예상 궤적입니다.</p>')
 button(article,'다시 보기',replayHit);button(article,'닫기',close)
 const canvas=$('#replay'),g=canvas.getContext('2d'),startAt=performance.now()
 function draw(now){
  if(!canvas.isConnected||modal.hidden)return
  let t=min(h.duration,(now-startAt)*.001)
  g.fillStyle='#132e29';g.fillRect(0,0,640,440)
  g.strokeStyle='#a6ccac';g.lineWidth=3;g.beginPath();g.moveTo(320,406);g.lineTo(99,185);g.quadraticCurveTo(320,-57,541,185);g.closePath();g.stroke()
  const point=t=>[320+h.v[0]*t*3,406+h.v[2]*t*3-2*(h.v[1]*t-4.905*t*t)]
  g.strokeStyle='#ffc95b';g.beginPath()
  for(let i=0;i<=80;i++)g.lineTo(...point(t*i/80))
  g.stroke();g.fillStyle='white';g.beginPath();g.arc(...point(t),8,0,tau);g.fill()
  if(t<h.duration)requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
const pitchLength=kind=>[1.08,1.28,.92][kind]||1.08

function miniMenu(){
 popup('3이닝 경기','<div class="record">원정 AI　vs　홈 GodLights</div><p>초에는 수비, 말에는 타격합니다. 3아웃이면 공수 교대, 3회 동점은 무승부입니다.</p><p class="note">땅볼은 F 포구 후 F로 1루 송구하세요. 1루 주자가 있으면 2로 병살을 시도할 수 있어요. 뜬공은 잡으면 아웃입니다. 타격은 좌클릭 또는 B, 주자는 안타 종류에 따라 자동 진루합니다.</p>')
 button(article,'플레이볼',()=>beginChallenge('경기'),true)
 button(article,'뒤로',close)
}
function matchLine(m){
 return m.inning+'회'+(m.home?'말':'초')+'　AI '+m.runs[0]+' : '+m.runs[1]+' 홈　'+m.outs+'O '+m.strikes+'S '+[2,3,1].map(b=>m.bags.includes(b)?'◆':'◇').join('')
}
function scorePlay(c,msg,points){
 const m=c.match
 let out=false,steps=0
 if(c.bat){
  if(!points&&++m.strikes<3)return '스트라이크 '+m.strikes
  if(!points)msg='삼진'
  out=points<=10
  steps=({60:1,75:2,90:3,100:4})[points]
 }else{
  out=!!points;steps=c.fly?2:1
  if(!out)msg+=' · AI '+(steps===2?'2루타':'안타')
 }
 m.strikes=0
 if(out){
  m.outs++
  if(c.double){m.outs++;m.bags=m.bags.filter(v=>v!==1);c.double=false}
 }else{
  m.bags=[...m.bags,0].map(v=>v+steps).filter(v=>{
   if(v<4)return true
   m.runs[+m.home]++;m.line[m.inning-1][+m.home]++;return false
  })
 }
 if(m.inning===3&&m.home&&m.runs[1]>m.runs[0])m.over=true
 if(m.outs>=3){
  if(m.inning===3&&(m.home||m.runs[1]>m.runs[0]))m.over=true
  else{
   m.outs=0;m.bags=[]
   if(m.home)m.inning++
   m.home=!m.home;msg+=' · 공수 교대'
  }
 }
 return msg
}
function finishMatch(m){
 historyStats.games++;if(m.runs[1]>m.runs[0])historyStats.wins++;saveStats()
 endChallenge()
 const [a,h]=m.runs
 popup('경기 종료','<div class="record"><small>FINAL　·　3 INNINGS</small><h3>AI '+a+'　:　'+h+' GodLights</h3>'+(a===h?'무승부':h>a?'승리':'패배')+'</div>')
 button(article,'재경기',()=>beginChallenge('경기'),true);button(article,'메인 화면',close)
}
function setMission(c){
 $('#relay').hidden=true
 prepareDefense();flight='defense'
 c.path=bases.slice(c.n===6?0:c.n===7?1:2,c.n===6?2:4)
 c.go=false;c.early=0;c.distance=0;c.release=1.9+Math.random()*1.25
 c.limit=c.n===7?7.6:c.n===8?4.8:4.6
 c.title=['2루 도루','2루에서 홈 쇄도','3루 태그업'][c.n-6]
 ;[x,z]=c.path[0];y=v=0;pitch=-.15
 const [X,Z]=c.path[1];yaw=atan2(x-X,z-Z)
 beacon.visible=true;beacon.position.set(X,.12,Z);beacon.scale.setScalar(1.5)
 // Fielders keep off the runner's line: one standing on the base would have the camera inside him.
 for(const f of defense)for(let i=1;i<c.path.length;i++){
  const [A,B]=c.path[i-1],[C,D]=c.path[i],p=f.m.position,l=hypot(C-A,D-B),X=(C-A)/l,Z=(D-B)/l
  const along=(p.x-A)*X+(p.z-B)*Z,side=(p.x-A)*Z-(p.z-B)*X,gap=2.6-abs(side)
  if(gap>0&&along>-2.6&&along<l+1.5){const k=side<0?-gap:gap;p.x+=Z*k;p.z-=X*k}
 }
 $('#sports').hidden=$('#status').hidden=$('#advance').hidden=$('#slide').hidden=false;hudText($('#slide').firstChild,'슬라이딩');slideKey()
 hudText($('#advance').firstChild,'출발')
 ball.visible=spot.visible=true;bat.visible=mitt.visible=false
 hudText($('#zone'),c.lesson?'튜토리얼 · '+c.lesson.title:c.n+' / 10　'+c.title+'　'+c.score+'점')
}
function missionInput(c,k){
 if(k==='KeyR'&&!c.go){
  // Leaving early is not an out; the runner is only held back for a moment.
  if(c.t<c.release){if(!c.early){c.early=.4;tell('아직이에요. 신호가 나오면 출발하세요',1)}}
  else if(!c.early)c.go=true
 }
 if(k==='KeyC'&&c.go&&!c.dive&&c.remaining<6)c.dive=.55
}
function missionStep(c,dt,done){
 const t=c.t+=dt,left=t-c.release
 c.early=max(0,c.early-dt)
 const length=Math.hypot(19.4,19.4),end=length*(c.path.length-1)
 if(c.go)c.distance=min(end,c.distance+dt*(c.dive>0?12.5:9.55))
 c.remaining=end-c.distance
 const j=min(c.path.length-2,floor(c.distance/length)),u=c.distance/length-j
 const [a,b]=c.path[j],[X,Z]=c.path[j+1]
 x=a+(X-a)*u;z=b+(Z-b)*u
 if(c.leg!==j){c.leg=j;yaw=atan2(a-X,b-Z)}
 beacon.position.set(X,.12,Z)
 const f=max(0,min(1,t/c.release)),p=max(0,min(1,left/c.limit))
 if(c.n===6){
  defense[0].m.children[5].rotation.x=left<0?0:-1.2*max(0,1-left)
  bp.set(0,1.5+sin(p*PI),p<.5?32.6+36.8*p:51-77.6*(p-.5))
 }else if(c.n===7){
  bp.set(20*sin(p*PI),1+8*sin(p*PI),left<0?32.6+18.4*f:51-89*sin(p*PI))
 }else{
  bp.set(-34*(1-p)*(left<0?f:1),1+12*sin(PI*(left<0?f:p)),51-67*(left<0?f:1-p))
 }
 spot.position.set(bp.x,.02,bp.z)
 const cue=['투수 다리 들기','타격','외야수 포구'][c.n-6]
 statusLine=left<0?cue+' 대기 · 신호 후 출발':!c.go?cue+'! 지금 출발 · R':Math.ceil(c.remaining)+' m · '+(c.limit-left).toFixed(1)+'초 남음'
 $('#status').className=left>=0&&!c.go?'go':''
 if(c.remaining<=.9)done(c.title+' 성공! +100',1)
 else if(left>=c.limit)done('태그 아웃')
}
let sprint=false,lastShift=-1000,trackBall=false,landing=null,hitInfo=null,boardAt=0,boardKey='',hrShow=null
boardNow=()=>{
 const s=room||watching,m=challenge?.match
 const clock=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Seoul'})
 const since=hrShow?performance.now()-hrShow.at:-1,hr=since>=0&&since<12000?hrShow:null
 if(s&&s.players){const nm=i=>s.players[i]?.nickname||'-';return{mode:'multi',code:s.code,pit:nm(0),bat:nm(1),count:s.count||[0,0],hit:hitInfo,hr,clock,who:{name:nm(1),num:s.players[1]?.number}}}
 return{mode:m?'match':'idle',m,hit:hitInfo,hr,clock,who:{name:cfg.name||'플레이어',num:cfg.num}}
}
function refreshBoards(t){
 if(t-boardAt<400)return
 boardAt=t
 const b=boardNow(),m=b.m
 const key=b.mode+'|'+(b.code||'')+(b.pit||'')+(b.bat||'')+(b.count||'')+'|'+(m?JSON.stringify([m.line,m.inning,m.home,m.runs,m.strikes,m.outs,m.bags]):'')+'|'+(b.hit?b.hit.m:'')+(b.clock||'')+(b.hr?'H'+b.hr.at:'')+(b.who?.name||'')+(b.who?.num??'')
 if(key===boardKey)return
 boardKey=key;liveBoards.forEach(f=>f())
}
function measureHit(){
 const h=hypot(vel.x,vel.z),t=(vel.y+Math.sqrt(vel.y**2+19.62*max(0,bp.y)))/9.81
 landing=[bp.x+t*vel.x,bp.z+t*vel.z]
 const report=round(vel.length()*3.6)+' km/h　'+round(atan2(vel.y,h)*180/PI)+'°　예상 '+round(h*t)+' m'
 latestHit={report,v:vel.toArray(),duration:min(t,120/max(h,1))}
 hitInfo={kmh:round(vel.length()*3.6),deg:round(atan2(vel.y,h)*180/PI),m:round(h*t)}
 historyStats.top=max(historyStats.top,round(vel.length()*3.6));saveStats()
 $('#metrics').textContent=report
 $('#metrics').hidden=false
 clearTimeout(measureHit.timer);measureHit.timer=setTimeout(()=>$('#metrics').hidden=true,3200)
}
function sendBase(i){
 if(challenge)return trainingKey('Digit'+(i+1))
 if(!fieldOK()||room||runMode||drill||flight!=='held'||practicing||watching)return
 const [X,Z]=bases[i],d=hypot(X-x,Z-z),t=max(.28,d/31)
 const error=(slide?.9:v?.65:.1)*min(2,d/25)
 bp.set(x,y+1.4,z)
 vel.set((X-x+error*(Math.random()-.5))/t,(1.1-bp.y)/t+4.905*t,(Z-z+error*(Math.random()-.5))/t)
 origin.copy(bp);flight='throw';age=0;arm=.36;bounced=false
 tell(names[i]+' 송구 · '+round(d)+' m')
}
function smartF(){
 if(solo)return soloAct('throw')
 if(challenge)return trainingKey('KeyF')
 if(drill||runMode)return
 autoEquip('glove')
 if(flight==='held')shoot()
 else if(flight!=='pitch')glove()
}
function fieldAction(k){
 if(challenge)return trainingKey(k)
 const catchable=['fly','hit','throw','rest'].includes(flight)&&!runMode&&!playAI&&(room?!room.batter:item==='glove')
 if(k==='Space')jump()
 else slideNow()
 if(catchable)reach=k==='Space'?.62:.74
}

function fieldMenu(){
 popup('수비 연습','<b class="gold">유격수 훈련 · 5회</b><p>좌우로 이동해 노란 원에 들어가세요. 공이 가까워지면 캐치(F 또는 G), 잡은 뒤 1루 송구(F)를 누르세요. 뜬공은 바닥에 닿기 전에 잡아야 합니다.</p><p class="note">미니맵의 하늘색은 내 위치, 흰색은 공, 노란색은 포구 지점입니다.</p>')
 for(const s of ['땅볼','뜬공','랜덤'])button(article,s+' 연습',()=>beginChallenge(s),s==='랜덤')
 button(article,'뒤로',close)
}
function beginChallenge(kind,lesson=null){
 start()
 challenge={kind,lesson,combo:kind==='종합',match:kind==='경기'?{line:[[0,0],[0,0],[0,0]],inning:1,home:false,outs:0,strikes:0,bags:[],runs:[0,0]}:null,bat:kind==='bat',n:lesson?lessons()[lesson.i].n-1:0,score:0,swings:[]}
 hud.className=challenge.bat?'training batting':'training fielding'
 nextBall()
}
function nextBall(){
 const c=challenge
 $('#compare').hidden=$('#hint').hidden=true;$('#recall').hidden=$('#baseSelect').hidden=true
 clearSports();reset();$('#callout').hidden=true
 c.n++;c.t=0;c.stage='live';c.swing=null;c.dive=0;c.targetBag=0
 if(c.combo||c.match){
  c.bat=c.combo?c.n<=5:c.match.home
  c.runner=c.combo&&c.n>=6&&c.n<=8
  hud.className=c.runner?'training baserun':c.bat?'training batting':'training fielding'
  if(c.runner){c.leg=null;return setMission(c)}
 }
 third=false;y=v=0
 if(c.bat){
  takeBox();feed('pitch',[Math.random()*.34-.17,.74+Math.random()*.44,0,1,1],.85+Math.random()*.62)
  prepareDefense()
  c.duration=.84+Math.random()*.31
  vel.set(delivery[0]/c.duration,(delivery[1]-bp.y)/c.duration+4.905*c.duration,18.2/c.duration)
  pitch=-.065
 }else{
  x=-12;z=c.combo&&c.n===10?-30:8;c.fieldZ=z;yaw=PI;pitch=-.08
  c.fly=c.combo?c.n===10:c.match?Math.random()<.45:c.kind==='뜬공'||c.kind==='랜덤'&&Math.random()<.5
  // The solo game and the practice are for first-time players; the three-inning game keeps its pace.
  c.easy=!c.match
  c.target=x+(Math.random()<.5?-1:1)*(c.easy?1.6+Math.random()*2.2:2.4+Math.random()*3.4)
  c.duration=c.easy?(c.fly?(z<0?4.4:3.7):3.1):c.fly?2.85:2.2
  bp.set(0,1,51);flight='fly';wait=.85
  beacon.visible=true;beacon.position.set(c.target,.12,z);beacon.scale.setScalar(c.easy?2.6:1.7)
  if(c.match&&c.match.bags.includes(1)){const second=defense[2].m;second.visible=true;second.position.set(0,0,12.2)}
  const first=defense[1]
  first.m.visible=true;first.m.position.set(19.4,0,31.6)
 }
 trainingHUD()
}
function endChallenge(){
 $('#relay').hidden=true
 challenge=null;slideKey();hud.className='';mode('menu');$('#radar').hidden=true
 $('#hitBall').disabled=$('#throwBall').disabled=$('#catchBall').disabled=false
 $('#catchBall').firstChild.textContent='캐칭';$('#throwBall').firstChild.textContent='슈팅'
}
function challengePause(){
 const lesson=challenge.lesson
 popup('일시정지',lesson?'튜토리얼은 건너뛸 수 있어요.':'중간에 나가면 이번 도전은 저장되지 않아요.')
 button(article,'계속하기',close,true);if(lesson)button(article,'건너뛰고 바로 도전',startSolo);button(article,'도전 종료',endChallenge)
}
function trainingKey(k){
 const c=challenge
 if(!c||c.stage==='done')return
 if(c.runner)return missionInput(c,k)
 if(!c.bat&&c.stage==='live'){
  if(k==='KeyC'&&!slide){slideNow();reach=c.easy?.9:.7;c.dive=.7;return}
  if(k==='Space'){jump();reach=.62;return}
  if(k==='KeyF')k='KeyG'
 }
 if(c.bat){
  if(k==='KeyB'&&c.stage==='live'&&!wait&&c.swing===null){
   swing=.38;c.swing=round(1000*(c.t+sinceFrame()+.15-c.duration))
  }
 }else if(k==='KeyG'&&c.stage==='live'&&!wait&&!reach)reach=c.easy?.8:.46
 else if(c.stage==='caught'&&(k==='KeyF'||/^Digit[1-4]$/.test(k))){
  c.targetBag=k==='KeyF'?0:Number(k.slice(-1))-1
  if(c.match&&c.targetBag===1&&c.match.bags.includes(1)&&c.match.outs<2)c.relay=true
  const [X,Z]=bases[c.targetBag]
  c.stage='throw';c.t=0;arm=.36;flight='throw';origin.copy(bp);yaw=atan2(x-X,z-Z);pitch=-.03
 }
}
const throwTime=c=>c.easy?4:2
// In the challenges F is the glove, so sliding and diving are on C; everywhere else the button says F.
function slideKey(){const k=$('#slide kbd');if(k)hudText(k,challenge?'C':'F')}
function trainingHUD(){
 const c=challenge
 $('#relay').hidden=!(c.match&&c.stage==='caught'&&c.match.bags.includes(1)&&c.match.outs<2)
 $('#sports').hidden=$('#status').hidden=false
 $('#slide').hidden=c.bat||c.stage!=='live'
 hudText($('#slide').firstChild,'다이빙');slideKey()
 $('#hitBall').hidden=!c.bat;$('#hitBall').disabled=!!wait||c.swing!==null||c.stage!=='live'
 $('#catchBall').hidden=c.bat||c.stage!=='live';$('#throwBall').hidden=c.bat||c.stage!=='caught'
 $('#throwBall').disabled=false;$('#catchBall').disabled=false
 hudText($('#hitBall').firstChild,'스윙');hudText($('#catchBall').firstChild,'캐치');hudText($('#throwBall').firstChild,'1루 송구')
 const left=c.duration-c.t
 const now=!wait&&c.stage==='live'&&(c.bat?left<.30&&c.swing===null:left<(c.easy?.6:.33))
 $('#status').className=now?'go':''
 statusLine=c.stage==='done'?c.msg:c.stage==='caught'?'1루 송구! · '+(throwTime(c)-c.t).toFixed(1)+'초':c.stage==='throw'?'1루 송구 중':wait?(c.bat?'투구 준비':c.fly?'뜬공 준비':'땅볼 준비'):c.bat?(c.swing!==null?'스윙':now?'지금 스윙!':'스윙까지 '+max(0,left-.15).toFixed(1)+'초'):now?'지금 캐치!':(c.fly?'뜬공':'땅볼')+' · '+(c.target<x?'오른쪽':'왼쪽')+' '+abs(c.target-x).toFixed(1)+' m'
 hudText($('#zone'),c.lesson?'튜토리얼 · '+c.lesson.title:c.match?matchLine(c.match):c.combo?c.n+' / 10　'+c.score+'점':c.n+(c.bat?' / 10구　':' / 5회　')+c.score+(c.bat?'점':' 성공'))
}
function trainingStep(dt){
 const c=challenge
 function done(msg,points=0){
  if(c.combo&&!c.bat){c.swings.push(points);points*=100}
  if(c.match)msg=scorePlay(c,msg,points)
  c.score+=points;c.stage='done';c.msg=msg;c.t=0;beacon.visible=false;judge(msg)
 }
 if(c.runner&&c.stage!=='done')return missionStep(c,dt,done)
 c.dive=max(0,c.dive-dt)
 swing=max(0,swing-dt);arm=max(0,arm-dt);reach=max(0,reach-dt)
 if(wait>0){wait=max(0,wait-dt);dt=0}
 c.t+=dt
 if(c.stage==='live'&&c.bat){
  bp.addScaledVector(vel,dt);bp.y-=4.905*dt*dt;vel.y-=9.81*dt
  if(c.t>=c.duration){
   const pts=(c.match?matchHit:c.combo?combinedHit:hitPoints)(c.swing)
   c.swings.push(c.swing)
   if(pts){
    flight='hit'
    const [speed,lift]=({100:[38,19],90:[34,15],75:[32,12],60:[25,7],30:[22,6],10:[17,4]})[pts]
    const angle=c.swing*.004
    vel.set(-sin(angle)*speed,lift,-cos(angle)*speed)
    if(pts>10)historyStats.hits++;if(pts===100)historyStats.hr++
    measureHit()
    const path=traceHit([...bp.toArray(),...vel.toArray()])
    hrShow=pts===100&&hitInfo&&['hr','roofHR'].includes(path.type)?{...hitInfo,at:performance.now()+path.time*1000}:null
    done(({100:'홈런',90:'3루타',75:'2루타',60:c.combo||c.match?'안타':'장타',30:'안타',10:'범타'})[pts]+(c.match?'':' +'+pts),pts)
   }else done(c.combo?'삼진':c.swing===null?'루킹 스트라이크':c.swing<0?'너무 빨라요':'너무 늦어요')
  }
 }else if(c.stage==='live'){
  const u=c.t/c.duration
  bp.set(c.target*u,c.fly?max(.1,1+39.8*u*(1-u)):.13+.87*Math.exp(-5*u)+.42*abs(sin(u*PI*4)),51-(51-c.fieldZ)*u)
  if(c.fly&&drag===null)pitch=.42*sin(min(1,u)*PI)-.08
  if(reach&&bp.y<2.4+y&&hypot(x-bp.x,z-bp.z)<(c.easy?c.dive?3.6:2.8:c.dive?2.9:1.95)&&(!c.fly||bp.y>.11)){
   if(c.fly&&(c.combo||c.match)){done('뜬공 포구!',1);return}
   c.stage='caught';c.t=0;flight='held';bp.set(x,1.15,z+.45);beacon.visible=false
  }else if(u>(c.fly?1.02:1.08))done('포구 실패')
 }else if(c.stage==='caught'){
  bp.set(x,1.15,z+.45)
  if(c.t>=throwTime(c))done('송구 시간 초과')
 }else if(c.stage==='throw'){
  const u=min(1,c.t/1.2)
  const [X,Z]=bases[c.targetBag]
  bp.copy(origin).lerp(new T.Vector3(X,1.14,Z),u);bp.y+=6*u*(1-u)
  if(u>=1){
   if(c.relay){c.relay=false;c.double=true;c.targetBag=0;c.t=0;origin.copy(bp);yaw=atan2(x-19.4,z-31.6)}
   else done(c.double?'병살타!':c.targetBag?'1루 송구 실패':'1루 송구 성공!',+!c.targetBag)
  }
 }else{
  if(c.bat){bp.addScaledVector(vel,dt);vel.y-=9.81*dt;bp.y=max(.11,bp.y);if(flight==='hit')pitch=min(.24,pitch+dt*.5)}
  if(c.t>(flight==='hit'?3.2:1.55)){
   if(c.lesson)return lessonDone(c)
   if(c.match){if(c.match.over)return finishMatch(c.match);nextBall();return}
   if(c.n<((c.combo||c.bat)?10:5)){nextBall();return}
   endChallenge()
   if(c.bat||c.combo)finishSolo(c.swings)
   else{
    popup('수비 연습 결과',c.kind+' · 5회 중 '+c.score+'회 성공')
    button(article,'다시 도전',()=>beginChallenge(c.kind),true);button(article,'종목 선택',fieldMenu);button(article,'메인 화면',close)
   }
   return
  }
 }
 if(c.runner){$('#advance').hidden=$('#slide').hidden=true;statusLine=c.msg;return}
 ball.visible=spot.visible=flight!=='held';spot.position.set(bp.x,.02,bp.z)
 zone.visible=bat.visible=c.bat;mitt.visible=!c.bat&&!third
 bat.position.set(x+.24,1.19,z-.45);bat.rotation.set(swing?-.12:.94,-(swing?1.5+2*(swing/.38-.6):1.22),0,'YXZ')
 mitt.position.set(x-.29*cos(yaw)-.63*sin(yaw),reach?1.52:1.06,z+.29*sin(yaw)-.63*cos(yaw))
 trainingHUD()
}
function radar(){
 const el=$('#radar'),arrow=$('#ballArrow')
 arrow.hidden=true
 if(state==='play'&&fieldOK()&&flight!=='held'&&!watching){
  const diff=atan2(x-bp.x,z-bp.z)-yaw
  const side=-sin(diff),ahead=cos(diff)
  const up=atan2(bp.y-y-1.6,hypot(bp.x-x,bp.z-z))-pitch
  if(ahead<cos(cam.fov*PI/360)||abs(up)>.59){
   const a=atan2(side,ahead<0?ahead:up)
   arrow.hidden=false;arrow.style.transform='translate(-50%,-50%) rotate('+a+'rad) translateY(-18vmin)'
  }
 }
 el.hidden=state!=='play'||!fieldOK()
 if(el.hidden)return
 const g=el.getContext('2d')
 g.setTransform(2,0,0,2,160,160)
 g.clearRect(-80,-80,160,160)
 g.fillStyle='#12111be0';g.beginPath();g.arc(0,0,79,0,tau);g.fill()
 g.strokeStyle='#ffffff70';g.fillStyle='#285448';g.beginPath()
 for(let i=0;i<=96;i++){let a=i*tau/96,r=69+offset(a);g.lineTo(r*sin(a),r*cos(a))}
 g.fill();g.stroke()
 g.fillStyle='#b98965';g.beginPath();g.moveTo(0,51);g.lineTo(-26,25);g.quadraticCurveTo(0,-9,26,25);g.fill()
 g.fillStyle='#34785b';g.beginPath();g.moveTo(0,51)
 for(const [X,Z] of bases){g.lineTo(X,Z)}
 g.fill();g.stroke()
 g.beginPath();g.moveTo(-65,-14);g.lineTo(0,51);g.lineTo(65,-14);g.stroke()
 g.fillStyle='white';for(const [X,Z] of bases)g.fillRect(X-1.6,Z-1.6,3.2,3.2)
 function pin(X,Z,r,col){g.beginPath();g.arc(X,Z,r,0,tau);g.fillStyle=col;g.strokeStyle='#181321';g.lineWidth=1.3;g.fill();g.stroke()}
 for(const f of defense)if(f.m.visible)pin(f.m.position.x,f.m.position.z,2.5,'#9cb9ff')
 for(const m of rivals)if(m.visible)pin(m.position.x,m.position.z,3,'#ff93a7')
 if(hitter.visible)pin(hitter.position.x,hitter.position.z,3,'#ff93a7')
 if(challenge?.match)for(const n of challenge.match.bags)pin(...bases[n-1],3,'#ffce47')
 if(landing&&flight==='hit'&&!bounced){
  let scale=min(1,70/max(1,hypot(...landing)))
  pin(landing[0]*scale,landing[1]*scale,3,'#ff9b52')
 }
 if(beacon.visible)pin(beacon.position.x,beacon.position.z,5,'#ffce47')
 g.save();g.translate(x,z);g.rotate(yaw);g.fillStyle='#58edff90';g.beginPath();g.moveTo(0,0);g.lineTo(-10,-18);g.lineTo(10,-18);g.fill();g.restore()
 pin(x,z,5,'#5cf2ff')
 if(flight!=='held'){
  const scale=min(1,73/max(.1,hypot(bp.x,bp.z)))
  pin(bp.x*scale,bp.z*scale,4.1,'white')
 }
}
let lx,ly,padRect
const pad=$('#pad'),stick=$('#stick')
function stopPointer(e){

 if(e.pointerId===drag){drag=null;dragMask=0}
 if(e.pointerId===padId){padId=null;dx=dz=0;stick.style.transform='';padRect=null}
}
function joy(e){
 let b=padRect,u=e.clientX-b.left-b.width/2,w=e.clientY-b.top-b.height/2
 let r=b.width*.355,d=hypot(u,w),scale=d?max(0,min(1,(d/r-.075)/.925))/d:0
 dx=u*scale;dz=w*scale
 stick.style.transform='translate3d('+dx*r+'px,'+dz*r+'px,0)'
}
function playing(){return !guide.open&&state!=='menu'&&modal.hidden}
function capture(el,id){
 try{el.setPointerCapture(id)}catch{} // Window listeners still receive uncaptured movement inside the page.
}
function mouseUI(e){
 return e.altKey||e.target.closest('button,input,select,#sports,#bar,#compare,#actions,#pad,#shot')
}
onpointerdown=e=>{
 if(e.pointerType==='mouse'&&locked())return
 if(!playing()||e.target.closest('button,input,select'))return
 if(e.button>0&&e.button!==2)return
 if(e.pointerType==='mouse'&&e.button===0&&!e.target.closest('#pad')){
  if(mouseUI(e))return
  mouseHit();lockMouse()
  return
 }
 let touch=e.pointerType==='touch'
 if(e.button!==2&&e.target.closest('#pad')){
  if(padId!=null)return
  padId=e.pointerId;padRect=pad.getBoundingClientRect();capture(pad,padId);joy(e)
 }else{
  if(drag!=null){return}
  if(touch&&state==='play'&&e.clientX<innerWidth*.36)return
  dragMask=e.button===2?2:1;drag=e.pointerId;lx=e.clientX;ly=e.clientY;capture(state==='play'?hud:renderer.domElement,drag)
 }
 if(e.cancelable)e.preventDefault()
}
onpointermove=e=>{
 if(!playing())return
 if(e.pointerType==='mouse'&&drag==null&&e.pointerId!==padId){
  if(locked()||freeMouse||mouseUI(e))return
  mouseLook(e)
  return
 }
 if(e.pointerId!==padId&&e.pointerId!==drag)return
 if(e.pointerType==='mouse'&&!(e.buttons&(e.pointerId===drag?dragMask:1))){stopPointer(e);return}
 if(e.pointerId===padId)joy(e)
 else{
  let gain=e.pointerType==='touch'?min(.006,max(.0027,3.6/innerWidth)):min(.005,max(.0024,3.2/max(640,innerHeight)))
  lookBy((e.clientX-lx)*gain,(e.clientY-ly)*gain*.86)
  lx=e.clientX;ly=e.clientY
 }
 if(e.cancelable)e.preventDefault()
}
onpointerup=stopPointer;onpointercancel=stopPointer
document.addEventListener('mouseup',e=>{
 if(drag!=null&&dragMask===2&&e.button===2&&!(e.buttons&2))stopPointer({pointerId:drag})
})
document.addEventListener('wheel',e=>{
 if(!playing()||e.ctrlKey||e.metaKey||drag!=null||e.target.closest('button,input,select'))return
 if(e.cancelable)e.preventDefault()
 let gain=e.deltaMode===1 ? .024 : e.deltaMode===2 ? .18 : .0028
 lookBy(max(-.24,min(.24,e.deltaX*gain)),max(-.18,min(.18,e.deltaY*gain)))
},{passive:false})
document.addEventListener('lostpointercapture',e=>{
 if(e.target===pad||e.target===hud||e.target===renderer.domElement)stopPointer(e)
})
function interrupt(){freeMouse=false;reset();autoRun=false}
function resumeNetwork(){
 if(!room||document.hidden)return
 room.signature=null
 if(!room.sock||room.sock.readyState>1){clearTimeout(room.timer);connect(room)}
 else if(room.sock.readyState===1)pingRoom(room)
}
window.addEventListener('online',resumeNetwork)
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();else resumeNetwork()})
window.addEventListener('pagehide',interrupt)
window.addEventListener('orientationchange',interrupt)
window.addEventListener('resize',()=>{if(padId!=null)padRect=pad.getBoundingClientRect()})
// Safari may report native gestures alongside separate movement and aiming touches.
function blockZoom(e){
 if(e.cancelable&&(playing()||e.target.closest('#aim')))e.preventDefault()
}
for(let type of ['gesturestart','gesturechange','gestureend','dblclick','contextmenu'])
 document.addEventListener(type,blockZoom,{passive:false})
document.addEventListener('touchmove',e=>{
 if(playing()||e.touches.length>1&&e.target.closest('#aim'))blockZoom(e)
},{passive:false})
// Secondary touches don't consistently synthesize clicks while another finger is held.
const pressed=new Map()
hud.addEventListener('touchstart',e=>{
 if(!playing())return
 for(let t of e.changedTouches){
  let b=t.target.closest('button')
  if(b&&!b.disabled)pressed.set(t.identifier,b)
 }
},{passive:true})
hud.addEventListener('touchcancel',e=>{for(let t of e.changedTouches)pressed.delete(t.identifier)})
hud.addEventListener('touchend',e=>{
 for(let t of e.changedTouches){
  let b=pressed.get(t.identifier);pressed.delete(t.identifier)
  if(!b||!playing()||!e.cancelable)continue
  e.preventDefault()
  let box=b.getBoundingClientRect()
  if(box.width&&t.clientX>=box.left-6&&t.clientX<=box.right+6&&t.clientY>=box.top-6&&t.clientY<=box.bottom+6)b.click()
 }
},{passive:false})
let last=0,frames=0,mark=0
function loop(t){requestAnimationFrame(loop)
 // Nothing is drawn behind the big ranking screen.
 if(boardOpen){last=mark=t;frames=0;return}
 refreshBoards(t)
 if(beatStart!==null&&taps.length&&performance.now()-taps[taps.length-1]>1800)selectAim(choice)
 if(t>bannerUntil)$('#callout').hidden=true
 if(t-last<(mobile||cfg.eco?32:15))return
// The opponent and the rules run on real time. On a slow device a frame is worked through in several steps, so the
// player's running and the ball keep up instead of falling into slow motion.
let behind=room&&state==='play'&&room.rev>=0?min(.5,(t-last)/1000)-.05:0
while(behind>0){const part=min(.05,behind);behind-=part;time+=part;update(part)}
let dt=min(.05,(t-last)/1000);last=t;time+=dt
if(state=='menu'){cam.fov=69;cam.position.set(2,27,92);cam.lookAt(-33,7,5)}
else if(modal.hidden&&!guide.open||room&&room.rev>=0){cam.fov=state=='photo'?53:tour>=0?(sit?55:64):sit&&hypot(x,z)-offset(atan2(x,z))>96.5?(z>91?59:82):68;update(state=='play'?dt:0)}
cheerFrame(performance.now());tutorialFrame();radar();seatDetail();cam.updateProjectionMatrix();renderer.render(scene,cam);frames++
if(t-mark>700){
 if(cfg.adaptive&&!cfg.eco&&state==='play'&&!document.hidden){
  const fps=frames*1000/(t-mark)
  slowFrames=fps<(mobile?23:43)?max(0,slowFrames)+1:fps>(mobile?28:56)?min(0,slowFrames)-1:0
  if(slowFrames>=2||slowFrames<=-8){
   const ceiling=min(qualityTop,devicePixelRatio,[.7,1,1.6][cfg.q]),now=min(qualityCap,ceiling)
   let next=qualityCap
   // Drop straight to a resolution that suits the measured speed. A step up that proved too slow is not tried again.
   if(slowFrames>0){if(qualityRose)qualityTop=max(.65,now-.1);next=max(.65,now*max(.6,min(.9,Math.sqrt(fps/(mobile?28:55)))));qualityRose=false}
   else if(qualityCap<ceiling){next=min(ceiling,qualityCap+.1);qualityRose=true}
   // Resizing clears the picture, so draw it again before this frame is shown.
   if(next!==qualityCap){qualityCap=next;resize();renderer.render(scene,cam)}
   slowFrames=0
  }
 }
 $('#fps').textContent=round(frames*1000/(t-mark))+' FPS'+(room&&room.rtt?' · '+round(room.rtt)+' ms':'');frames=0;mark=t}}
mode('menu');loop(100)
function makeRenderer(){
try{return new T.WebGLRenderer({antialias:true})}catch{}
const el=document.createElement('canvas'),c=el.getContext('2d')
let ratio=1,prev=''
return {domElement:el,setPixelRatio(n){ratio=min(1,n)},setSize(w,h){el.width=w*ratio;el.height=h*ratio;el.style.width=w+'px';el.style.height=h+'px';prev=''},render(scene,cam){
let W=el.width,H=el.height,F=H/2/Math.tan(cam.fov*PI/360),pos=cam.position,key=[...pos.toArray(),...cam.rotation.toArray(),F,cfg.name,cfg.num,player.visible,sit,...rivals.flatMap(m=>[m.visible,...m.position.toArray()]),...bp.toArray(),slide,swing,reach,flight].join()
if(prev===key)return;prev=key
cam.updateMatrixWorld();let m=cam.matrixWorldInverse.elements
function project(x,y,z){return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],-m[2]*x-m[6]*y-m[10]*z-m[14]]}
function screen(p){return [W/2+F*p[0]/p[2],H/2-F*p[1]/p[2]]}
function poly(col,...pts){
let q=pts.map(p=>project(...p)),out=[];if(q.every(p=>p[2]<.08)||q.every(p=>p[0]>p[2]*W/(2*F))||q.every(p=>p[0]<-p[2]*W/(2*F)))return
for(let i=0;i<q.length;i++){let a=q[i],b=q[(i+1)%q.length];if(a[2]>.08)out.push(a);if((a[2]>.08)!=(b[2]>.08)){let f=(.08-a[2])/(b[2]-a[2]);out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]),.08])}}
if(!out.length)return
c.beginPath();for(let p of out)c.lineTo(...screen(p));c.closePath();c.fillStyle=col;c.fill()}
function line(col,width,...pts){c.strokeStyle=col;c.lineWidth=width;c.beginPath();let old=false;for(let v of pts){let p=project(...v);if(p[2]>.1){c[old?'lineTo':'moveTo'](...screen(p));old=true}else old=false}c.stroke()}
function point(a,r,y){return [sin(a)*r,y,cos(a)*r]}
const circle=(r,y)=>Array.from({length:145},(_,i)=>point(i*tau/144,r,y))
let g=c.createLinearGradient(0,0,0,H*.58);g.addColorStop(0,'#343944');g.addColorStop(1,'#73767a');c.fillStyle=g;c.fillRect(0,0,W,H)
poly('#f7ece3',...circle(SKY,height(SKY)));for(let r=SKY;r<=105;r+=4)line('#303442',1.6,...circle(r,height(r)))
for(let [a,b,w,col] of arches)line(col,max(1,w*F/max(48,project(...a)[2])),a,b)
for(let [a,r,h] of hanging)poly('#151823',point(a-.017,r,h),point(a+.017,r,h),point(a+.017,r,h-.5),point(a-.017,r,h-.5))
function outline(r){return Array.from({length:181},(_,i)=>{let a=i*tau/180;return point(a,r+offset(a),0)})}
poly(TRACK,...outline(73));poly(TURF,...Array.from({length:91},(_,i)=>{let a=1.83+i*(tau-3.66)/90;return point(a,68.3+offset(a),0)}),[-26,0,37.4],[-16,0,48.6],[-8,0,56.7],[0,0,58.8],[8,0,56.7],[16,0,48.6],[26,0,37.4])
c.save();c.clip()
for(let j=-72;j<72;j+=8)poly('#5b974a',[j,0,75],[j+4,0,75],[j+4,0,-75],[j,0,-75])
c.restore()
poly(CLAY,[0,0,53.2],[-26.4,0,26.8],...Array.from({length:33},(_,i)=>[27*sin(i*.088-1.408),0,32.6-27*cos(i*.088-1.408)]),[26.4,0,26.8],[0,0,53.2])
poly('#48874c',[0,0,48],[16.5,0,31.6],[0,0,15],[-16.5,0,31.6])
for(let s of [-1,1])line('white',2,[0,0,51],[s*70,0,-19])
for(let [x,z,r] of [[0,32.6,2.8],[0,51,3],[19.4,31.6,1],[-19.4,31.6,1],[0,12.2,1]]){poly('#c27b50',...circle(r,0).map(([u,h,v])=>[u,0,z+v]).map(([u,h,v])=>[x+u,h,v]));poly('white',[x-.35,0,z],[x,0,z+.35],[x+.35,0,z],[x,0,z-.35])}
function strip(a,b,r,y,R,Y,col){if(abs(b-a)>.04&&r<101){let t=(a+b)/2;strip(a,t,r,y,R,Y,col);strip(t,b,r,y,R,Y,col);return}let x=r>=100.9?0:offset(a),z=r>=100.9?0:offset(b);poly(col,point(a,r+x,y),point(b,r+z,y),point(b,R+z,Y),point(a,R+x,Y))}
function image(m,a,r,y,w,h){r+=offset(a);let p=project(...point(a,r,y));if(p[2]<1||abs(p[0])>w+p[2]*W/(2*F))return;let [X,Y]=screen(p),s=F/p[2];c.drawImage(m.map.image,X-w*s/2,Y-h*s/2,w*s,h*s)}
let sectors=Array.from({length:36},(_,i)=>i).sort((a,b)=>pos.x*(sin((a+.5)*step)-sin((b+.5)*step))+pos.z*(cos((a+.5)*step)-cos((b+.5)*step)))
for(let i of sectors){
let a=i*step,b=a+step,t=(a+b)/2
let mid=project(...point(t,85,8))
if(mid[2]<-19||abs(mid[0])>21+max(0,mid[2]+19)*W/(2*F))continue
strip(a,b,101,0,101,34,'#374454')
for(let k=0;k<5;k++){let u=a+k*step/5;line('#858891',1.8,point(u,101,0),point(u,101,34))}
for(let k=0;k<3;k++){
line('#8d9299',1.4,point(a,101,11*k),point(b,101,11*k+11))
line('#8d9299',1.4,point(b,101,11*k),point(a,101,11*k+11))}
let near=pos.x*sin(t)+pos.z*cos(t)>72+offset(t);if(!gap(t))for(let row=0;row<26;row++){let j=near?row:25-row
if(blind(t)&&j<14)continue
let r=72+j+(j>=14?3:0),h=tier(j,t)
strip(a,b,r+.55,h,r-.55,h-.4,'#8a8790')
strip(a+.012,b-.012,r,h-.2,r,h+.73,seatColor(j,t,i+j))
strip(a-.009,a+.009,r-.55,h-.55,r+.55,h,'#a09c97');strip(a-.009,a+.009,r-.49,h-.48,r-.39,h-.44,PORTALS.some(p=>j>=14&&p.j>=14&&cos(a)>0&&apart(p.a,a)<.01)?'#dba52c':'#ff773c');line('#233140',1,point(a+.012,r+offset(a),h+.68),point(b-.012,r+offset(b),h+.68))
let p=project(...point(t,r+offset(t),h));if(p[2]>-2&&p[2]<32&&abs(p[0])<15+p[2]*W/(2*F))for(let k=0;k<19;k++){let u=a+.012+(step-.024)*k/19;strip(u,u+.007,r,h+.04,r,h+.79,seatColor(j,t,k));strip(u,u+.007,r,h+.75,r,h+.8,'#8a97a4')}
for(const p of PORTALS)if(j===p.j&&(apart(p.a,a)<.02||apart(p.a,t)<.02||apart(p.a,b)<.02)){
 const w=1.7/r,back=rowR(j+3)+.5,low=tier(j-1,p.a),high=tier(j+3,p.a)+climb(p.a)+.5
 strip(p.a-w*1.4,p.a+w*1.4,back,low,back,high-.3,cos(p.a)>0?'#c9952f':'#d9d9d4');strip(p.a-w,p.a+w,back,low,back,high,'#d9d9d4');strip(p.a-w*.65,p.a+w*.65,back,low,back,low+2.1,'#12151d')
}
if(j==14){let d=tier(13,t);strip(a+.014,b-.014,86,d,86,d+3,'#1c2b40');strip(a+.016,b-.016,86,d+.7,86,d+2.2,cos(t)>.9?'#4a5f7a':'#39414f');strip(a+.014,b-.014,86,d+2.35,86,d+3.2,'#b9b4aa');if(!near&&cos(t)<.25)image(ribbon,t,86,d+.5,12,.9)}
if(j==7||j==20)strip(a+.013,b-.013,r,h-.5,r,h+.1,'#d6dfe3')
}
if(!near){strip(a,b,70,0,70,3.5,PAD);strip(a+.019,b-.019,70,3.5,70,3.64,PADTOP);if(cos(t)<0)image(ad,t,70,1.8,8,1)}
}
for(let s of [-1,1]){
for(let r of [.45,1.67])line('white',1,[s*r,0,50],[s*r,0,51.84])
for(let v of [50,51.84])line('white',1,[s*.45,0,v],[s*1.67,0,v])
line('#ffcf16',3,point(s*1.835,72,0),point(s*1.835,72,14))
let a=s*.57;strip(a-s*.156,a+s*.238,69.8,0,69.8,2.36,'#20283d');strip(a-.13,a+.13,69.78,.35,69.78,1.2,'#c8764f');strip(a-s*.115,a+s*.15,69.7,.95,69.7,1.12,'#14264a');
strip(s*1.32-.06,s*1.32+.06,67,0,67,1,wine)
}
strip(PI-.165,PI+.165,73,3.6,73,11.6,"#131923");for(let a of [PI])if(hypot(pos.x,pos.z)<90||cos(a)*pos.z<0){image(brand,a,97,30.2,25,2)}
if(pos.z>85&&abs(pos.x)<5)for(let j=14;j<26;j++){
let r=75+j,h=tier(j,0)
strip(-.009,.009,r-.5,h,r+.5,h,'#b56a27')
strip(-.009,.009,r-.5,h,r-.43,h+.015,'#ffbf53')
}
for(const {decal,w,h} of boards){
 const m=decal.matrixWorld.elements
 if((pos.x-m[12])*m[8]+(pos.z-m[14])*m[10]>=0)continue
 const src=decal.material.map.image
 function corner(u,v){return project(m[12]-u*m[0],m[13]+v,m[14]-u*m[2])}
 const a=corner(-w/2,h/2),b=corner(w/2,h/2)
 if(max(a[2],b[2])<1)continue
 for(let i=0;i<32;i++){
   let u=w*(i/32-.5),p=corner(u,h/2),q=corner(u+w/32,h/2),t=corner(u,-h/2)
   if(min(p[2],q[2],t[2])<.5)continue
   let [X,Y]=screen(p),[U,V]=screen(q),[L,M]=screen(t)
   c.save();c.setTransform(U-X,V-Y,L-X,M-Y,X,Y)
   c.drawImage(src,i*src.width/32,0,src.width/32,src.height,0,0,1.025,1);c.restore()
 }
}
image(distance,PI,69,2,4,1.45)
if(sit||tour>=0){
 for(let [u,v] of rails){
 let d=project(...u)[2]
 if(d>.15&&d<28)line('#87919c',min(6,max(.8,F*.042/d)),u,v)
 }
 for(let i=-9;i<9;i++){
 let a=i*step,r=69.64+offset(a)
 line('#20253199',.85,point(a,r,3.5),point(a,r,11.5))
 line('#20253199',.85,point(a,r,11.5),point(a+step,69.64+offset(a+step),11.5))
 }
}
for(let i=1;i<24;i+=2){let a=i*tau/24,p=project(...point(a,66,44));if(p[2]<1||abs(p[0])>15+p[2]*W/(2*F))continue;let [X,Y]=screen(p),s=F/p[2];c.drawImage(glow.map.image,X-15*s,Y-15*s,30*s,30*s);c.fillStyle='white';for(let k=-5;k<=5;k++)for(let j=0;j<3;j++)c.fillRect(X+k*s*.85,Y+j*s*.75,.69*s,.55*s)}
if(player.visible&&slide){line('white',max(6,F*.29/4),[x,y+.18,z],[x-skidX*1.38,y+.58,z-skidZ*1.38])}
else if(player.visible){let p=project(x,player.position.y+1,z),[X,Y]=screen(p),s=F/p[2];c.fillStyle='white';c.fillRect(X-.29*s,Y-.42*s,.58*s,.94*s);if(!sit){c.fillRect(X-.25*s,Y+.5*s,.2*s,.5*s);c.fillRect(X+.05*s,Y+.5*s,.2*s,.5*s)}c.fillStyle=wine;c.beginPath();c.arc(X,Y-.6*s,.22*s,0,tau);c.fill();c.drawImage(label.material.map.image,X-.27*s,Y-.36*s,.54*s,.59*s)}

if(beacon.visible)dot3(beacon.position,.5,'#ffd54d')
if(zone.visible)line('#ffe181',1.4,[-.255,.53,50.8],[.255,.53,50.8],[.255,1.28,50.8],[-.255,1.28,50.8],[-.255,.53,50.8])
for(let rival of (room?rivals:drill?[hitter,...defense.map(f=>f.m)]:defense.map(f=>f.m)))if(rival.visible){
 let a=rival.position
 line('#'+rival.children[0].material.color.getHexString(),min(55,F*.49/max(.5,project(...a.toArray())[2])),a.toArray(),[a.x,a.y+1.5,a.z])
 dot3(a.clone().add(new T.Vector3(0,1.6,0)),.22,'#18364e')
}
function dot3(pt,size,col){
 let p=project(...pt.toArray());if(p[2]<.12)return
 let [X,Y]=screen(p);c.beginPath();c.arc(X,Y,max(3,F*size/p[2]),0,tau);c.fillStyle=col;c.fill()
}
if(spot.visible)dot3(spot.position,.145,'#20132670')
if(bat.visible)line('#efbe82',8,bat.position.toArray(),bat.localToWorld(new T.Vector3(0,0,-1.08)).toArray())
if(mitt.visible)dot3(mitt.position,.17,'#ac592b')
if(ball.visible){dot3(bp,.123,'#a73138');dot3(bp,.102,'#fffadc')}
}}
}
// Anonymous visitor counter. The id is random, lives in this browser only and is not tied to any account.
const visitorId=(()=>{try{return localStorage.gocheokVisitor||=crypto.randomUUID().replaceAll('-','')}catch{return crypto.randomUUID().replaceAll('-','')}})()
let crowd=null
const crowdText=()=>crowd?'현재 '+crowd.online.toLocaleString('ko-KR')+'명 접속 · 오늘 '+crowd.today.toLocaleString('ko-KR')+'명':''
async function reportVisit(){
 if(document.hidden)return
 try{
  const res=await fetch('/api/visit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:visitorId}),signal:AbortSignal.timeout(6000)})
  if(!res.ok)return
  const d=await res.json()
  if(!Number.isInteger(d.online)||!Number.isInteger(d.today))return
  crowd=d
  $('#onlineNow').textContent=d.online.toLocaleString('ko-KR');$('#todayCount').textContent=d.today.toLocaleString('ko-KR');$('#presence').hidden=false
 }catch{}
}
const BUILD='__BUILD__'
async function checkUpdate(){
 if(BUILD.startsWith('__'))return
 try{
  const res=await fetch('/api/version',{cache:'no-store',signal:AbortSignal.timeout(8000)})
  if(res.ok&&(await res.json()).v!==BUILD)$('#update').hidden=false
 }catch{}
}
$('#reload').onclick=()=>location.reload()
setInterval(checkUpdate,180000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate()})
checkUpdate()
// Whether the browser is already signed in decides only if the solo button is shown. It never starts a login.
fetch('/api/me',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(me=>{
 applyAdmin(me);stored('gocheokAdmin',!!me?.admin)
 if(me?.admin&&location.hash==='#board')openBoard()
}).catch(()=>{if(stored('gocheokAdmin'))applyAdmin({admin:true})})
setInterval(reportVisit,45000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reportVisit()})
reportVisit()
// Back from GL Account. The login result is shown only because the user pressed the login button.
{
 const result=typeof location!=='undefined'&&new URLSearchParams(location.search).get('login')
 if(result){
  history.replaceState(null,'',location.pathname)
  if(result==='ok')lobby()
  else{
   popup('로그인하지 못했어요',result==='error'?'GL Account에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.':'로그인이 확인되지 않았어요. 로그인 버튼을 다시 눌러 주세요.')
   button(article,'확인',close,true)
  }
 }
}
