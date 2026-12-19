import assert from 'node:assert/strict'
import {fakeContext} from './fakes.mjs'
const {Stats}=await import(process.cwd()+'/dist/server/index.js')
const id=n=>String(n).padStart(32,'0').replace(/\d/g,c=>'abcdef0123'[c%10]).slice(0,32)
const fresh=async()=>{const ctx=fakeContext(),s=new Stats(ctx,{});await s.ready;return {ctx,s}}
// 2026-03-10 12:00 Korea time
let t=Date.UTC(2026,2,10,3,0,0)
{
 const {ctx,s}=await fresh()
 assert.deepEqual(await s.visit(id(1),t),{online:1,today:1})
 assert.deepEqual(await s.visit(id(1),t+45000),{online:1,today:1},'a heartbeat from the same browser is not a new visitor')
 assert.deepEqual(await s.visit(id(2),t+50000),{online:2,today:2})
 assert.deepEqual(await s.visit(id(2),t+95000),{online:2,today:2})
 assert.deepEqual(await s.visit(id(2),t+150000),{online:1,today:2},'a browser that stopped sending heartbeats leaves "online" after 100 s but stays in "today"')
 const stored=JSON.stringify([...ctx.store]);assert(!stored.includes(id(1))&&!stored.includes(id(2)),'raw browser ids are never stored')
 // restart: today's count survives, the online list starts empty
 const again=new Stats(ctx,{});await again.ready
 assert.deepEqual(await again.visit(id(2),t+160000),{online:1,today:2},'same browser after a restart is still counted once')
 assert.deepEqual(await again.visit(id(3),t+161000),{online:2,today:3})
 // day changes at 00:00 Korea time (15:00 UTC), not at UTC midnight
 const beforeMidnight=Date.UTC(2026,2,10,14,59,0),afterMidnight=Date.UTC(2026,2,10,15,1,0)
 assert.equal((await again.visit(id(1),beforeMidnight)).today,3)
 const next=await again.visit(id(1),afterMidnight)
 assert.deepEqual(next,{online:1,today:1},'new Korean day starts from zero')
 assert.equal([...ctx.store.keys()].filter(k=>k.startsWith('d:2026-03-10')).length,0,'previous day hashes are deleted')
 assert.equal((await again.visit(id(9),Date.UTC(2026,2,10,3,0,0))).today>=1,true)
}
// HTTP surface
{
 const {s}=await fresh()
 const post=body=>s.fetch(new Request('https://stats/visit',{method:'POST',body:JSON.stringify(body)}))
 assert.equal((await post({id:'nope'})).status,400);assert.equal((await post({})).status,400)
 assert.equal((await s.fetch(new Request('https://stats/visit',{method:'GET'}))).status,400)
 const ok=await post({id:id(5)});assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{online:1,today:1})
}
console.log('visitor counter: online window, daily unique, Korean day rollover, privacy, restart OK')
