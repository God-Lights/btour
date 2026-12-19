// Run the real client login screens with a mocked network. No GL Account, no cookies, no accounts.
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const read=p=>fs.readFileSync(p,'utf8')
const client=read('client/game.mjs').replaceAll("from './","from './client/")
const temp='./.login-'+randomUUID()+'.mjs'
try{
 fs.writeFileSync(temp,[read('tests/browser-stub.txt'),client,read('tests/login-case.txt')].join('\n'))
 await import(new URL(temp,'file://'+process.cwd()+'/'))
}finally{fs.rmSync(temp,{force:true})}
