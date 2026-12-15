const assert=require('node:assert/strict')
const {startGame,randomSource,place,copyGame,drawRandom,rankMoves,shortlist,search,moveId,
  planRoot,planInputs,corridorOutlook,wildlifeOutlook,supplyProfile,standings,
  forecast,finalChoice,wildlife,orient}=require('./load.cjs').loadEngine(true)
const model=require('../engine/plannerV4.json')
const g=startGame({seed:810,seat:0,cards:'ABCDD'},randomSource(810))
const tile={e:Array(6).fill(0),w:[0,1,2,3,4]}
const supply=supplyProfile({pile:[tile],bag:[0,1,2,3,4]})
const cells=new Map([[-1,tile],[1,tile]])
const groups=[new Map([[-1,[-1]],[1,[1]]]),new Map(),new Map(),new Map(),new Map()]
const bridge={cells,groups,frontier:[0],sizes:[1,0,0,0,0]}
assert.deepEqual(corridorOutlook(bridge,supply).slice(0,2),[1,1])
for(let a=0;a<5;a++) {
  const tokens=new Map([[-1,a===4?1:a]])
  const cells=new Map([[-1,tile],[a===3?1:0,tile]])
  const b={cells,frontier:[],tokens,animals:wildlife(tokens,'AAAAA')}
  const out=wildlifeOutlook(b,'AAAAA',supply)
  const after=new Map(tokens)
  after.set(a===3?1:0,a)
  const delta=wildlife(after,'AAAAA')[a]-b.animals[a]
  assert(delta>0)
  assert.equal(out[5*a],delta)
}
function bruteDual(b,pile) {
  const gains=new Map()
  const directions=[64,1,-63,-64,-1,63]
  for(const t of pile) {
    const id=t.e.join()
    if(gains.has(id)) continue
    let dual=false
    for(const p of b.frontier) for(let r=0;r<6;r++) {
      const e=orient(t,r).e
      let gain=0
      for(const h of new Set(e)) {
        const connected=new Set()
        directions.forEach((d,i)=>{
          if(e[i]===h&&b.cells.get(p+d)?.e[(i+3)%6]===h)
            for(const q of b.groups[h].get(p+d)) connected.add(q)
        })
        gain+=Math.max(0,1+connected.size-b.sizes[h])
      }
      if(gain>=2) dual=true
    }
    gains.set(id,dual)
  }
  return pile.filter(t=>gains.get(t.e.join())).length/pile.length
}
let tested=0
while(g.turn<79) {
  const seat=g.turn%4,ranked=rankMoves(g,seat)
  if([0,9,22,36,55,65,75].includes(g.turn)) {
    const board=g.boards[seat]
    assert.equal(corridorOutlook(board,supplyProfile(g))[0],bruteDual(board,g.pile))
    const orig=structuredClone(g),rev=copyGame(g)
    rev.pile.reverse()
    rev.bag.reverse()
    for(const budget of [200,800]) {
      const root=planRoot(g,ranked,model.plan,budget)
      assert.equal(root.moves.length,budget===800?36:32)
      assert.deepEqual(root.moves.slice(0,24),shortlist(ranked,24))
      assert.equal(new Set(root.candidates.map(c=>moveId(c.m))).size,root.candidates.length)
      assert(root.adjust.every(v=>Math.abs(v)<=2))
      assert.deepEqual(root,planRoot(rev,ranked,model.plan,budget))
      for(const c of root.candidates) {
        const h=copyGame(g)
        place(h,c.m,drawRandom(h))
        assert.equal(standings(h.boards)[seat].total,c.total)
        const x=planInputs(g,seat,h.boards[seat],supplyProfile(g))
        assert.equal(forecast(x,c.total,model.plan),c.projected)
        tested++
      }
    }
    if(g.turn===36) {
      const choose=h=>search(h,200,undefined,true,true,null,model)
      assert.deepEqual(choose(g),choose(rev))
    }
    assert.deepEqual(g,orig)
  }
  place(g,ranked[0],drawRandom(g))
}
assert.deepEqual(search(g,200,undefined,true,true,null,model),finalChoice(g))
assert.equal(forecast([0],101,model.plan),101)
console.log('Checked',tested,'candidate evaluations plus all five species, bridge, draw order and last move.')
