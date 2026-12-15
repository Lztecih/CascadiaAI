const planSchema='hex-plan-v4'
function supplyProfile(g) {
  const pairs=Array(25).fill(0),animals=Array(5).fill(0)
  for(const tile of g.pile) {
    const a=tile.e[0],b=tile.e[3]
    pairs[5*Math.min(a,b)+Math.max(a,b)]++
  }
  for(const a of g.bag) animals[a]++
  return {pairs,animals}
}

// Best corridor extension available to each terrain pair, with both halves rotated together.
function corridorOutlook(b,supply) {
  const gains=Array(25).fill(0),exits=Array(5).fill(0),joins=Array(5).fill(0)
  let forks=0
  for(const p of b.frontier) {
    const groups=[],types=[]
    let count=0
    for(let i=0;i<6;i++) {
      const q=p+directions[i],tile=b.cells.get(q)
      if(!tile) continue
      const h=tile.e[(i+3)%6],part=b.groups[h].get(q)
      if(!groups[h]) { groups[h]=new Map(); types.push(h) }
      groups[h].set(part,(groups[h].get(part)||0)|(1<<i))
      if(part.length===b.sizes[h]) {exits[h]++; count++}
    }
    if(count>1) forks++
    for(const h of types) {
      let size=1
      for(const part of groups[h].keys()) size+=part.length
      gains[h*6]=Math.max(gains[h*6],size-b.sizes[h])
      if(groups[h].size>1) joins[h]=Math.max(joins[h],size-b.sizes[h]-1)
    }
    if(types.length===1&&groups[types[0]].size===1) continue
    for(const mask of [7,14,28,56,49,35]) {
      const grow=Array(5).fill(0)
      for(const h of types) {
        let size=1
        for(const [part,edges] of groups[h]) if(edges&mask) size+=part.length
        grow[h]=Math.max(0,size-b.sizes[h])
      }
      for(const h of types) if(grow[h]) {
        for(let k=0;k<5;k++) if(k!==h) {
          let size=1
          if(groups[k]) for(const [part,edges] of groups[k]) if(edges&~mask) size+=part.length
          const idx=5*Math.min(k,h)+Math.max(k,h)
          gains[idx]=Math.max(gains[idx],grow[h]+Math.max(0,size-b.sizes[k]))
        }
      }
    }
  }
  let mass=0,dual=0,extra=0
  for(let h=0;h<5;h++) for(let k=h;k<5;k++) {
    const id=h*5+k,n=supply.pairs[id]
    const gain=Math.max(gains[id],Number(exits[h]+exits[k]>0))
    mass+=n
    if(gain>=2) dual+=n
    extra+=n*Math.max(0,gain-1)
  }
  return [dual/Math.max(1,mass),extra/Math.max(1,mass),forks,sum(joins),Math.max(...joins),
    exits.filter(n=>n===0).length,exits.filter(n=>n===1).length,sum(exits.map(n=>Math.min(4,n)))]
}

function wildlifeOutlook(b,cards,supply) {
  const locations=Array.from({length:5},()=>[])
  for(const [p,a] of b.tokens) locations[a].push(p)
  const out=[]
  for(let a=0;a<5;a++) {
    const ps=locations[a],face=cards[a],scorer=scorers[a]
    const tokens=new Map(b.tokens)
    function gain(p) {
      tokens.set(p,a)
      const v=scorer([...ps,p],face,tokens)-b.animals[a]
      tokens.delete(p)
      return v
    }
    let ready=0,future=0,good=0,open=0
    for(const [p,tile] of b.cells) if(!b.tokens.has(p)&&tile.w.includes(a)) {
      const v=gain(p)+Number(tile.w.length===1)
      ready=Math.max(ready,v)
      if(v>=3) good++
    }
    for(const p of b.frontier) {
      if(a!==3&&!directions.some(d=>b.tokens.has(p+d))) continue
      const v=gain(p)
      if(v>=3) open++
      future=Math.max(future,v)
    }
    out.push(ready,future,Math.min(good,3),Math.min(open,6),Math.max(ready,future)*supply.animals[a]/20)
  }
  return out
}
function planInputs(g,seat,b,supply,cache) {
  const scores=g.boards.map((other,i)=>i===seat?b:other)
  let bonusNow=0,near=0,lead=0,contested=0
  for(let h=0;h<5;h++) {
    const lengths=scores.map(o=>o.sizes[h])
    const gap=lengths[seat]-Math.max(...lengths.filter((_,i)=>i!==seat))
    bonusNow+=bonus(lengths)[seat]
    if(gap===-1) near++
    if(gap>1) lead++
    if(gap===0) contested++
  }
  const left=23-b.cells.size
  const global=[left,Math.sqrt(left),Math.min(left,3),b.nature,sum(b.animals),sum(b.sizes),bonusNow,
    near,lead,contested,b.cells.size-b.tokens.size,b.frontier.size]
  for(let a=0;a<5;a++) for(const face of 'ABCD') global.push(Number(g.cards[a]===face))
  const habitat=cache?.terrain??corridorOutlook(b,supply)
  const wildlife=cache?.wildlife??wildlifeOutlook(b,g.cards,supply)
  return [...global,...habitat,...wildlife]
}

function forecast(x,total,plan) {
  if(!x[0]) return total
  let score=total+4.6*x[0]+plan.bias
  for(let i=0;i<65;i++)
    score+=x[i]*(plan.w[i]+plan.w[i+65]*x[0]/20+plan.w[i+130]/(1+x[0]))
  return score
}

function moveId(m) {
  return [m.t,m.w,m.r,key(m.p),m.a===null?'none':key(m.a)].join('/')
}

function planPool(g,ranked) {
  const b=g.boards[g.turn%4],pool=new Map()
  const add=m=>pool.set(moveId(m),m)
  const original=shortlist(ranked,24)
  original.forEach(add)
  shortlist(ranked,48).forEach(add)
  const left=23-b.cells.size
  const alternatives=[],animalMoves=[]
  const cells=[...b.cells].filter(([p])=>!b.tokens.has(p))
  const base=sum(b.animals)
  for(const m of original) {
    const p=key(m.p),tile=g.tiles[m.t],animal=g.tokens[m.w]
    const q=m.a===null?null:key(m.a)
    if(tile.w.length>1) {
      function terrain(r) {
        const edges=orient(tile,r).e
        let value=0
        for(const [h,n] of corridorChange(b,p,edges)) {
          const lengths=g.boards.map(o=>o.sizes[h])
          const prev=bonus(lengths)[g.turn%4]
          lengths[g.turn%4]=n
          value+=n-b.sizes[h]+(bonus(lengths)[g.turn%4]-prev)*(1-(left-1)/25)
        }
        return value
      }
      const now=terrain(m.r)
      for(let r=0;r<6;r++) if(r!==m.r) {
        const delta=terrain(r)-now
        if(delta>=-1.05) alternatives.push({...m,r,value:m.value+delta})
      }
    }
    function gain(at) {
      if(at===null) return 0
      const tokens=new Map(b.tokens)
      tokens.set(at,animal)
      const immediate=sum(wildlife(tokens,g.cards))-base
      let v=immediate+.35+Number((at===p?tile:b.cells.get(at)).w.length===1)
      if(animal===0&&immediate===0&&directions.every(d=>tokens.get(at+d)!==0)) v+=1.2
      if(animal===4) v+=around(at).filter(k=>!tokens.has(k)).length*.1
      if(animal===2&&around(at).filter(k=>tokens.get(k)===2).length<=1) v+=.3
      return v+(at!==p?tile.w.length*.09:0)+.08
    }
    const old=q===null?tile.w.length*.09:gain(q)
    for(const [at,cell] of [...cells,[p,tile]]) if(at!==q&&cell.w.includes(animal)) {
      const delta=gain(at)-old
      if(delta>=-2) animalMoves.push({...m,a:point(at),value:m.value+delta})
    }
  }
  const order=(a,b)=>b.value-a.value
  alternatives.sort(order).slice(0,36).forEach(add)
  animalMoves.sort(order).slice(0,20).forEach(add)
  return [...pool.values()]
}

function planRoot(g,ranked,plan,budget,adapt,extended=false) {
  const seat=g.turn%4,b=g.boards[seat]
  const pool=planPool(g,ranked),supply=supplyProfile(g)
  if(extended&&budget>=800){
    const seen=new Set(pool.map(moveId))
    for(const m of shortlist(ranked,120)) {
      if(pool.length>=110) break
      if(!seen.has(moveId(m))) pool.push(m)
    }
  }
  const terrain=new Map(),wildlifeCache=new Map(),pressure=marketPressure(g)
  const candidates=pool.map((m,index)=>{
    const p=key(m.p),tile=orient(g.tiles[m.t],m.r),tokens=new Map(b.tokens)
    const q=m.a===null?null:key(m.a)
    let nature=b.nature-Number(m.t!==m.w)
    if(q!==null) {
      tokens.set(q,g.tokens[m.w])
      nature+=Number((q===p?tile:b.cells.get(q)).w.length===1)
    }
    const cells=new Map(b.cells)
    cells.set(p,tile)
    const after=makeBoard(cells,tokens,nature,g.cards)
    const id=[m.t,p,m.r].join('/'),animal=[m.t,p,g.tokens[m.w],q].join('/')
    if(!terrain.has(id)) terrain.set(id,corridorOutlook(after,supply))
    if(!wildlifeCache.has(animal)) wildlifeCache.set(animal,wildlifeOutlook(after,g.cards,supply))
    const x=planInputs(g,seat,after,supply,{terrain:terrain.get(id),wildlife:wildlifeCache.get(animal)})
    const total=x[3]+x[4]+x[5]+x[6]
    const projected=forecast(x,total,plan)+(adapt?.root?linearEstimate([1,...x.slice(0,12)],adapt.root):0)
    const [tileDemand,animalDemand,denied]=pressure[m.t*4+m.w]
    const denial=.35*denied+.07*(tileDemand+animalDemand)
    const merit=projected+denial
    if(extended) return {m,index,merit,projected,total,x,after}
    return {m,index,merit,projected,total,terrain:x.slice(32,40),wildlife:x.slice(40)}
  })
  const anchor=candidates.slice(0,24)
  const mean=sum(anchor.map(c=>c.merit))/24
  const byPlan=(a,b)=>b.merit-a.merit||a.index-b.index
  const extra=candidates.slice(24).sort(byPlan)
  const keep=budget>=800?12:8
  const picked=anchor.concat(extra.slice(0,keep))
  const adjust=picked.map(c=>Math.max(-2,Math.min(2,c.merit-mean)))
  return {moves:picked.map(c=>c.m),adjust,candidates,picked,pressure}
}
