function residualFeatures(x,score,prior) {
  const left=x[0],base=score+4.6*left,late=1/(1+left)
  const z=[1,left,Math.sqrt(left),prior-base,x[2],x[3],x[4],x[5],x[6],x[8],x[9],x[10],x[11],x[12],x[16],x[18],x[19],x[22],x[23]]
  let market=0
  for(let a=0;a<5;a++) {
    const j=29+9*a
    z.push(x[j+2],x[j+4])
    market+=x[j+4]
  }
  z.push(market*x[18],left*x[3],late*x[16],late*(prior-base),late*x[5],late*x[2])
  return z
}
function linearEstimate(row,w) {
  let s=0
  for(let i=0;i<w.length;i++) s+=row[i]*w[i]
  return s
}
function calibratedValue(x,score,prior,model) {
  if(!x[0]) return score
  return prior+linearEstimate(residualFeatures(x,score,prior),model)
}

function marketOptions(g,moves) {
  const seat=g.turn%4,b=g.boards[seat],left=(23-b.cells.size)/20
  const choices=Array(16).fill(null),rows=Array(16).fill(null)
  const top=moves[0].value,open=[0,0,0,0,0]
  for(const [p,c] of b.cells) if(!b.tokens.has(p)) for(const a of c.w) open[a]++
  for(const m of moves) {
    const i=m.t*4+m.w
    if(choices[i]) continue
    choices[i]=m
    const tile=g.tiles[m.t],a=g.tokens[m.w],split=Number(m.t!==m.w),delta=m.value-top
    const isNew=m.a!==null&&key(m.p)===key(m.a)
    const earns=Number(m.a!==null&&(isNew?tile:b.cells.get(key(m.a))).w.length===1)
    rows[i]=[delta,delta*left,Number(delta===0),split,split*left,split*Number(b.nature===1),
      Number(m.a===null),Number(isNew),earns,earns*left,Number(tile.w.includes(a)),tile.w.length,
      Math.min(open[a],3),Number(m.t===moves[0].t),Number(m.w===moves[0].w),
      Number(a===0),Number(a===1),Number(a===2),Number(a===3)]
    if(!b.nature&&choices[0]&&choices[5]&&choices[10]&&choices[15]) break
  }
  return {choices,rows}
}

function redrawInputs(g,moves) {
  const b=g.boards[g.turn%4],free=triple(g),left=23-b.cells.size
  const best=moves[0],max=[-100,-100,-100,-100],feasible=[0,0,0,0]
  for(const m of moves) if(m.t===m.w) {
    max[m.t]=Math.max(max[m.t],m.value)
    if(m.a!==null) feasible[m.t]=1
  }
  const freeMask=free.reduce((m,i)=>m|(1<<i),0)
  const v=[1,Math.min(3,b.nature),Number(b.nature===1),Number(left===1),left/20,
    Math.min(12,best.value),sum(feasible),sum(max)/4,Number(best.a===null),Number(best.t!==best.w),
    new Set(g.tokens).size,Number(freeMask>0),Number(free.includes(best.w)),Number(b.nature>0)]
  return [v,freeMask,max]
}

function distribution(rows,w) {
  const scores=rows.map(x=>x?linearEstimate(x,w):-Infinity)
  const peak=Math.max(...scores)
  let total=0
  for(let j=0;j<scores.length;j++) total+=(scores[j]=Math.exp(scores[j]-peak))
  for(let j=0;j<scores.length;j++) scores[j]/=total
  return scores
}
function redrawProbs(r,w) {
  const [v,free]=r
  const freeScore=free?Math.exp(linearEstimate(v,w[0])):0
  const paidScore=v[13]?Math.exp(linearEstimate(v,w[1])):0
  const total=1+freeScore+paidScore
  return [1/total,freeScore/total,paidScore/total]
}
function sampleRow(prob,rng) {
  let u=rng(1000000)/1000000,last=0
  for(let j=0;j<prob.length;j++) if(prob[j]>0){
    last=j
    u-=prob[j]
    if(u<0) return j
  }
  return last
}
function simulateReply(g,moves,rng,learned,rival) {
  const seat=g.turn%4,b=g.boards[seat]
  if(learned.redraw&&g.bag.length>=8&&(b.nature||triple(g).length)) {
    const r=redrawInputs(g,moves)
    const draw=sampleRow(redrawProbs(r,learned.redraw),rng)
    if(draw) {
      const slots=draw===1?undefined:[0,1,2,3]
      wipe(g,slots,rng)
      moves=rankMoves(g,seat,{quick:true,rng,split:true})
    }
  }
  const {choices,rows}=marketOptions(g,moves)
  const p=distribution(rows,learned.pick)
  if(rival) {
    const s=rival.style
    for(let i=0;i<16;i++) if(choices[i]){
      const m=choices[i],a=g.tokens[m.w],t=g.tiles[m.t].e
      const need=rival.combo[a]*(1+s[4])+.5*(rival.growth[t[0]]+rival.growth[t[3]])*(1+s[3])
      p[i]*=Math.exp(.45*need+s[6]*.2*rows[i][0]+s[5]*.25*Number(m.t!==m.w))
    }
    const total=sum(p)
    for(let i=0;i<16;i++) p[i]/=total
  }
  return choices[sampleRow(p,rng)]
}

// Compute the final player's best share of first place for each tile, species and token cost.
function lastShares(g) {
  const b=g.boards[3]
  const grid=Array.from({length:3},()=>Array.from({length:4},()=>Array(5).fill(0)))
  const boards=g.boards.slice()
  boards[3]={...b,nature:0}
  for(let a=0;a<5;a++) finalChoice({...g,boards,tokens:[a,a,a,a]},grid,b.nature)
  return [0,1].map(cost=>grid[cost].map((row,w)=>row.map((v,a)=>{
    let best=v
    if(b.nature>cost) for(let t=0;t<4;t++) if(t!==w)
      best=Math.max(best,grid[cost+1][t][a])
    return best
  })))
}

function lastRedraw(g) {
  const free=triple(g),b=g.boards[3]
  if(!b.nature&&!free.length||g.bag.length<8||g.held.length>8) return null
  const scores=lastShares(g),keep=Math.max(...g.tokens.map((a,j)=>scores[0][j][a]))
  if(keep===1) return null
  const counts=Array(5).fill(0)
  for(const a of g.bag) counts[a]++
  const freeMask=free.reduce((v,i)=>v|(1<<i),0)
  let best=keep,choice=null
  for(let mask=1;mask<16;mask++){
    const cost=Number(mask!==freeMask)
    if(cost>b.nature) continue
    const slots=[],animals=g.tokens.slice(),row=scores[cost]
    let held=0,value=0
    for(let j=0;j<4;j++) {
      if(mask&(1<<j)) slots.push(j)
      else held=Math.max(held,row[j][animals[j]])
    }
    function visit(i,prob,current) {
      if(i===slots.length) {
        // A forced additional refresh is worth at least zero. This gives a lower bound.
        if(!animals.every(a=>a===animals[0])) value+=prob*current
        return
      }
      const j=slots[i]
      for(let a=0;a<5;a++) if(counts[a]) {
        const p=counts[a]/(g.bag.length-i)
        counts[a]--
        animals[j]=a
        visit(i+1,prob*p,Math.max(current,row[j][a]))
        counts[a]++
      }
    }
    visit(0,1,held)
    if(value>best+1e-9) {
      best=value
      choice={slots:cost?slots:null,winShareFloor:best,keep}
    }
  }
  if(choice||keep>0) return choice
  return redrawPlan(g,true)
}
