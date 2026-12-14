function valueInputs(g,i,score) {
  const b=g.boards[i], left=23-b.cells.size
  const available=[0,0,0,0,0], placed=[0,0,0,0,0], market=[0,0,0,0,0]
  let singles=0, keys=0, exits=0, openFox=0, singleBearSpots=0, salmonEnds=0
  for (const a of g.tokens) if (a!=null) market[a]++
  for (const [p,tile] of b.cells) {
    const a=b.tokens.get(p)
    if (a==null) {
      for (const kind of tile.w) available[kind]++
      if (tile.w.length===1) keys++
    } else {
      placed[a]++
      if (a===0&&directions.every(d=>b.tokens.get(p+d)!==0)) {
        singles++
        for (const d of directions) if (!b.tokens.has(p+d)&&b.cells.get(p+d)?.w.includes(0)) singleBearSpots++
      }
      if (a===2&&around(p).filter(q=>b.tokens.get(q)===2).length===1) salmonEnds++
      if (a===4) for (const d of directions) if (!b.tokens.has(p+d)) openFox++
    }
    for (let j=0;j<6;j++) {
      const h=tile.e[j]
      if (!b.cells.has(p+directions[j])&&b.groups[h].get(p).length===b.sizes[h]) exits++
    }
  }
  const awards=sum(score.habitat_bonus), space=sum(available)
  const x=[left,Math.sqrt(left),b.nature,Number(b.nature>0),keys,space,b.cells.size-b.tokens.size,
    b.frontier.size,exits,singles,singleBearSpots,salmonEnds,openFox,score.total-awards,
    sum(b.animals),sum(b.sizes),awards,Math.min(3,left),Number(g.turn%4===i)]
  const gaps=b.sizes.map((n,h)=>n-Math.max(...g.boards.map((other,k)=>k===i?0:other.sizes[h])))
  x.push(...gaps.slice().sort((a,b)=>a-b), ...b.sizes.slice().sort((a,b)=>a-b))
  for (let j=0;j<5;j++) {
    x.push(placed[j],b.animals[j],available[j],market[j],Number(available[j]>0&&market[j]>0))
    for (const face of 'ABCD') x.push(Number(g.cards[j]===face))
  }
  return x
}
