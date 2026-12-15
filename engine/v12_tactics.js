function winDistribution(rows,left,model) {
  const s=Math.max(.25,left)
  const logits=rows.map(({x,total,prior})=>{
    const input=[prior,total+4.6*x[0],x[2],x[4],x[5],x[8],x[9],x[10],x[11],x[12],x[16],x[18],
                 x[19],x[20],x[21],x[22],x[23],x[33],x[42],x[51],x[60],x[69]]
    const w=model.weights
    let z=0
    for(let j=0;j<22;j++) {
      const weight=w[j]+w[j+22]/Math.sqrt(s)+w[j+44]*s/20+(j===0?w[66]/s:0)
      z+=weight*input[j]/model.scale[j]
    }
    return z
  })
  const peak=Math.max(...logits)
  const p=logits.map(z=>Math.exp(z-peak)),total=sum(p)
  return p.map(v=>v/total)
}

function outcome(points,nature,seat) {
  const ranks=points.map((n,i)=>n*100+nature[i])
  const winner=Math.max(...ranks)
  return ranks[seat]===winner?1/ranks.filter(v=>v===winner).length:0
}

function tacticalValue(g,seat,model,adapt,strategy,risk=0) {
  const scores=standings(g.boards),left=(80-g.turn)/4
  const rows=scores.map((s,i)=>{
    if(!left) return {prior:s.total}
    const x=valueInputs(g,i,s)
    return {x,total:s.total,prior:neuralPoints(x,s.total)}
  })
  const points=rows.map(r=>left&&adapt?.leaf?calibratedValue(r.x,r.total,r.prior,adapt.leaf):r.prior)
  const margin=points[seat]-Math.max(...points.filter((_,i)=>i!==seat))
  if(strategy) {
    const modelWin=strategy.useOutcome?strategy.outcome:model
    const chance=left?winDistribution(rows,left,modelWin)[seat]:outcome(points,scores.map(s=>s.nature_tokens),seat)
    const weight=left?.40+.12*Math.abs(risk):.62
    const bounded=Math.max(-10,Math.min(10,margin))
    return (1-weight)*(.75*margin+.25*bounded)+weight*(chance-.25)*(9+3*Math.sqrt(left))
      +.16*risk*Math.abs(chance-.25)*Math.min(5,Math.abs(margin))
  }
  if(!left) return margin+6*outcome(points,scores.map(s=>s.nature_tokens),seat)
  const win=winDistribution(rows,left,model)[seat]
  return .72*margin+.28*(win-.25)*(8+3*Math.sqrt(left))
}

function finalChoice(g,grid,available) {
  const seat=g.turn%4,b=g.boards[seat],scores=standings(g.boards)
  const base=scores.map(s=>s.total),nature=scores.map(s=>s.nature_tokens)
  const sizes=b.sizes.map((_,h)=>g.boards.map(v=>v.sizes[h]))
  const options=rankMoves(g,seat,{finish:true})
  let best=null,utility=-Infinity
  const distinct=new Set()
  for(const m of options) {
    const tile=g.tiles[m.t],a=g.tokens[m.w],pos=key(m.p)
    const id=pos*64+m.t*16+a*2+Number(m.t!==m.w)
    if(distinct.has(id)) continue
    distinct.add(id)
    const q=m.a===null?null:key(m.a)
    const earned=Number(q!==null&&(q===pos?tile:b.cells.get(q)).w.length===1)
    const cost=Number(m.t!==m.w)
    nature[seat]=b.nature+earned-cost
    const tokens=new Map(b.tokens)
    if(q!==null) tokens.set(q,a)
    const gain=sum(wildlife(tokens,g.cards))-sum(b.animals)+earned-cost
    for(let r=0;r<(tile.w.length===1?1:6);r++) {
      const points=base.slice()
      points[seat]+=gain
      for(const [h,n] of corridorChange(b,pos,orient(tile,r).e)) {
        const lengths=sizes[h].slice()
        lengths[seat]=n
        points[seat]+=n-b.sizes[h]
        const awards=bonus(lengths)
        for(let j=0;j<4;j++) points[j]+=awards[j]-scores[j].habitat_bonus[h]
      }
      if(grid) {
        for(let c=0;c<=Math.min(2,available);c++){
          const net=available-c
          points[seat]+=net
          nature[seat]=earned+net
          grid[c][m.t][a]=Math.max(grid[c][m.t][a],outcome(points,nature,seat))
          points[seat]-=net
        }
        continue
      }
      const margin=points[seat]-Math.max(...points.slice(0,3))
      const u=1000*outcome(points,nature,seat)+margin+.01*points[seat]+.0001*nature[seat]
      if(u>utility) {utility=u;best={...m,r}}
    }
  }
  return best
}

// Estimate the best immediate score after replacing a subset of market animals.
function redrawPlan(g,protect=true,finish=false) {
  if(finish&&g.turn===79) return lastRedraw(g)
  const seat=g.turn%4,b=g.boards[seat],left=23-b.cells.size,free=triple(g)
  if((!free.length&&!b.nature)||g.bag.length<8||g.held.length>8) return null
  const table=Array.from({length:4},()=>Array(5).fill(-Infinity))
  const boards=g.boards.slice()
  boards[seat]={...b,nature:0}
  for(let a=0;a<5;a++) {
    const temp={...g,boards,tokens:[a,a,a,a]}
    for(const m of rankMoves(temp,seat,{style:'greedy'}))
      table[m.t][a]=Math.max(table[m.t][a],m.value)
  }
  const counts=[0,0,0,0,0]
  for(const a of g.bag) counts[a]++
  const bestAnimal=counts.map((_,a)=>Math.max(...table.map(row=>row[a])))
  const values=allow=>table.map(row=>row.map((v,a)=>allow?Math.max(v,bestAnimal[a]-1):v))
  const now=values(b.nature>0)
  const keep=Math.max(...g.tokens.map((a,i)=>now[i][a]))
  let result=null,best=0
  const paid=values(b.nature>1)
  const freeMask=free.reduce((s,i)=>s|(1<<i),0)
  for(let mask=1;mask<16;mask++) {
    const cost=Number(mask!==freeMask)
    if(cost>b.nature) continue
    const matrix=cost?paid:now
    const slots=[]
    let other=-Infinity
    for(let i=0;i<4;i++) {
      if(mask&(1<<i)) slots.push(i)
      else other=Math.max(other,matrix[i][g.tokens[i]])
    }
    let expected=0,mass=0
    const animals=g.tokens.slice()
    function visit(j,chance,score) {
      if(j===slots.length) {
        if(animals.every(v=>v===animals[0])) return
        expected+=chance*score
        mass+=chance
        return
      }
      const id=slots[j]
      for(let a=0;a<5;a++) if(counts[a]) {
        const prob=counts[a]/(g.bag.length-j)
        counts[a]--
        animals[id]=a
        visit(j+1,chance*prob,Math.max(score,matrix[id][a]))
        counts[a]++
      }
    }
    visit(0,1,other)
    if(!mass) continue
    const gain=expected/mass-cost-keep
    const reserve=left===1?0:cost?(b.nature===1?.65:.3):.08
    if(gain-reserve>best+1e-7) {
      best=gain-reserve
      result={slots:cost?slots:null,gain,keep}
    }
  }
  if(result&&protect&&g.turn===79) {
    const end=copyGame(g)
    place(end,finalChoice(g),drawRandom(end))
    const winners=publicState(end).winners
    if(winners.length===1&&winners[0]===seat) return null
  }
  return result
}

function redrawTurn(g,recorded,protect=true,finish=false) {
  const changes=[]
  for(let i=0;i<2;i++) {
    const plan=recorded?recorded[i]:redrawPlan(g,protect,finish)
    if(!plan) break
    wipe(g,plan.slots??undefined,drawRandom(g))
    changes.push({slots:plan.slots})
    if(!g.boards[g.turn%4].nature&&!triple(g).length) break
  }
  return changes
}
