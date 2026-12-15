function randomSource(seed) {
  let state=seed>>>0
  return limit=>{
    state=(state+0x9e3779b9)>>>0
    let x=Math.imul(state^(state>>>16),0x21f0aaad)
    x=Math.imul(x^(x>>>15),0x735a2d97)
    return Math.floor(((x^(x>>>15))>>>0)*limit/4294967296)
  }
}

function take(pool,rng) {
  if (!pool.length) throw Error('The draw pile is empty.')
  const i=rng(pool.length), item=pool[i]
  pool[i]=pool[pool.length-1]
  pool.pop()
  return item
}

function check(ok,reason) {
  if (!ok) throw Error(reason)
}
function piece(edges,animals) {
  return {e:[...edges].map(c=>'MFPWR'.indexOf(c)),w:[...animals].map(c=>'beshf'.indexOf(c)).sort()}
}
const deck=tileCodes.map(code=>piece(code[0].repeat(3)+code[1].repeat(3),code.slice(2)))
function orient(tile,r) {
  return {e:tile.e.map((_,i)=>tile.e[(i+6-r)%6]),w:tile.w}
}
function makeBoard(cells,tokens,nature,cards) {
  const frontier=new Set()
  for (const p of cells.keys()) for (const d of directions) if (!cells.has(p+d)) frontier.add(p+d)
  return {cells,tokens,nature,frontier,animals:wildlife(tokens,cards),...corridors(cells)}
}
function initialBoard(start,cards) {
  const cells=new Map(start.map(([e,w,p])=>[key(p),piece(e,w)]))
  return makeBoard(cells,new Map(),0,cards)
}
function refresh(g,slots,rng) {
  const old=slots.map(i=>g.tokens[i])
  for (const i of slots) {
    if (!g.bag.length&&g.held.length) {
      g.bag.push(...g.held)
      g.held=[]
    }
    g.tokens[i]=take(g.bag,rng)
  }
  g.held.push(...old)
}
function balance(g,rng) {
  let count=0
  while (g.tokens.every(x=>x===g.tokens[0])) {
    if (++count>10) {
      const pool=g.bag.some(x=>x!==g.tokens[0])?g.bag:g.held
      const i=pool.findIndex(x=>x!==g.tokens[0])
      check(i>=0,'Cannot refresh the market.')
      const j=rng(4)
      const previous=g.tokens[j]
      g.tokens[j]=pool[i]
      pool[i]=previous
      break
    }
    refresh(g,[0,1,2,3],rng)
  }
}
function triple(g) {
  if (g.freeUsed||g.turn>=80) return []
  for (const a of g.tokens) {
    const slots=[0,1,2,3].filter(i=>g.tokens[i]===a)
    if (slots.length===3) return slots
  }
  return []
}
function wipe(g,slots,rng) {
  const b=g.boards[g.turn%4]
  if (slots===undefined) {
    slots=triple(g)
    check(slots.length===3,'The free redraw is unavailable.')
    g.freeUsed=true
  } else {
    check(b.nature>0&&Array.isArray(slots)&&slots.length&&new Set(slots).size===slots.length&&
      slots.every(i=>[0,1,2,3].includes(i)),'Select wildlife to redraw.')
    g.boards[g.turn%4]={...b,nature:b.nature-1}
  }
  refresh(g,slots,rng)
  balance(g,rng)
}
function startGame(spec,rng) {
  const {seat:me,mode='policy',cards,king=0,budget=800,seed}=spec
  check([0,1,2,3].includes(me)&&['deep','fast','mix','neural','policy'].includes(mode)&&/^[A-D]{5}$/.test(cards)
    &&Number.isInteger(seed)&&seed>=0&&seed<=999999999&&Number.isInteger(king)&&king>=0&&king<=100,'Check your game settings.')
  validateBudget(budget)
  check(mode!=='policy'||budget>=200,'Choose at least 200 simulations for Policy MCTS.')
  const choices=starters.slice()
  const boards=Array.from({length:4},()=>initialBoard(take(choices,rng),cards))
  const pile=deck.slice(),bag=Array.from({length:100},(_,i)=>i%5)
  const tiles=boards.map(()=>take(pile,rng)), tokens=boards.map(()=>take(bag,rng))
  const g={seed,me,mode,cards,king,budget,boards,pile,bag,tiles,tokens,turn:0,freeUsed:false,held:[],
    cut:null,cuts:0,opportunities:0}
  if(typeof sessionPolicy!=='undefined'&&sessionPolicy.strategy) g.trackProfiles=true
  balance(g,rng)
  return g
}
function legalPair(b,t,w) {
  return [0,1,2,3].includes(t)&&[0,1,2,3].includes(w)&&(t===w||b.nature>0)
}
function coord(p) {
  check(Array.isArray(p)&&p.length===2&&p.every(x=>Number.isInteger(x)&&Math.abs(x)<30),'Invalid board position.')
  return key(p)
}
function place(g,move,rng) {
  const {t,w,r,p,a}=move
  const seat=g.turn%4, b=g.boards[seat]
  check(g.turn<80&&legalPair(b,t,w)&&Number.isInteger(r)&&r>=0&&r<6,'Invalid pick or rotation.')
  const pos=coord(p), kind=g.tokens[w]
  check(b.frontier.has(pos),'Pick an empty space next to a tile.')
  const cells=new Map(b.cells), tokens=new Map(b.tokens)
  cells.set(pos,orient(g.tiles[t],r))
  let nature=b.nature-Number(t!==w)
  if (a!==null) {
    const at=coord(a)
    check(!tokens.has(at)&&cells.get(at)?.w.includes(kind),'This animal cannot go there.')
    tokens.set(at,kind)
    if (cells.get(at).w.length===1) nature++
  } else g.bag.push(kind)
  g.boards[seat]=g.fastBoard?growBoard(b,cells,tokens,nature,g.cards,pos,kind,a===null?null:key(a)):makeBoard(cells,tokens,nature,g.cards)
  if(g.trackProfiles) trackPick(g,seat,b,g.boards[seat],move)
  g.bag.push(...g.held)
  g.held=[]
  g.freeUsed=false
  g.turn++
  g.tiles[t]=g.turn===80?null:take(g.pile,rng)
  g.tokens[w]=g.turn===80?null:take(g.bag,rng)
  if (g.turn<80) balance(g,rng)
}
function playerName(g,i) {
  if (i===g.me) return 'You'
  const n=(i-g.me+4)%4
  const strategy=g.mode==='policy'?'Policy':g.mode==='neural'?'Neural':g.mode==='mix'?['','Greedy','Builder','Value'][n]:
    g.mode==='fast'?'Value':g.budget>=200?'MCTS':'Monte Carlo'
  return 'Bot '+n+' · '+strategy
}
function publicState(g) {
  const {me,mode,seed,budget,cards,king,cuts,cut,opportunities}=g
  const scores=standings(g.boards),end=g.turn===80
  const totals=scores.map(s=>s.total*100+s.nature_tokens)
  return {me,mode,seed,budget,cards,king,cuts,cut,opportunities,scores,end,
    names:g.boards.map((_,i)=>playerName(g,i)),turn:g.boards[me].cells.size-3,
    tiles:g.tiles.slice(),tokens:g.tokens.slice(),free:triple(g).length===3,
    winners:end?[0,1,2,3].filter(i=>totals[i]===Math.max(...totals)):[],
    front:Array.from(g.boards[me].frontier,point),
    boards:g.boards.map(b=>Array.from(b.cells,([pos,tile])=>({...tile,p:point(pos),a:b.tokens.get(pos)??null})))}
}
function growBoard(b,cells,tokens,nature,cards,pos,animal,at) {
  const frontier=new Set(b.frontier)
  frontier.delete(pos)
  for(const d of directions) if(!cells.has(pos+d)) frontier.add(pos+d)
  const groups=b.groups.slice(),sizes=b.sizes.slice(),edges=cells.get(pos).e
  for(const h of new Set(edges)){
    const group=groups[h],part=[pos],seen=new Set()
    for(let j=0;j<6;j++) if(edges[j]===h) {
      const q=pos+directions[j]
      if(cells.get(q)?.e[(j+3)%6]!==h)continue
      const other=group.get(q)
      if(!seen.has(other)){seen.add(other);part.push(...other)}
    }
    const next=new Map(group)
    for(const p of part) next.set(p,part)
    groups[h]=next
    sizes[h]=Math.max(sizes[h],part.length)
  }
  const animals=b.animals.slice()
  if(at!==null){
    const ps=[[],[],[],[],[]]
    for(const [p,a] of tokens) ps[a].push(p)
    animals[animal]=scorers[animal](ps[animal],cards[animal],tokens)
    if(animal!==4&&ps[4].length&&directions.some(d=>tokens.get(at+d)===4))animals[4]=foxes(ps[4],cards[4],tokens)
    if(animal!==2&&cards[2]==='D'&&ps[2].length>=3&&directions.some(d=>tokens.get(at+d)===2))animals[2]=salmon(ps[2],'D',tokens)
    if(animal!==3&&cards[3]==='D'&&ps[3].length>=2)animals[3]=hawks(ps[3],'D',tokens)
  }
  return {cells,tokens,nature,frontier,animals,sizes,groups}
}
