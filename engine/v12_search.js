function addedWildlife(b,cards,positions,p,a) {
  const tokens=new Map(b.tokens)
  tokens.set(p,a)
  let gain=scorers[a]([...positions[a],p],cards[a],tokens)-b.animals[a]
  if (a!==4&&positions[4].length&&directions.some(d=>tokens.get(p+d)===4))
    gain+=foxes(positions[4],cards[4],tokens)-b.animals[4]
  if (a!==2&&cards[2]==='D'&&positions[2].length>=3&&directions.some(d=>tokens.get(p+d)===2))
    gain+=salmon(positions[2],cards[2],tokens)-b.animals[2]
  if (a!==3&&cards[3]==='D'&&positions[3].length>=2)
    gain+=hawks(positions[3],cards[3],tokens)-b.animals[3]
  return gain
}
const widths=new Map([[16,6],[48,8],[96,12],[200,24],[400,24],[800,24],[1600,24]])
function validateBudget(n) {
  check(widths.has(n),'Choose a search budget from the list.')
}
function corridorChange(b,pos,edges) {
  const links=new Map()
  for (let i=0;i<6;i++) {
    const q=pos+directions[i],h=edges[i]
    if (b.cells.get(q)?.e[(i+3)%6]!==h) continue
    if (!links.has(h)) links.set(h,new Set())
    links.get(h).add(b.groups[h].get(q))
  }
  const delta=[]
  for (const [h,components] of links) {
    let length=1
    for (const part of components) length+=part.length
    if (length>b.sizes[h]) delta.push([h,length])
  }
  return delta
}

const quickCache=new WeakMap()
function rankMoves(g,seat,{block=false,quick=false,split=false,finish=false,rng,style='value'}={}) {
  const b=g.boards[seat], late=b.cells.size>=18
  const turnsLeft=23-b.cells.size
  const linear=style==='greedy'||turnsLeft===1
  const locations=[[],[],[],[],[]]
  for(const [p,a] of b.tokens) locations[a].push(p)
  const boardSizes=b.sizes.map((_,h)=>g.boards.map(other=>other.sizes[h]))
  const base=boardSizes.map(bonus), cache=new Map()
  function award(h,n) {
    const id=32*h+n
    if (!cache.has(id)) {
      const lengths=boardSizes[h].slice()
      lengths[seat]=n
      const next=bonus(lengths)
      cache.set(id,{own:next[seat]-base[h][seat],loss:base[h][g.me]-next[g.me]})
    }
    return cache.get(id)
  }
  const giftCache=quick&&quickCache.get(b)
  const gifts=giftCache&&giftCache.cards===g.cards&&giftCache.linear===linear?giftCache.gifts:new Map(), available=[]
  if(quick&&!giftCache) quickCache.set(b,{cards:g.cards,linear,gifts})
  for (const [q,cell] of b.cells) if (!b.tokens.has(q)) available.push([q,cell])
  function tokenValue(q,animal) {
    const id=q*8+animal
    if (!gifts.has(id)) {
      let v=addedWildlife(b,g.cards,locations,q,animal)
      if (!linear) {
        v+=.35
        if (animal===0&&v===.35&&directions.every(d=>b.tokens.get(q+d)!==0)) v+=1.2
        if (animal===4) v+=around(q).filter(k=>!b.tokens.has(k)).length*.1
        if (animal===2&&around(q).filter(k=>b.tokens.get(k)===2).length<=1) v+=.3
      }
      gifts.set(id,v)
    }
    return gifts.get(id)
  }
  const existing=new Map()
  for (const animal of new Set(g.tokens)) {
    let top={q:null,v:0}
    for (const [q,cell] of available) if (cell.w.includes(animal)) {
      const v=tokenValue(q,animal)+Number(cell.w.length===1)
      if (v>top.v||v===top.v&&(!finish||cell.w.length===1)) top={q,v}
    }
    existing.set(animal,top)
  }
  const positions=[...b.frontier]
  if (quick&&positions.length>labSpots) {
    for (let i=0;i<labSpots;i++) {
      const j=i+rng(positions.length-i)
      const tmp=positions[i]
      positions[i]=positions[j]
      positions[j]=tmp
    }
    positions.length=labSpots
  }
  const moves=[]
  for (let t=0;t<4;t++) {
    const tile=g.tiles[t]
    const variants=Array.from({length:tile.w.length===1?1:6},(_,r)=>orient(tile,r).e)
    for (const pos of positions) {
      const links=around(pos).filter(q=>b.cells.has(q)).length
      let best=-Infinity, rotation=0, loss=0, areas=[]
      for (let r=0;r<variants.length;r++) {
        let value=0, denied=0
        const lost=[]
        for (const [h,n] of corridorChange(b,pos,variants[r])) {
          const change=award(h,n)
          value+=n-b.sizes[h]+change.own*(linear?1:1-(turnsLeft-1)/25)
          if (block&&late&&change.loss>0) {
            denied+=change.loss
            lost.push(h)
          }
        }
        if (value+denied*50>best+loss*50) {
          best=value
          rotation=r
          loss=denied
          areas=lost
        }
      }
      for (let w=0;w<4;w++) {
        if (!legalPair(b,t,w)||quick&&!split&&w!==t) continue
        const kind=g.tokens[w]
        let {q,v}=existing.get(kind)
        if (tile.w.includes(kind)) {
          const newValue=tokenValue(pos,kind)+Number(tile.w.length===1)
          if (newValue>v||newValue===v&&(!finish||tile.w.length===1)) { q=pos; v=newValue }
        }
        const future=linear?0:links*.07+(q!==pos?tile.w.length*.09:0)+(q!==null ? .08 : 0)
        moves.push({t,w,r:rotation,p:point(pos),a:q===null?null:point(q),
          value:best*(style==='builder'?1.4:1)+v-Number(t!==w)+future,loss,areas})
      }
    }
  }
  return moves.sort((a,b)=>b.value-a.value)
}
function shortlist(moves,width) {
  const first=[],rest=[],pairs=new Set()
  for (const move of moves) {
    const pair=move.t*4+move.w
    if (pairs.has(pair)) rest.push(move)
    else { first.push(move); pairs.add(pair) }
  }
  const keep=first.slice(0,Math.ceil(width/2))
  return keep.concat(first.slice(keep.length).concat(rest).sort((a,b)=>b.value-a.value).slice(0,width-keep.length))
    .sort((a,b)=>b.value-a.value)
}
function blockMove(g) {
  const seat=g.turn%4, target=rankMoves(g,g.me)[0]
  const moves=rankMoves(g,seat,{block:true})
  const contested=moves.filter(m=>m.loss>0)
  if (contested.length) {
    const priority=m=>m.value+2*m.loss+2*(m.t===target.t)+(m.w===target.w)
    return contested.reduce((a,b)=>priority(a)>=priority(b)?a:b)
  }
  const w=legalPair(g.boards[seat],target.t,target.w)?target.w:target.t
  return {...moves.find(m=>m.t===target.t&&m.w===w),partial:w!==target.w}
}

function leafValue(g,seat,neural=false,value=null) {
  const scores=standings(g.boards).map((s,i)=>{
    const b=g.boards[i], left=23-b.cells.size
    if (!left) return s.total
    if (neural&&value) return graphPrediction(valueInputs(g,i,s),s.total,valueGraph(b),value)
    if (neural) return neuralPoints(valueInputs(g,i,s),s.total)
    let space=0, singles=0
    for (const [p,cell] of b.cells) {
      if (!b.tokens.has(p)) space+=cell.w.length
      if (b.tokens.get(p)===0&&directions.every(d=>b.tokens.get(p+d)!==0)) singles++
    }
    const potential=Math.min(space,9)*.15+(g.cards[0]==='A'?singles*.85:0)
    return s.total+left*4.6+Math.min(1,left/3)*potential
  })
  return scores[seat]-Math.max(...scores.filter((_,i)=>i!==seat))
}
function branch() {
  return {visits:0,total:0,children:[]}
}
function explore(node,limit) {
  const width=Math.min(limit,Math.ceil(2.5*Math.sqrt(node.visits+1)))
  if (node.children.length<width) {
    node.children.push(branch())
    return node.children.length-1
  }
  let best=-Infinity,index=0
  for (let i=0;i<width;i++) {
    const c=node.children[i]
    const score=c.total/c.visits+5*Math.sqrt(Math.log(node.visits+1)/c.visits)
    if (score>best) { best=score; index=i }
  }
  return index
}
function search(g,budget,progress=()=>{},neural=g.mode==='neural'||g.mode==='policy',guided=g.mode==='policy',training=null,model=typeof sessionPolicy==='undefined'?policyWeights:sessionPolicy) {
  validateBudget(budget)
  if (guided) check(neural&&(budget>=200||((training||model?.leagueBudget)&&budget===48)),'Policy search needs an MCTS budget.')
  const seat=g.turn%4, tree=guided||budget>=200, root=branch()
  const tactics=guided&&!training&&model?.win
  if(tactics&&g.turn===79) return finalChoice(g)
  const ranked=rankMoves(g,seat)
  const adapt=tactics&&model.adapt
  const strategy=tactics&&model.strategy
  const plan=tactics&&model.plan&&g.turn<76?(strategy?strategyRoot(g,ranked,model,budget):planRoot(g,ranked,model.plan,budget,adapt)):null
  const options=plan?plan.moves:shortlist(ranked,guided?24:widths.get(budget))
  if(training) model=training.model
  const graph=guided&&model?.kind===boardSchema
  const inputs=guided?(graph?boardInputs(g,options,undefined,plan?.pressure):policyInputs(g,options)):null
  if(plan) inputs.forEach((row,i)=>{row[5]=Math.min(23,i)/23})
  const inner=graph?policyWeights:model
  const value=graph?model.value:null
  if(value) check(value.kind===graphValueSchema,"Unknown value model")
  const prior=guided?policyPrior(inputs,model,training?.rng):null
  if(plan) {
    for(let i=0;i<prior.length;i++) prior[i]*=Math.exp(.55*plan.adjust[i])
    const normalizer=sum(prior)
    for(let i=0;i<prior.length;i++) prior[i]/=normalizer
  }
  const seed=(g.seed^Math.imul(g.turn+1,0x7f4a7c15))>>>0
  const pile=g.pile.slice().sort((a,b)=>deck.indexOf(a)-deck.indexOf(b))
  const bag=g.bag.slice().sort()
  let alive=options.map((_,i)=>i),round=0,batch=0
  const samples=options.map(()=>({visits:0,total:0}))
  const rounds=Math.ceil(Math.log2(alive.length))
  const widening=strategy&&plan
  let active=prior
  for (let i=0;i<budget;i++) {
    if (tree && i%40===0) progress(seat,i,budget)
    if (!tree && i>=Math.floor(budget*(round+1)/rounds)&&alive.length>1) {
      const mean=j=>samples[j].total/samples[j].visits
      alive.sort((a,b)=>mean(b)-mean(a))
      alive=alive.slice(0,Math.ceil(alive.length/2))
      round++
      batch=i
    }
    if(widening){
      const width=Math.min(options.length,strategicWidth(i+1))
      if(active.length!==width) active=prior.slice(0,width)
    }
    const choice=guided?puct(root,active,true):tree?explore(root,options.length):alive[(i-batch)%alive.length]
    const path=tree?[root,root.children[choice]]:[samples[choice]]
    const replicate=tactics?root.children[choice].visits:tree?i:batch+Math.floor((i-batch)/alive.length)
    const rng=randomSource(seed+Math.imul(replicate+1,104729))
    const sim={...g,fastBoard:true,trackProfiles:false,pile:pile.slice(),bag:bag.slice(),boards:g.boards.slice(),tiles:g.tiles.slice(),
      tokens:g.tokens.slice(),held:g.held.slice()}
    place(sim,options[choice],rng)
    const extend=plan&&replicate%4===3&&g.turn<64
    const complete=strategy&&replicate%16===15
    const end=complete?80:Math.min(80,g.turn+(extend?20:12))
    while (sim.turn<end) {
      const actor=sim.turn%4
      const response=adapt?.pick&&actor!==seat&&sim.turn-g.turn<4
      const moves=rankMoves(sim,actor,{quick:true,rng,split:response||tactics&&sim.turn>=56})
      if(response) {
        place(sim,simulateReply(sim,moves,rng,adapt,plan?.profiles?.[actor]),rng)
        continue
      }
      let j=0
      if (actor===seat&&tree) {
        const node=path.at(-1)
        j=guided?puct(node,policyPrior(policyInputs(sim,moves.slice(0,6)),inner)):explore(node,Math.min(6,moves.length))
        path.push(node.children[j])
      } else if (actor!==seat&&rng(5)===0) j=rng(3)
      place(sim,moves[j],rng)
    }
    const reward=(tactics?tacticalValue(sim,seat,tactics,adapt,strategy,plan?.risk):leafValue(sim,seat,neural,value))+(plan?.adjust[choice]??0)*(strategy?.level===10 ? .30 : .22)
    for (const node of path) {node.visits++; node.total+=reward}
  }
  if (tree) progress(seat,budget,budget)
  const best=tree?root.children.reduce((a,c,j)=>c.visits>root.children[a].visits?j:a,0):
    alive.reduce((a,j)=>samples[j].total/samples[j].visits>samples[a].total/samples[a].visits?j:a,alive[0])
  if (training) {
    const visits=root.children.map(c=>c.visits)
    training.record(inputs,visits)
    if(g.turn<48) {
      let pick=training.rng(budget-options.length)
      for(let i=0;i<visits.length;i++) if((pick-=visits[i]-1)<0) return options[i]
    }
  }
  return options[best]
}
