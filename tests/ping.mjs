// Run the real client scheduler against a mocked network, without contacting any live server.
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const latency=Number(process.argv[2]||220)
if(![220,300].includes(latency))throw Error('Choose 220 or 300 ms')
const read=p=>fs.readFileSync(p,'utf8')
const client=read('client/game.mjs').replaceAll("from './","from './client/")
const temp='./.ping-'+randomUUID()+'.mjs'
try{
 fs.writeFileSync(temp,[read('tests/browser-stub.txt'),client,'const latency='+latency,read('tests/poll-case.txt')].join('\n'))
 await import(new URL(temp,'file://'+process.cwd()+'/'))
}finally{fs.rmSync(temp,{force:true})}
