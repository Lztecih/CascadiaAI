const fs=require('node:fs')
const path=require('node:path')
const files=['tiles','scoring','game','features','weights','neural','policyWeights','policy','search','session']
const code=files.map(n=>fs.readFileSync(path.join(__dirname,'..','engine',n+'.js'),'utf8')).join('\n')
module.exports=new Function(code+'\nreturn {policyLogits,policyInputs,policyPrior,policyWeights,shortlist,neuralPoints,leafValue,valueInputs,createSession,standings,rankMoves,startGame,place,randomSource,publicState,search,orient,bonus,wildlife,key,deck,starters,blockMove,compactMove}')()
