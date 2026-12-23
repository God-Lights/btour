// Whole single-player races through the real client code, with a scripted player, on a virtual clock.
// node tests/single.mjs [ms per frame] [races] [level]
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const read=p=>fs.readFileSync(p,'utf8')
const client=read('client/game.mjs').replaceAll("from './","from './client/")
const temp='./.single-'+randomUUID()+'.mjs'
const [frame=33,races=6,level='normal']=process.argv.slice(2)
try{
 fs.writeFileSync(temp,[read('tests/browser-stub.txt'),read('tests/virtual-clock.txt'),client,'const FRAME='+Number(frame)+',RACES='+Number(races)+',LEVEL='+JSON.stringify(level),read('tests/single-case.txt')].join('\n'))
 await import(new URL(temp,'file://'+process.cwd()+'/'))
}finally{fs.rmSync(temp,{force:true})}
