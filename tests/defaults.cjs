const assert=require('node:assert/strict')
const fs=require('node:fs')
const {createSession,compactMove,search,startGame,randomSource}=require('./load.cjs')
const spec={op:'new',seed:17,cards:'AAAAA',seat:0}
const {modes,defaultBudget,defaultMode,searchOptions,opponentLabel}=new Function(
  fs.readFileSync('web/setup.js','utf8')+'\nreturn {modes,defaultBudget,defaultMode,searchOptions,opponentLabel}')()
assert.deepEqual(Object.keys(modes),['policy','neural'])
assert.equal(defaultBudget,800)
assert.equal(defaultMode,'policy')
assert.deepEqual([...searchOptions().matchAll(/value="(\d+)"/g)].map(m=>Number(m[1])),[400,800,1600])
assert.match(searchOptions(),/value="800" selected/)
const updates=[]
const run=createSession(msg=>updates.push(msg))
const first=run(spec)
assert.equal(first.game.mode,defaultMode)
assert.equal(first.game.budget,defaultBudget)
const move=run({op:'hint'}).hint
assert.equal(updates.at(-1).progress.done,800)
assert.deepEqual(move,compactMove(search(startGame(spec,randomSource(spec.seed)),800)))
const action={op:'play',...move}
const next=run(action)
assert.equal(next.botMoves.length,3)
const history=[{...spec,botMoves:first.botMoves},{...action,botMoves:next.botMoves}]
const restore=createSession(()=>assert.fail('Replayed a saved search'))
assert.deepEqual(restore({op:'restore',history:JSON.parse(JSON.stringify(history))}).game,next.game)
assert.deepEqual(restore({op:'restore',history:history.slice(0,1)}).game,first.game)
for (const mode of ['deep','mix','fast','neural','policy']) {
  const old={...spec,mode,budget:mode==='policy'?200:16,seat:2}
  const start=createSession()(old)
  assert(opponentLabel(start.game).length)
  assert.deepEqual(createSession()({op:'restore',history:[old]}).game,start.game)
  assert.deepEqual(restore({op:'restore',history:[{...old,botMoves:start.botMoves}]}).game,start.game)
}
console.log('Policy 800 defaults, independent hints, cached replay and five previous save modes passed.')
