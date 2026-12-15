function observedProfile(g,seat) {
  return g.profiles?.[seat]??[0,0,0,0,0,0]
}
function trackPick(g,i,b,after,m) {
  const old=observedProfile(g,i),n=after.cells.size-3
  const action=[Number(m.w!==m.t),Number(m.a===null),sum(after.animals)-sum(b.animals),
    sum(after.sizes)-sum(b.sizes),Number(g.held.length>0),Number(m.a!==null&&key(m.a)===key(m.p))]
  const history=g.profiles?.slice()??Array(4)
  history[i]=action.map((v,j)=>old[j]+(v-old[j])/Math.min(n,8))
  g.profiles=history
}

// Shortest open routes between disconnected habitat components, up to three new cells.
function bridgePaths(b,supply) {
  const ports=Array.from({length:5},()=>new Map())
  const result=Array(5).fill(0)
  for(const p of b.frontier) for(let j=0;j<6;j++) {
    const q=p+directions[j],t=b.cells.get(q)
    if(!t) continue
    const h=t.e[(j+3)%6],group=b.groups[h].get(q)
    if(!ports[h].has(group)) ports[h].set(group,new Set())
    ports[h].get(group).add(p)
  }
  const mass=sum(supply.pairs)
  if(!mass) return result
  for(let h=0;h<5;h++) {
    const parts=[...ports[h]]
    if(parts.length<2) continue
    let copies=0
    for(let k=0;k<5;k++) copies+=supply.pairs[5*Math.min(k,h)+Math.max(k,h)]
    for(let a=0;a<parts.length;a++) for(let c=0;c<a;c++){
      const [A,U]=parts[a],[B,V]=parts[c]
      let steps=4
      for(const p of U) {
        if(V.has(p)){steps=1;break}
        for(const d of directions){
          if(V.has(p+d)){steps=Math.min(steps,2);break}
          if(steps>3&&!b.cells.has(p+d)&&directions.some(f=>V.has(p+d+f))) steps=3
        }
      }
      if(steps>3||copies<steps||23-b.cells.size<steps) continue
      const gain=Math.max(0,A.length+B.length-b.sizes[h])
      result[h]=Math.max(result[h],gain*(copies/mass)**(.5*steps)/steps)
    }
  }
  return result
}
function comboPaths(b,cards,supply) {
  const moves=[],tokens=new Map(b.tokens),base=sum(b.animals),out=Array(5).fill(0)
  if(b.cells.size>=22) return out
  for(const [p,t] of b.cells) if(!tokens.has(p)) for(const a of t.w) if(supply.animals[a]){
    tokens.set(p,a)
    const gain=sum(wildlife(tokens,cards))-base
    tokens.delete(p)
    moves.push({p,a,gain})
  }
  for(let i=0;i<moves.length;i++) for(let j=0;j<i;j++){
    const u=moves[i],v=moves[j]
    if(u.p===v.p||u.a===v.a&&supply.animals[u.a]<2) continue
    tokens.set(u.p,u.a);tokens.set(v.p,v.a)
    const gain=sum(wildlife(tokens,cards))-base-Math.max(0,u.gain)-Math.max(0,v.gain)
    tokens.delete(u.p);tokens.delete(v.p)
    if(gain<=0) continue
    const w=gain*Math.sqrt(supply.animals[u.a]*(supply.animals[v.a]-Number(v.a===u.a)))/20
    out[u.a]=Math.max(out[u.a],w)
    out[v.a]=Math.max(out[v.a],w)
  }
  return out
}
function marketVector(g,skip) {
  const v=Array(15).fill(0)
  for(let j=0;j<4;j++){
    if(j!==skip?.w&&g.tokens[j]!=null) v[g.tokens[j]]++
    if(j!==skip?.t&&g.tiles[j]) {
      for(const h of new Set(g.tiles[j].e)) v[5+h]++
      for(const a of g.tiles[j].w) v[10+a]++
    }
  }
  return v
}
function tableRow(g,i,supply,market,precomputed) {
  const b=g.boards[i],x=precomputed??planInputs(g,i,b,supply)
  const total=x[3]+x[4]+x[5]+x[6]
  const gaps=b.sizes.map((n,h)=>n-Math.max(...g.boards.map((o,j)=>j===i?0:o.sizes[h])))
  const slots=Array(5).fill(0)
  for(const [p,t] of b.cells) if(!b.tokens.has(p)) for(const a of t.w) slots[a]++
  const route=bridgePaths(b,supply),combo=comboPaths(b,g.cards,supply)
  return [...x,...b.sizes,...gaps,...slots,...b.animals,...supply.animals,...market,
    ...observedProfile(g,i),...route,...combo,total,Number(i===g.turn%4)]
}
function graphMessages(b) {
  const {nodes,edges}=valueGraph(b)
  return nodes.map((x,i)=>{
    const neigh=Array(26).fill(0)
    for(const j of edges[i]) for(let k=0;k<26;k++) neigh[k]+=nodes[j][k]/3
    return x.concat(neigh)
  })
}
function projectNet(v,w,b) {
  const out=Float64Array.from(b)
  for(let i=0;i<v.length;i++) if(v[i]){
    const a=v[i],row=w[i]
    for(let j=0;j<b.length;j++) out[j]+=row[j]*a
  }
  return out
}
function normalizeLogits(z) {
  const max=Math.max(...z),p=z.map(v=>Math.exp(v-max)),s=sum(p)
  return p.map(v=>v/s)
}
function hexEmbedding(b,net) {
  const [w,bias]=net.weights,pool=Array(10).fill(0)
  for(const node of graphMessages(b)) {
    const h=projectNet(node,w,bias)
    for(let j=0;j<10;j++) pool[j]+=Math.max(0,h[j])/6
  }
  return pool
}
function tableForward(rows,emb,net) {
  const [,,A,c,Q,q,K,k,B,d]=net.weights
  const u=rows.map((x,i)=>{
    const features=x.map((v,j)=>(v-net.mean[j])/net.std[j]).concat(emb[i])
    return Array.from(projectNet(features,A,c),Math.tanh)
  })
  const keys=u.map(z=>projectNet(z,K,k))
  return u.map((z,i)=>{
    const query=projectNet(z,Q,q)
    const attention=normalizeLogits(keys.map((r,j)=>i===j?-1e4:linearEstimate(r,query)/Math.sqrt(8)))
    const context=Array(32).fill(0)
    for(let j=0;j<4;j++) for(let t=0;t<32;t++) context[t]+=attention[j]*u[j][t]
    return Array.from(projectNet(z.concat(context),B,d))
  })
}
function tableAnalysis(g,model,skip=null,supply=supplyProfile(g),cached=null,seat=-1,own=null,profile=true) {
  const net=model.strategy,market=marketVector(g,skip)
  const rows=g.boards.map((b,i)=>{
    if(!cached||i===seat) return tableRow(g,i,supply,market,i===seat?own:null)
    const z=cached.rows[i].slice()
    z.splice(90,15,...market)
    const gaps=b.sizes.map((s,h)=>s-Math.max(...g.boards.map((o,j)=>j===i?0:o.sizes[h])))
    z.splice(70,5,...gaps)
    z[6]=sum(b.sizes.map((v,h)=>bonus(g.boards.map(o=>o.sizes[h]))[i]))
    z[7]=gaps.filter(v=>v===-1).length
    z[8]=gaps.filter(v=>v>1).length
    z[9]=gaps.filter(v=>v===0).length
    z[121]=z[3]+z[4]+z[5]+z[6]
    z[122]=Number(i===g.turn%4)
    return z
  })
  if(!profile) for(const r of rows) r.fill(0,105,111)
  const emb=g.boards.map((b,i)=>cached&&i!==seat?cached.emb[i]:hexEmbedding(b,net))
  const raw=tableForward(rows,emb,net)
  const scale=Math.sqrt((80-g.turn)/4)+1
  const prior=rows.map(x=>forecast(x,x[121],model.plan))
  const scores=raw.map((v,i)=>prior[i]+scale*v[0])
  const ranks=[1,.25,-.25,-1].map((f,k)=>normalizeLogits(raw.map((r,i)=>r[k+2]+f*prior[i]/scale)))
  const players=raw.map((v,i)=>{
    const p=v.slice(6,21).map(t=>1/(1+Math.exp(-t)))
    return {score:scores[i],sd:scale*Math.exp(Math.max(-1.5,Math.min(1.5,v[1]))),
      rank:ranks.map(r=>r[i]),style:normalizeLogits(v.slice(21)),combo:p.slice(0,5),growth:p.slice(5,10),bonus:p.slice(10)}
  })
  return {raw,rows,players,emb}
}
function strategicWidth(visits) {
  if(visits<=50) return 16
  if(visits<=100) return 16+Math.ceil((visits-50)*8/50)
  if(visits<=200) return 24+Math.ceil((visits-100)*12/100)
  if(visits<=400) return 36+Math.ceil((visits-200)*16/200)
  if(visits<=800) return 52+Math.ceil((visits-400)*20/400)
  return Math.min(100,72+Math.ceil((visits-800)*28/800))
}
function strategyRoot(g,ranked,model,budget) {
  const net=model.strategy,seat=g.turn%4,level=net.level,supply=supplyProfile(g)
  const graph=level>=8,profiles=level>=9
  const cached=graph?tableAnalysis(g,model,null,supply,null,-1,null,profiles):null
  const scores=standings(g.boards)
  const expected=g.boards.map((b,i)=>forecast(planInputs(g,i,b,supply),scores[i].total,model.plan))
  const gap=expected[seat]-Math.max(...expected.filter((v,i)=>i!==seat))
  const risk=Math.tanh(-gap/6)*Math.min(1,24/(80-g.turn))
  const likely=normalizeLogits(expected.map((v,i)=>i===seat?-1e4:v/5))
  const routes=level>=7?bridgePaths(g.boards[seat],supply):null
  const chains=level>=7?comboPaths(g.boards[seat],g.cards,supply):null
  const plan=planRoot(g,ranked,model.plan,budget,null,true)
  const old=cached?.players[seat]
  for(const c of plan.candidates) {
    const {m,after,x}=c
    if(level>=7) {
      let route,chain
      if(graph) {
        const h={...g,boards:g.boards.slice(),turn:g.turn+1}
        h.boards[seat]=after
        trackPick(h,seat,g.boards[seat],after,m)
        const evals=tableAnalysis(h,model,m,supply,cached,seat,x,profiles)
        const p=evals.players[seat],r=evals.rows[seat]
        route=r.slice(111,116)
        chain=r.slice(116,121)
        const winDelta=(p.rank[0]-old.rank[0])*(10+Math.sqrt(80-g.turn))
        const residual=(p.score-c.projected)-(old.score-expected[seat])
        const advantage=sum(evals.players.map((pl,j)=>likely[j]*(cached.players[j].score-pl.score)))
        const variation=(p.sd-old.sd)*risk
        c.merit+=.16*Math.min(3,Math.max(-3,residual))+.17*winDelta+.18*variation+.38*advantage
        c.merit+=.15*(sum(p.combo)-sum(old.combo))+.09*(sum(p.growth)-sum(old.growth))
      } else {
        route=bridgePaths(after,supply)
        chain=comboPaths(after,g.cards,supply)
      }
      c.merit+=.16*(sum(route)-sum(routes))+.09*(Math.max(...chain)-Math.max(...chains))
      c.merit+=.15*Number(after.nature>0)*Math.min(1,x[0]/3)
    }
    if(profiles){
      const rival=cached.players[(seat+1)%4],style=rival.style
      const a=g.tokens[m.w],h=g.tiles[m.t].e
      const threat=likely[(seat+1)%4]
      const urgency=Math.max(...new Set(h.map(j=>rival.growth[j]*(1-rival.bonus[j]))))
      c.merit+=threat*(.5*rival.combo[a]*(1+style[4])+.5*urgency*(1+style[3]))
    }
  }
  const order=(a,b)=>b.merit-a.merit||a.index-b.index
  const candidates=plan.candidates
  const first=candidates.slice(0,8)
  const sorted=candidates.slice(8).sort(order)
  const top=first.concat(sorted.slice(0,8)).sort(order)
  const rest=sorted.slice(8)
  const picked=top.concat(rest).slice(0,strategicWidth(budget))
  const center=sum(candidates.slice(0,24).map(c=>c.merit))/24
  return {moves:picked.map(c=>c.m),adjust:picked.map(c=>Math.max(-2.5,Math.min(2.5,c.merit-center))),
    risk,pressure:plan.pressure,profiles:profiles?cached.players:null}
}
