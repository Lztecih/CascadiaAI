const graphValueSchema='hex-value-v2'
function valueGraph(b) {
  const positions=Array.from(b.cells.keys())
  const ids=new Map(positions.map((p,i)=>[p,i]))
  const edges=[],nodes=[]
  for (const p of positions) {
    const x=nodeInput(b.cells,b.tokens,p)
    const links=[]
    let open=0,longest=0
    const tile=b.cells.get(p)
    for (let i=0;i<6;i++) {
      const q=p+directions[i],h=tile.e[i]
      if(ids.has(q)) links.push(ids.get(q))
      const size=b.groups[h].get(p).length
      longest=Math.max(longest,size)
      if(size===b.sizes[h]&&!ids.has(q)) open++
    }
    x.push(open/6,longest/10,Number(tile.w.length===1))
    edges.push(links)
    nodes.push(x)
  }
  return {nodes,edges}
}

function graphPrediction(x,total,graph,model) {
  if (!x[0]) return total
  const prior=neuralPoints(x,total)
  const [w,b,v,c,w1,b1,w2,b2]=model.weights
  const hidden=graph.nodes.map(row=>dense(row,w1,b1))
  const n=b1.length,pooled=new Float64Array(b2.length)
  const pair=new Float64Array(n*2)
  for (let i=0;i<hidden.length;i++) {
    pair.set(hidden[i])
    pair.fill(0,n)
    for(const j of graph.edges[i]) {
      const h=hidden[j]
      for(let k=0;k<n;k++) pair[k+n]+=h[k]/3
    }
    const row=dense(pair,w2,b2)
    for(let k=0;k<pooled.length;k++) pooled[k]+=row[k]/6
  }
  const features=[...x,prior-total-4.6*x[0]]
  for(let i=0;i<features.length;i++) features[i]=(features[i]-model.mean[i])/model.std[i]
  const head=dense([...features,...pooled],w,b)
  let correction=c[0]
  for(let i=0;i<head.length;i++) correction+=head[i]*v[0][i]
  return prior+4*correction
}
