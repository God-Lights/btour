import fs from 'node:fs'
let assets={}
for(let path of fs.readdirSync('client',{recursive:true})){
 if(fs.statSync('client/'+path).isDirectory())continue
 let mime=path.endsWith('html')?'text/html; charset=utf-8':path.endsWith('.js')||path.endsWith('mjs')?'text/javascript; charset=utf-8':path.endsWith('woff2')?'font/woff2':path.endsWith('png')?'image/png':'text/plain'
 assets['/'+path]=[mime,fs.readFileSync('client/'+path,'base64')]
}
// Version stamp: a hash of every client file. The client compares it with /api/version to offer a refresh.
import crypto from 'node:crypto'
const build=crypto.createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,12)
assets['/game.mjs'][1]=Buffer.from(Buffer.from(assets['/game.mjs'][1],'base64').toString().replace('__BUILD__',build)).toString('base64')
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const BUILD='+JSON.stringify(build)+';\nconst assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('client/control.mjs','utf8')+'\n'+fs.readFileSync('client/room.mjs','utf8').replace(/^import .*\n/m,'')+'\n'+fs.readFileSync('stats.mjs','utf8')+'\n'+fs.readFileSync('worker.mjs','utf8'))
