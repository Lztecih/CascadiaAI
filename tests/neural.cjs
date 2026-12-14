const assert=require('node:assert/strict')
const {createSession,search,valueInputs,neuralPoints,standings,randomSource,startGame,leafValue,compactMove}=require('./load.cjs')
const spec={op:'new',mode:'neural',seat:0,cards:'AAAAA',seed:0,budget:16}
const g=startGame(spec,randomSource(0))
const base=standings(g.boards)
const x=valueInputs(g,0,base[0])
assert.equal(x.length,74)
assert(x.every(Number.isFinite))
assert(Number.isFinite(neuralPoints(x,base[0].total)))
assert.equal(neuralPoints([0],119),119)
const session=createSession()
const first=session(spec).game
assert(first.names.slice(1).every(n=>n.includes('Neural')))
const choice=session({op:'hint',budget:16}).hint
const classic=session({op:'hint',budget:16,neural:false}).hint
assert.deepEqual(choice,compactMove(search(g,16,undefined,true)))
assert.deepEqual(classic,compactMove(search(g,16,undefined,false)))
assert.deepEqual(session({op:'hint',budget:16,neural:true}).hint,choice)
assert.deepEqual(createSession()({op:'restore',history:[spec]}).game,first)
const old=createSession()
old({...spec,mode:'deep'})
assert.deepEqual(old({op:'hint',budget:16}).hint,classic)
assert.deepEqual(old({op:'hint',budget:16,neural:true}).hint,choice)
const mcts=search(g,200)
g.pile.reverse()
g.bag.reverse()
assert.deepEqual(search(g,200),mcts)
const history=[spec]
for(let i=0;i<20;i++) {
  const action={op:'play',...session({op:'hint',budget:16}).hint}
  history.push(action)
  const game=session(action).game
  assert.equal(game.turn,i+1)
  assert.equal(game.end,i===19)
  if(game.end) assert.deepEqual(createSession()({op:'restore',history}).game,game)
}
console.log('Neural and classic hints, MCTS, replay and a full neural game passed.')
