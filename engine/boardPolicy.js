const boardSchema='hex-policy-v1'
const nodeWidth=23

function marketPressure(g) {
  const seats=[]
  for (let step=1;step<4 && g.turn+step<80;step++) {
    const seat=(g.turn+step)%4
    const best=new Map()
    for (const m of rankMoves(g,seat,{style:'greedy'})) {
      const pair=4*m.t+m.w
      if (!best.has(pair)) best.set(pair,m)
    }
    seats.push([...best.values()])
  }
  return Array.from({length:16},(_,id)=>{
    const t=id>>2,w=id%4
    let tile=0,animal=0,next=0,loss=0
    seats.forEach((list,i)=>{
      const top=list[0].value
      const gap=Math.min(10,top-list.find(m=>m.t!==t&&m.w!==w).value)
      const weight=1/(i+1)
      tile+=weight*Number(list.some(m=>m.t===t&&m.value===top))
      animal+=weight*Number(list.some(m=>m.w===w&&m.value===top))
      if (!i) next=gap
      loss+=weight*gap
    })
    return [tile/2,animal/2,next/5,loss/5]
  })
}

function habitatOptions(b,p,tile) {
  const connected=new Map()
  let blocked=0,bridges=0,joined=0,open=0,closed=0
  for (let i=0;i<6;i++) {
    const q=p+directions[i],cell=b.cells.get(q),h=tile.e[i]
    if (!cell) {open++; continue}
    const other=cell.e[(i+3)%6]
    if (other!==h) {
      if (b.groups[other].get(q).length===b.sizes[other]) blocked++
      continue
    }
    if (!connected.has(h)) connected.set(h,new Set())
    connected.get(h).add(b.groups[h].get(q))
  }
  for (const [h,parts] of connected) {
    if (parts.size>1) {
      bridges+=parts.size-1
      joined+=sum([...parts].map(c=>c.length))
    }
    const hasExit=(q,cell)=>directions.some((d,i)=>cell.e[i]===h&&q+d!==p&&!b.cells.has(q+d))
    if (!hasExit(p,tile)&&![...parts].some(c=>c.some(q=>hasExit(q,b.cells.get(q))))) closed++
  }
  return [bridges,joined/10,blocked/3,open/6,closed]
}

function animalOptions(cells,tokens,kind,face) {
  const ps=[]
  for (const [p,a] of tokens) if (a===kind) ps.push(p)
  const groups=clusters(ps), ready=new Set(),future=new Set()
  const goal=kind===0?({A:2,B:3,C:3,D:4})[face]:({A:7,B:5,C:5,D:3})[face]
  let complete=0,stalled=0,longest=0
  const degree=p=>directions.reduce((n,d)=>n+Number(tokens.get(p+d)===kind),0)
  const byPos=new Map()
  for (const group of groups) for (const p of group) byPos.set(p,group)
  const invalid=new Set(kind===2?groups.filter(c=>c.some(p=>degree(p)>2)):[])
  for (const group of groups) {
    if (invalid.has(group)) {stalled++;continue}
    longest=Math.max(longest,group.length)
    if (kind===0?group.length===goal:group.length>=goal) complete++
    if (!kind && group.length>=goal) continue
    let canGrow=false
    for (const p of group) {
      if (kind===2&&degree(p)>=2) continue
      for (const q of around(p)) {
        if (tokens.has(q)) continue
        const near=around(q).filter(k=>byPos.has(k))
        const touched=new Set(near.map(k=>byPos.get(k)))
        if (kind===2) {
          if (near.length>2||near.some(k=>degree(k)>=2||invalid.has(byPos.get(k)))) continue
        } else if (1+sum([...touched].map(c=>c.length))>goal) continue
        if (!cells.has(q)) future.add(q)
        else if (cells.get(q).w.includes(kind)) ready.add(q)
        else continue
        canGrow=true
      }
    }
    if (!canGrow&&group.length<goal) stalled++
  }
  const score=kind===0?bears(ps,face):salmon(ps,face,tokens)
  return [score/12,complete/3,longest/goal,ready.size/3,future.size/12,stalled/3]
}

// Concatenated self and neighbor sums implement one shared graph convolution.
function nodeInput(cells,tokens,p) {
  const x=Array(nodeWidth).fill(0)
  if (p===null) return x
  x[22]=1
  const read=(q,offset,scale)=>{
    if (tokens.has(q)) x[offset+tokens.get(q)]+=scale
    else for (const a of cells.get(q).w) x[offset+5+a]+=scale
  }
  read(p,0,1)
  directions.forEach((d,i)=>{
    const q=p+d
    if (!cells.has(q)) { x[20]+=1/6; return }
    read(q,10,1/3)
    if (cells.get(p).e[i]===cells.get(q).e[(i+3)%6]) x[21]+=1/3
  })
  return x
}

function boardInputs(g,moves,base=policyInputs(g,moves),pressure=marketPressure(g)) {
  const b=g.boards[g.turn%4],bag=[0,0,0,0,0]
  for (const a of g.bag) bag[a]++
  const counts=bag.map(n=>n/20)
  const before=[0,2].map(a=>animalOptions(b.cells,b.tokens,a,g.cards[a]))
  return moves.map((m,i)=>{
    const p=key(m.p),q=m.a===null?null:key(m.a),a=g.tokens[m.w]
    const tile=orient(g.tiles[m.t],m.r),cells=new Map(b.cells),tokens=new Map(b.tokens)
    cells.set(p,tile)
    if (q!==null) tokens.set(q,a)
    const supply=tile.w.map(k=>counts[k])
    const x=[...base[i],...counts,counts[a],sum(supply)/supply.length,
      ...habitatOptions(b,p,tile),...pressure[m.t*4+m.w]]
    for (const [j,k] of [0,2].entries()) {
      const after=animalOptions(cells,tokens,k,g.cards[k])
      const delta=after.map((v,t)=>v-before[j][t])
      x.push(...delta,delta[3]*counts[k],delta[4]*counts[k])
    }
    x.push(...nodeInput(cells,tokens,p),...nodeInput(cells,tokens,q))
    return x
  })
}

function boardEmbeddings(x,model) {
  const [w,b]=model.graph, n=x.length-2*nodeWidth
  check(n===model.features&&w[0].length===nodeWidth,'Incompatible board features')
  return [...x.slice(0,n),...dense(x.slice(n,n+nodeWidth),w,b),...dense(x.slice(n+nodeWidth),w,b)]
}
