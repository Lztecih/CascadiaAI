function compactMove({t,w,r,p,a}) {
  return {t,w,r,p,a}
}
function copyGame(g) {
  return {...g,boards:g.boards.slice(),tiles:g.tiles.slice(),tokens:g.tokens.slice(),pile:g.pile.slice(),
    bag:g.bag.slice(),held:g.held.slice()}
}
function drawRandom(g) {
  return randomSource((g.seed^Math.imul(g.turn+1,1000033)^Math.imul(g.held.length,14341))>>>0)
}
function displayPlayers(raw,base,turn,calibration) {
  const fit=calibration?.phases[Math.floor(turn/20)]
  const players=raw.map((p,i)=>({
    ...p,score:fit?base[i]+fit.mix*(p.score-base[i])+fit.shift:p.score,
    sd:p.sd*(fit?.scale??1),rank:p.rank.map(x=>Math.max(x,1e-10)**(calibration?.power??1))
  }))
  for(let n=0;n<60;n++){
    const totals=players.map(p=>sum(p.rank))
    if(totals.every(v=>Math.abs(v-1)<1e-6))break
    for(const [i,p] of players.entries()) p.rank=p.rank.map(x=>x/totals[i])
    for(let j=0;j<4;j++){
      const total=sum(players.map(p=>p.rank[j]))
      for(const p of players) p.rank[j]/=total
    }
  }
  for(const p of players) {
    const total=sum(p.rank)
    p.rank=p.rank.map(x=>x/total)
  }
  return players
}
function hintOutlook(g,move) {
  const seat=g.turn%4,after=copyGame(g)
  const supply=supplyProfile(g)
  place(after,move,drawRandom(after))
  const b=after.boards[seat]
  const now=standings(after.boards)[seat].total-standings(g.boards)[seat].total
  if(b.cells.size===23) return {now,last:true}
  const dual=Math.round(100*corridorOutlook(b,supply)[0])
  let animal=null,gain=0
  const tokens=new Map(b.tokens)
  for(const [p,t] of b.cells) if(!tokens.has(p)) for(const a of t.w) {
    tokens.set(p,a)
    const change=sum(wildlife(tokens,g.cards))-sum(b.animals)+Number(t.w.length===1)
    tokens.delete(p)
    if(change>gain) { animal=a; gain=change }
  }
  const result={now,animal,gain,dual}
  if(typeof sessionPolicy!=='undefined'&&sessionPolicy.strategy) {
    const state={...after,tiles:g.tiles,tokens:g.tokens}
    const table=tableAnalysis(state,sessionPolicy,move,supply)
    const base=table.rows.map(x=>forecast(x,x[121],sessionPolicy.plan))
    const players=displayPlayers(table.players,base,state.turn,typeof displayCalibration==='undefined'?null:displayCalibration)
    result.strategy={seat,players,rounds:Math.min(3,23-b.cells.size)}
  }
  return result
}
function playOne(g,move,emit) {
  const seat=g.turn%4
  const frame=emit&&{seat,...compactMove(move),tiles:g.tiles.slice(),tokens:g.tokens.slice()}
  place(g,move,drawRandom(g))
  if (emit) emit({frame:{...frame,game:publicState(g)}})
}
function sessionSearch(g,budget,progress,neural,guided=g.mode==='policy') {
  if(guided) return search12(g,budget,progress)
  return search(g,budget,progress,neural,guided)
}
function advance(g,emit,progress,record,replay) {
  let index=0
  while (g.turn<80&&g.turn%4!==g.me) {
    const seat=g.turn%4
    const rng=randomSource(g.seed+g.turn*8273)
    const prior=(seat+1)%4===g.me&&g.boards[g.me].cells.size<23
    if (prior) g.opportunities++
    const blocking=prior&&rng(100)<g.king
    let m
    if (blocking) {
      m=blockMove(g)
      g.cut={seat,tile:g.tiles[m.t],animal:g.tokens[m.w],partial:!!m.partial}
      if (m.loss>0) Object.assign(g.cut,{areas:m.areas,loss:m.loss})
      g.cuts++
    } else {
      const saved=replay?.[index++]
      const tactics=g.mode==='policy'&&typeof sessionPolicy!=='undefined'&&sessionPolicy.win
      const redraws=tactics?redrawTurn(g,saved?(saved.redraws??[]):undefined,!!sessionPolicy.win.protect,sessionPolicy.adapt?.finish):[]
      const crowded=triple(g)
      if (!tactics&&crowded.length&&!Array.from(g.boards[seat].cells).some(([p,c])=>
        !g.boards[seat].tokens.has(p)&&c.w.includes(g.tokens[crowded[0]]))) wipe(g,undefined,drawRandom(g))
      const style=g.mode==='mix'?['','greedy','builder','value'][(seat-g.me+4)%4]:'value'
      m=saved??(['deep','neural','policy'].includes(g.mode)?sessionSearch(g,g.budget,progress):rankMoves(g,seat,{style})[0])
      record?.push(redraws.length?{...compactMove(m),redraws}:compactMove(m))
    }
    playOne(g,m,emit)
  }
}
function turnAction(g,action,emit,progress,record,replay) {
  check(g.turn<80&&g.turn%4===g.me,'Wait for your turn.')
  if (action.op==='wipe') wipe(g,action.slots,drawRandom(g))
  else {
    check(action.op==='play','Invalid action.')
    g.cut=null
    playOne(g,action,emit)
    advance(g,emit,progress,record,replay)
  }
}
function createSession(send=()=>{}) {
  let current
  const progress=(seat,done,total)=>send({progress:{seat,done,total}})
  return action=>{
    if (action.recover||action.op==='restore') {
      const [spec,...actions]=action.recover||action.history
      const restored=startGame(spec,randomSource(spec.seed))
      advance(restored,null,progress,null,spec.botMoves)
      for (const step of actions) turnAction(restored,step,null,progress,null,step.botMoves)
      current=restored
      if (action.op==='restore') return {game:publicState(current)}
    }
    const emit=action.animate?send:null
    if (action.op==='hint') {
      check(current&&current.turn<80,'Start a game first.')
      const guided=action.guided??(action.neural===undefined&&(action.budget===undefined||current.mode==='policy'))
      const neural=action.neural??(guided||current.mode==='neural')
      const result={hint:compactMove(sessionSearch(current,action.budget??800,progress,neural,guided))}
      if(guided&&typeof sessionPolicy!=='undefined'&&sessionPolicy.plan)
        result.outlook=hintOutlook(current,result.hint)
      if(guided&&typeof sessionPolicy!=='undefined'&&sessionPolicy.win) result.redraw=redrawPlan(current,!!sessionPolicy.win.protect,sessionPolicy.adapt?.finish)
      return result
    }
    const botMoves=[]
    let next
    if (action.op==='new') {
      const seed=action.seed===''||action.seed==null?Math.floor(Math.random()*1e9):Number(action.seed)
      next=startGame({...action,seed},randomSource(seed))
      advance(next,emit,progress,botMoves)
    } else {
      check(current,'Start a game first.')
      next=copyGame(current)
      turnAction(next,action,emit,progress,botMoves)
    }
    current=next
    return {game:publicState(current),botMoves}
  }
}
