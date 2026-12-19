// Anonymous visitor counter: one Durable Object for the whole site.
// "Online" = browsers that sent a heartbeat in the last 100 s. "Today" = distinct browsers since 00:00 Korea time.
// Browsers are random ids kept in localStorage. Only a per-day hash is stored, never the id and never an account.
const ONLINE_MS=100000
const kstDay=now=>new Date(now+9*3600000).toISOString().slice(0,10)
async function shortHash(text){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))).slice(0,8),x=>x.toString(16).padStart(2,'0')).join('')
}
export class Stats{
 constructor(ctx,env){
  this.ctx=ctx;this.env=env;this.online=new Map();this.known=new Set();this.day='';this.today=0
  this.ready=ctx.blockConcurrencyWhile(async()=>{this.day=(await ctx.storage.get('day'))||'';this.today=(await ctx.storage.get('today'))||0})
 }
 async fetch(req){
  const id=(await req.json().catch(()=>null))?.id
  if(req.method!=='POST'||!/^[a-f0-9]{32}$/.test(id||''))return Response.json({},{status:400})
  return Response.json(await this.visit(id,Date.now()),{headers:{'cache-control':'no-store'}})
 }
 async visit(id,now){
  const day=kstDay(now)
  if(day!==this.day)await this.rollover(day)
  const hash=await shortHash(day+':'+id)
  if(!this.known.has(hash)){
   this.known.add(hash)
   const key='d:'+day+':'+hash
   if(!(await this.ctx.storage.get(key))){
    this.today++
    this.ctx.storage.put({[key]:1,today:this.today},{allowUnconfirmed:true}).catch?.(()=>{})
   }
  }
  this.online.set(id,now)
  for(const [k,t] of this.online)if(now-t>ONLINE_MS)this.online.delete(k)
  return {online:this.online.size,today:this.today}
 }
 async rollover(day){
  const old=this.day
  this.day=day;this.today=0;this.known.clear()
  this.ctx.storage.put({day,today:0},{allowUnconfirmed:true}).catch?.(()=>{})
  if(!old)return
  // Yesterday's hashes are not needed any more.
  const keys=[...(await this.ctx.storage.list({prefix:'d:'+old+':'})).keys()]
  for(let i=0;i<keys.length;i+=128)await this.ctx.storage.delete(keys.slice(i,i+128))
 }
}
