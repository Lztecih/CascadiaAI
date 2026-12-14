const fs=require('node:fs')
const path=require('node:path')
const files=['tiles','scoring','game','search','session']
const code=files.map(n=>fs.readFileSync(path.join(__dirname,'..','engine',n+'.js'),'utf8')).join('\n')
module.exports=new Function(code+'\nreturn {createSession,standings,rankMoves,startGame,place,randomSource,publicState,search,orient,bonus,wildlife,key,deck,starters,blockMove,compactMove}')()
