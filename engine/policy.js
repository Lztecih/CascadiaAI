function policyInputs(g,moves) {
  const b=g.boards[g.turn%4], left=(23-b.cells.size)/20
  const free=[0,0,0,0,0]
  for (const [p,cell] of b.cells) if (!b.tokens.has(p)) for (const a of cell.w) free[a]++
  return moves.map((m,index)=>{
    const p=key(m.p), q=m.a===null?null:key(m.a), a=g.tokens[m.w]
    const tile=orient(g.tiles[m.t],m.r), near=around(p)
    const links=near.filter(v=>b.cells.has(v)).length
    const gain=corridorChange(b,p,tile.e).reduce((v,[h,n])=>v+n-b.sizes[h],0)
    const adjacent=q===null?[]:around(q).flatMap(v=>b.tokens.has(v)?[b.tokens.get(v)]:[])
    const gap=m.value-moves[0].value
    const x=[1,left,m.value/6,gap,gap*left,index/(moves.length-1||1),Number(index===0),
      Number(m.t!==m.w),Math.min(b.nature,3)/3,Number(b.nature===1),Number(q===null),
      Number(q===p),Number(q!==null&&(p===q?tile:b.cells.get(q)).w.length===1),
      tile.w.length/3,Number(tile.w.includes(a)),links/4,gain/2,gain*left/2,
      near.filter((v,i)=>b.cells.get(v)?.e[(i+3)%6]===tile.e[i]).length/3,
      new Set(adjacent).size/3,adjacent.filter(t=>t===a).length/2,free[a]/3,
      g.tokens.filter(t=>t===a).length/4,b.animals[a]/12]
    for (let i=0;i<5;i++) x.push(Number(i===a))
    for (const face of 'ABCD') x.push(Number(g.cards[a]===face))
    return x
  })
}
function policyLogits(inputs,model=policyWeights) {
  return inputs.map(x=>{
    if (!model) return .45*x[3]
    const graph=model.kind===boardSchema
    const [w,b,out]=graph?model.head:model
    const hidden=dense(graph?boardEmbeddings(x,model):x,w,b)
    let score=0
    for(let j=0;j<hidden.length;j++) score+=hidden[j]*out[j]
    return score
  })
}
function policyPrior(inputs,model=policyWeights,noise=null) {
  const logits=policyLogits(inputs,model)
  const peak=Math.max(...logits)
  const weights=logits.map(v=>Math.exp(Math.max(-8,v-peak)))
  const total=sum(weights), n=weights.length
  const prior=weights.map(v=>.85*v/total+.15/n)
  if (!noise) return prior
  const draw=weights.map(()=>-Math.log((noise(1000000)+1)/1000001)), scale=sum(draw)
  return prior.map((v,i)=>.75*v+.25*draw[i]/scale)
}
function puct(node,prior,root=false) {
  while(node.children.length<prior.length) node.children.push(branch())
  const c=10*Math.sqrt(node.visits+1)
  const initial=node.visits?node.total/node.visits-.5:0
  let best=-Infinity, index=0
  for(let i=0;i<prior.length;i++) {
    const child=node.children[i]
    if(root&&!child.visits) return i
    const q=child.visits?child.total/child.visits:initial
    const score=q+c*prior[i]/(child.visits+1)
    if(score>best) {best=score; index=i}
  }
  return index
}
