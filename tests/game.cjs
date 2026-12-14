const {createSession,standings,startGame,place,randomSource,publicState,search,orient,bonus,wildlife,key,deck,starters}=require('./load.cjs')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const page=fs.readFileSync('docs/index.html','utf8')
assert(!/https?:|importScripts\(|fetch\(|pyodide|cascadia.bot|[\u0e00-\u0e7f]/i.test(page))
assert.equal(deck.length,85)
assert.equal(starters.length,5)
assert.deepEqual(orient({e:[1,2,3,4,5,6]},5).e,[2,3,4,5,6,1])
assert.deepEqual(bonus([5,4,3,3]),[3,1,0,0])
assert.deepEqual(bonus([5,5,4,3]),[2,2,0,0])
assert.deepEqual(bonus([5,5,5,3]),[1,1,1,0])
assert.deepEqual(bonus([5,4,4,3]),[3,0,0,0])
function score(kind,face,spots,extras=[]) {
  return wildlife(new Map([...spots.map(p=>[p,kind]),...extras]),face.repeat(5))[kind]
}
assert.equal(score(0,'A',[0,1,3,4]),11)
assert.equal(score(0,'B',[0,1,2,3]),0)
assert.equal(score(0,'C',[0,2,3,5,6,7]),18)
assert.equal(score(0,'D',[0,1,2,3]),13)
assert.equal(score(1,'A',[0,1,2,3]),13)
assert.equal(score(1,'B',[0,1,64,65]),13)
assert.equal(score(1,'C',[0,1,64,65]),10)
assert.equal(score(1,'D',[1,-1,64]),8)
assert.equal(score(2,'A',[0,1,-1,64]),0)
assert.equal(score(2,'B',[0,1,2]),9)
assert.equal(score(2,'C',[0,1]),0)
assert.equal(score(2,'D',[0,1,2],[[64,0]]),4)
assert.equal(score(3,'A',[0,1,4]),2)
assert.equal(score(3,'B',[0,3]),5)
assert.equal(score(3,'C',[0,2,4]),6)
assert.equal(score(3,'D',[0,3],[[1,0],[2,1]]),7)
assert.equal(score(4,'A',[0,1]),2)
assert.equal(score(4,'B',[0],[[1,0],[64,0]]),3)
assert.equal(score(4,'C',[0],[[1,0],[64,0]]),2)
assert.equal(score(4,'D',[0,1],[[64,0],[65,0]]),5)
const spec={op:'new',seed:47,seat:0,cards:'AAAAA',mode:'deep',budget:16}
const progress=[]
const test=createSession(x=>progress.push(x.progress))
const start=test(spec).game
for (const budget of [16,48,96,200,400,800,1600]) {
  progress.length=0
  const {hint}=test({op:'hint',budget})
  if (budget>=200) assert.deepEqual(progress.at(-1),{seat:0,done:budget,total:budget})
  const copy=startGame(spec,randomSource(spec.seed))
  copy.pile.reverse()
  copy.bag.reverse()
  const candidate=search(copy,budget)
  for(const field of ['p','t','w','a','r']) assert.deepEqual(hint[field],candidate[field])
  place(copy,hint,randomSource(0))
}
assert.throws(()=>test({op:'hint',budget:-2}))
assert.throws(()=>test({op:'play',p:[0,0],t:1,w:2,r:0,a:null}))
let losses=0
for (const [seat,cards] of ['AAAAA','BBBBB','CCCCC','DDDDD','ADBCD'].entries()) {
  const log=[{...spec,mode:seat===4?'deep':seat%2?'fast':'mix',cards,seat:seat%4,king:seat===4?0:100}]
  const frames=[]
  const run=createSession(x=>{if(x.frame)frames.push(x.frame)})
  let g=run({...log[0],animate:true}).game
  if(seat===4) assert.equal(g.me,0)
  for (let i=0;i<20;i++) {
    assert.equal(g.turn,i)
    const {hint}=run({op:'hint',budget:16})
    assert.deepEqual(run({op:'hint',budget:16}).hint,hint)
    log.push({op:'play',...hint})
    g=run({...log.at(-1),animate:true}).game
    if(i===2) assert.deepEqual(createSession()({op:'restore',history:log}).game,g)
  }
  assert.equal(frames.length,80)
  for (const [i,f] of frames.entries()) {
    assert.equal(f.seat,i%4)
    const board=f.game.boards[f.seat]
    assert.deepEqual(board.find(c=>key(c.p)===key(f.p)).e,orient(f.tiles[f.t],f.r).e)
    if(f.a) assert.equal(board.find(c=>key(c.p)===key(f.a)).a,f.tokens[f.w])
    if(f.game.cut?.areas){
      assert(f.game.turn>=15)
      const points=s=>s.game.scores[g.me].habitat_bonus.reduce((a,b)=>a+b,0)
      assert.equal(points(frames[i-1])-points(f),f.game.cut.loss)
      losses++
    }
  }
  assert(g.end&&g.winners.length&&g.boards.every(b=>b.length===23))
  assert.deepEqual(createSession()({op:'restore',history:log}).game,g)
}
assert(losses>0)
console.log('Passed all cards, budgets, hidden draw order, five full games, playback, blocking and replay.')
