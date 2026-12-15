const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const v4=process.argv.includes('--plan')
const {startGame,search,randomSource,compactMove}=require('./load.cjs').loadEngine(v4)
const name=process.argv.includes('--standalone')?'Planner V4 MCTS':'Planner Hex MCTS'
const v3=process.argv.includes('--tactics')
const v2=process.argv.includes('--value')
const html=fs.readFileSync(v4?(process.argv.includes('--standalone')?'CascadiaPlannerV4.html':'docs/index.html'):v3?'CascadiaTacticsV3.html':v2?'CascadiaHexValueV2.html':'CascadiaHex.html','utf8')
const script=html.split('<script>')[1].split('</script>')[0]
new vm.Script(script)
assert(html.includes(v4?name:v3?'Tactics V3 MCTS':v2?'Hex Value V2 MCTS':'Hex Policy MCTS'))
assert(html.includes(v4?'cascadia.planner.v4':v3?'cascadia.tactics.v3':v2?'cascadia.hex.value.v2':'cascadia.hex.v1'))
const worker=JSON.parse(script.split('const workerSource=')[1].split('\n')[0])
const out=[]
const ctx=vm.createContext({postMessage:x=>out.push(JSON.parse(JSON.stringify(x)))})
vm.runInContext(worker,ctx)
const model=JSON.parse(fs.readFileSync(v4?'engine/plannerV4.json':v3?'data/policy/hex-v3/safe.json':v2?'data/policy/hex-value-v2/combined.json':'data/policy/hex-policy-v1/board.json'))
assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(sessionPolicy)',ctx)),model)
const spec={op:'new',seat:0,seed:118,cards:'DABCD',mode:'policy',budget:800}
ctx.onmessage({data:spec})
assert.equal(out.at(-1).game.budget,800)
const first=out.at(-1)
ctx.onmessage({data:{op:'hint'}})
const g=startGame(spec,randomSource(spec.seed))
const hint=compactMove(search(g,800,undefined,true,true,null,model))
assert.deepEqual(out.at(-1).hint,hint)
if(v4) {
  const data=out.at(-1).outlook
  assert(Number.isInteger(data.now)&&data.dual>=0&&data.dual<=100)
  assert(data.gain>=0)
  const format=new Function('species',fs.readFileSync('web/match.js','utf8')+'\nreturn outlookText')(['Bear','Elk','Salmon','Hawk','Fox'])
  assert(format(data).includes(data.dual+'%'))
  assert.equal(format({now:-1,last:true}),'-1 pts now · Final placement')
  const nodes=new Map()
  const element=id=>{
    if(!nodes.has(id)) nodes.set(id,{insertAdjacentHTML(){}})
    return nodes.get(id)
  }
  const ui=vm.createContext({document:{getElementById:element,querySelector:element,addEventListener(){}},
    localStorage:{getItem(){},setItem(){}},first,spec,advice:out.at(-1)})
  vm.runInContext(script,ui)
  assert(element('modes').innerHTML.includes(name))
  vm.runInContext("pending=spec;complete(first);pending={op:'hint',budget:800};complete(advice)",ui)
  assert(element('match').innerHTML.includes(format(data)))
  if(!process.argv.includes('--standalone')) {
    assert(element('match').innerHTML.includes('Planner Hex MCTS · 800'))
    assert(element('match').innerHTML.includes('selected>Planner Hex MCTS</option>'))
  }
  vm.runInContext("edit('right')",ui)
  assert(!element('match').innerHTML.includes(format(data)))
  console.log(format(data))
}
ctx.onmessage({data:{op:'play',...hint}})
assert.equal(out.at(-1).game.turn,1)
if(v4) {
  const original=out.at(-1)
  assert.equal(original.botMoves.length,3)
  const action={op:'play',...hint,botMoves:original.botMoves}
  ctx.onmessage({data:{op:'restore',history:[spec,action]}})
  assert.deepEqual(out.at(-1).game,original.game)
}
console.log('Offline worker started, returned the expected model hint, and played three responses.')
