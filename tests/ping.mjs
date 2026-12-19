// Run the real client networking code against a real Room object over a simulated link.
// The link adds latency/2 each way. No live server, no accounts, no production data.
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const latency=Number(process.argv[2]||220)
if(![40,220,300].includes(latency))throw Error('Choose 40, 220 or 300 ms')
const read=p=>fs.readFileSync(p,'utf8')
const client=read('client/game.mjs').replaceAll("from './","from './client/")
const temp='./.ping-'+randomUUID()+'.mjs'
try{
 fs.writeFileSync(temp,[read('tests/browser-stub.txt'),client,'const latency='+latency,read('tests/net-case.txt')].join('\n'))
 await import(new URL(temp,'file://'+process.cwd()+'/'))
}finally{fs.rmSync(temp,{force:true})}
