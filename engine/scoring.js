const directions = [64,1,-63,-64,-1,63]
const key = ([q,r])=>q+64*r
const point = k=>[k-Math.round(k/64)*64,Math.round(k/64)]
const around = k=>directions.map(d=>k+d)
const sum = values=>values.reduce((a,b)=>a+b,0)
const capped = (list,n)=>list[Math.min(n,list.length-1)]||0

function clusters(positions) {
  const pool=new Set(positions), groups=[]
  while (pool.size) {
    const group=[pool.values().next().value]
    pool.delete(group[0])
    for (const p of group) for (const d of directions) if (pool.delete(p+d)) group.push(p+d)
    groups.push(group)
  }
  return groups
}

function bestGroups(positions,options) {
  const index=new Map(positions.map((p,i)=>[p,1<<i]))
  const byCell=positions.map(()=>[])
  const seen=new Set()
  for (const [shape,value] of options) {
    if (!value || !shape.every(p=>index.has(p))) continue
    const bits=shape.reduce((mask,p)=>mask|index.get(p),0)
    if (seen.has(bits)) continue
    seen.add(bits)
    for (const p of shape) byCell[31-Math.clz32(index.get(p))].push([bits,value])
  }
  const cache=new Map([[0,0]])
  function solve(mask) {
    if (cache.has(mask)) return cache.get(mask)
    const i=31-Math.clz32(mask)
    let best=solve(mask^(1<<i))
    for (const [bits,value] of byCell[i]) if ((mask&bits)===bits) best=Math.max(best,value+solve(mask^bits))
    cache.set(mask,best)
    return best
  }
  return solve((1<<positions.length)-1)
}

function bears(ps,face) {
  const sizes=clusters(ps).map(g=>g.length)
  if (face==='A') return capped([0,4,11,19,27],sizes.filter(n=>n===2).length)
  if (face==='B') return 10*sizes.filter(n=>n===3).length
  if (face==='D') return sum(sizes.map(n=>[0,0,5,8,13][n]||0))
  return sum(sizes.map(n=>[0,2,5,8][n]||0))+([1,2,3].every(n=>sizes.includes(n))?3:0)
}

function elk(ps,face) {
  if (face==='C') return sum(clusters(ps).map(g=>capped([0,2,4,7,10,14,18,23,28],g.length)))
  const choices=[], present=new Set(ps)
  if (face==='D') {
    const centers=new Set(ps.flatMap(around))
    for (const c of centers) {
      const ring=around(c).filter(p=>present.has(p))
      for (let mask=1;mask<(1<<ring.length);mask++) {
        const group=ring.filter((_,i)=>mask&(1<<i))
        choices.push([group,[0,2,5,8,12,16,21][group.length]])
      }
    }
  } else for (const p of ps) {
    choices.push([[p],2])
    for (let i=0;i<6;i++) {
      const a=directions[i], b=directions[(i+1)%6]
      if (!present.has(p+a)) continue
      choices.push([[p,p+a],5])
      if (face==='A') {
        choices.push([[p,p+a,p+2*a],9],[[p,p+a,p+2*a,p+3*a],13])
      } else {
        choices.push([[p,p+a,p+b],9],[[p,p+a,p+b,p+a+b],13])
      }
    }
  }
  return bestGroups(ps,choices)
}

function salmon(ps,face,tokens) {
  const points={A:[0,2,5,8,12,16,20,25],B:[0,2,4,9,11,17],C:[0,0,0,10,12,15]}
  let score=0
  for (const run of clusters(ps)) {
    if (run.some(p=>around(p).filter(q=>tokens.get(q)===2).length>2)) continue
    if (face==='D') {
      if (run.length>=3) score+=run.length+new Set(run.flatMap(around).filter(p=>tokens.has(p)&&tokens.get(p)!==2)).size
    } else score+=capped(points[face],run.length)
  }
  return score
}

function hawks(ps,face,tokens) {
  const isolated=ps.filter(p=>directions.every(d=>tokens.get(p+d)!==3))
  if (face==='A') return capped([0,2,5,8,11,14,18,22,26],isolated.length)
  const visible=new Set(), pairs=[]
  for (const p of ps) for (const d of directions.slice(0,3)) {
    const between=new Set()
    for (let n=1;n<=24;n++) {
      const q=p+n*d
      if (tokens.get(q)===3) {
        if (n>1) {
          visible.add(p)
          visible.add(q)
          pairs.push([[p,q],capped([0,4,7,9],between.size)])
        }
        break
      }
      if (tokens.has(q)) between.add(tokens.get(q))
    }
  }
  if (face==='B') return capped([0,0,5,9,12,16,20,24,28],isolated.filter(p=>visible.has(p)).length)
  return face==='C'?pairs.length*3:bestGroups(ps,pairs)
}

function foxes(ps,face,tokens) {
  const counts=area=>{
    const c=[0,0,0,0,0]
    for (const q of area) if (tokens.has(q)) c[tokens.get(q)]++
    if (face!=='A') c[4]=0
    return c
  }
  if (face==='D') {
    const pairs=[]
    for (const p of ps) for (const d of directions.slice(0,3)) {
      if (tokens.get(p+d)!==4) continue
      const c=counts(new Set([...around(p),...around(p+d)]))
      pairs.push([[p,p+d],[0,5,7,9,11][c.filter(n=>n>=2).length]])
    }
    return bestGroups(ps,pairs)
  }
  return sum(ps.map(p=>{
    const c=counts(around(p))
    if (face==='A') return c.filter(Boolean).length
    if (face==='B') return [0,3,5,7][c.filter(n=>n>=2).length]
    return Math.max(...c)
  }))
}

const scorers=[bears,elk,salmon,hawks,foxes]
function wildlife(tokens,cards) {
  const locations=[[],[],[],[],[]]
  for (const [p,a] of tokens) locations[a].push(p)
  return locations.map((ps,i)=>ps.length?scorers[i](ps,cards[i],tokens):0)
}

function corridors(cells) {
  const sizes=[0,0,0,0,0], groups=sizes.map(()=>new Map())
  for (const [origin,tile] of cells) for (const h of new Set(tile.e)) {
    const group=groups[h]
    if (group.has(origin)) continue
    const component=[origin]
    group.set(origin,component)
    for (const p of component) {
      const edges=cells.get(p).e
      for (let i=0;i<6;i++) {
        const q=p+directions[i]
        if (edges[i]!==h||group.has(q)||cells.get(q)?.e[(i+3)%6]!==h) continue
        group.set(q,component)
        component.push(q)
      }
    }
    sizes[h]=Math.max(sizes[h],component.length)
  }
  return {sizes,groups}
}

function bonus(lengths) {
  const sorted=lengths.slice().sort((a,b)=>b-a)
  const first=sorted[0], ties=sorted.filter(x=>x===first).length
  return lengths.map(x=>!x?0:x===first?(ties===1?3:ties===2?2:1):
    ties===1&&x===sorted[1]&&x>sorted[2]?1:0)
}

function standings(boards) {
  const points=boards.map(b=>b.sizes.map(()=>0))
  for (let h=0;h<5;h++) {
    const awards=bonus(boards.map(b=>b.sizes[h]))
    awards.forEach((v,i)=>points[i][h]=v)
  }
  return boards.map((b,i)=>({
    wildlife:b.animals,habitat:b.sizes,habitat_bonus:points[i],nature_tokens:b.nature,
    total:sum(b.animals)+sum(b.sizes)+sum(points[i])+b.nature
  }))
}
