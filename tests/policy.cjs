const assert=require('node:assert/strict')
const {startGame,randomSource,place,policyInputs,policyWeights,policyPrior,rankMoves,
  shortlist,search,createSession,compactMove}=require('./load.cjs')
const spec={op:'new',mode:'policy',seed:47,seat:0,cards:'ABCDA',budget:200}
const g=startGame(spec,randomSource(spec.seed))
assert.throws(()=>startGame({...spec,budget:16},randomSource(47)))
assert.throws(()=>search(g,96))
assert.deepEqual(policyWeights.map(x=>x.length),[32,32,32])
assert.ok(policyWeights[0].every(row=>row.length===33))
const moves=shortlist(rankMoves(g,0),24)
const x=policyInputs(g,moves)
assert(x.every(row=>row.length===33&&row.every(Number.isFinite)))
const prior=policyPrior(x)
assert(Math.abs(prior.reduce((a,b)=>a+b)-1)<1e-10)
assert(prior.every(p=>p>0))
assert(Math.max(...prior)-Math.min(...prior)>1e-6)
const progress=[]
const best=search(g,200,(_,n)=>progress.push(n))
assert.deepEqual(progress,[0,40,80,120,160,200])
g.pile.reverse()
g.bag.reverse()
assert.deepEqual(search(g,200),best)
const session=createSession()
assert(session(spec).game.names[1].includes('Policy'))
assert.deepEqual(session({op:'hint',budget:200}).hint,compactMove(best))
for(const neural of [false,true]) {
  const expected=search(g,16,undefined,neural,false)
  assert.deepEqual(session({op:'hint',neural,guided:false,budget:16}).hint,compactMove(expected))
}
const other=createSession()
other({...spec,mode:'neural',budget:16})
assert.deepEqual(other({op:'hint',guided:true,budget:200}).hint,compactMove(best))
const step={op:'play',...compactMove(best)}
const after=session(step).game
assert.equal(after.turn,1)
assert.deepEqual(createSession()({op:'restore',history:[spec,step]}).game,after)
let count=0
while(g.turn<80) {
  const move=search(g,48,undefined,true,true,{model:policyWeights,rng:randomSource(99+g.turn),
    record(inputs,visits) {
      assert.equal(inputs.length,24)
      assert(visits.every(v=>v>=1))
      assert.equal(visits.reduce((a,b)=>a+b),48)
      count++
    }})
  place(g,move,randomSource(100+g.turn))
}
assert.equal(count,80)
console.log('Policy probabilities, hidden draws, budgets, switching hints, replay and self-play passed.')
