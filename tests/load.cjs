const fs=require('node:fs')
const path=require('node:path')
const files=['tiles','scoring','game','features','weights','neural','policyWeights','policy','boardPolicy','graphValue','tactics','planning','search','session']
function loadEngine(planner=false) {
const names=files.map(n=>planner&&n==='policyWeights'?'rolloutV4':n)
const code=names.map(n=>fs.readFileSync(path.join(__dirname,'..','engine',n+'.js'),'utf8')).join('\n')
return new Function(code+'\nreturn {moveId,forecast,planPool,planRoot,planSchema,planInputs,corridorOutlook,wildlifeOutlook,supplyProfile,redrawTurn,winDistribution,tacticalValue,finalChoice,redrawPlan,outcome,wipe,drawRandom,copyGame,graphPrediction,valueGraph,graphValueSchema,boardSchema,nodeWidth,boardInputs,marketPressure,animalOptions,habitatOptions,nodeInput,policyLogits,policyInputs,policyPrior,policyWeights,shortlist,neuralPoints,leafValue,valueInputs,createSession,standings,rankMoves,startGame,place,randomSource,publicState,search,orient,bonus,wildlife,key,deck,starters,blockMove,compactMove}')()
}
module.exports={...loadEngine(),loadEngine}
