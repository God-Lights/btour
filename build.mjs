import fs from 'node:fs'
let assets={}
for(let path of fs.readdirSync('client',{recursive:true})){
 if(fs.statSync('client/'+path).isDirectory())continue
 let mime=path.endsWith('html')?'text/html; charset=utf-8':path.endsWith('.js')||path.endsWith('mjs')?'text/javascript; charset=utf-8':path.endsWith('woff2')?'font/woff2':path.endsWith('png')?'image/png':'text/plain'
 assets['/'+path]=[mime,fs.readFileSync('client/'+path,'base64')]
}
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('client/control.mjs','utf8')+'\n'+fs.readFileSync('room.mjs','utf8')+'\n'+fs.readFileSync('stats.mjs','utf8')+'\n'+fs.readFileSync('worker.mjs','utf8'))
