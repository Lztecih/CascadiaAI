const saveKey='cascadia.practice.v3'
let game, view, worker, pending, draft, hinted, planHint
let tileLocked=false, hintBudget=defaultBudget, hintMode=defaultMode
let historyLog=[], lastPicks=[], playback
function nextFrame() {
  const run=playback
  if (!run || run.timer) return
  const frame=run.queue.shift()
  if (frame) {
    showTurn(frame)
    run.timer=setTimeout(()=>{
      if (playback!==run) return
      run.timer=null
      nextFrame()
    },1350)
  } else if (run.result) {
    const result=run.result
    run.result=null
    complete(result)
  }
}
function queueMove(frame) {
  const run=playback
  run.picks.push({name:frame.game.names[frame.seat],tile:frame.tiles[frame.t],
    token:frame.tokens[frame.w],returned:frame.a==null,t:frame.t,w:frame.w})
  if (run.skip) return
  run.queue.push(frame)
  nextFrame()
}
function skipMoves() {
  if (!playback) return
  playback.skip=true
  playback.queue=[]
  clearTimeout(playback.timer)
  playback.timer=null
  document.querySelector('[data-do=skip]').hidden=true
  nextFrame()
}
const swaps=new Set()
function resetDraft() {
  tileLocked=false
  draft={r:0}
  swaps.clear()
  hinted=false
  planHint=null
}
function warn(message) {
  $('warning').textContent=message
  $('warning').hidden=false
}
function openSetup() {
  $('setup').hidden=false
  $('match').hidden=true
  $('back').hidden=!game
  $('resume').hidden=!!game || !historyLog.length
  document.querySelector('[data-do=settings]').hidden=true
  if (historyLog.length) {
    const n=historyLog.filter(x=>x.op==='play').length
    $('saved').textContent=historyLog[0].cards+' · '+n+' of 20 turns played'
  }
}
function openMatch(motion='') {
  $('setup').hidden=true
  $('match').hidden=false
  document.querySelector('[data-do=settings]').hidden=false
  draw(motion)
}
function finish() {
  if (playback?.timer) clearTimeout(playback.timer)
  playback=null
  pending=null
  $('progress').hidden=true
}
function stopWorker() {
  worker?.terminate()
  worker=null
  const show=playback?.picks.length
  const setup=pending?.op==='new'
  finish()
  if (show) setup?openSetup():openMatch()
}
function receive({data}) {
  if (!pending) return
  const action=pending
  if (data.frame) return queueMove(data.frame)
  if (data.progress) {
    const {seat,done,total}=data.progress
    const who=action.op==='hint' && seat===game?.me?'Hint':'Player '+(seat+1)
    $('message').textContent=`${who} · MCTS ${done.toLocaleString('en-US')} / ${total.toLocaleString('en-US')}`
    return
  }
  if (data.error) {
    stopWorker()
    warn('Couldn’t finish that move. '+data.error.slice(-150))
    return
  }
  if (data.frames) data.frames.forEach(queueMove)
  if (playback?.timer) {
    playback.result=data
    $('message').textContent='Playing turns'
    document.querySelector('[data-do=cancel]').hidden=true
    return
  }
  complete(data)
}
function complete(data) {
  const action=pending
  if (playback) lastPicks=playback.picks
  else if (action.op==='restore') lastPicks=[]
  finish()
  resetDraft()
  if (data.hint) {
    draft=data.hint
    planHint=data.outlook
    hinted=searchLabels[hintMode]+' · '+budgets[action.budget]
    draw('preview')
    if(data.redraw) {
      const slots=data.redraw.slots
      const pick=slots?'Redraw '+slots.map(i=>'#'+(i+1)).join(', ')+' for 1 nature token':'Redraw three for free'
      warn(pick+' before placing. Ask for another hint after the draw, or keep the previewed move.')
    }
    return
  }
  game=data.game
  view=game.me
  if (action.op==='new'||(action.op==='restore'&&action.history===historyLog)) {
    hintMode=defaultMode
    hintBudget=defaultBudget
  }
  if (action.op==='restore') {
    cards.splice(0,5,...game.cards)
    $('seat').selectedIndex=game.me
    $('options').elements.mode.value=defaultMode
    $('botBudget').value=String(defaultBudget)
    $('king').value=game.king
    $('king').oninput()
    drawCards()
  }
  if (action.op==='new') historyLog=[{...action,seed:game.seed,botMoves:data.botMoves}]
  else if (action.op==='restore') historyLog=action.history
  else historyLog.push({...action,botMoves:data.botMoves})
  try { localStorage.setItem(saveKey,JSON.stringify(historyLog)) }
  catch { warn('Your browser blocked saving. Keep this tab open to finish the game.') }
  openMatch(action.op==='play'?'played':'')
}
function submit(action) {
  if (pending) return
  $('warning').hidden=true
  const thinking=action.op==='hint'?'Looking for a move…':action.op==='restore'?'Replaying your game…':'Opponents are thinking…'
  $('message').textContent=!worker?'Setting up the board…':thinking
  $('progress').classList.toggle('thinking',action.op==='play')
  $('progress').hidden=false
  pending=action
  const animate=action.op==='play'||action.op==='new'
  if (animate) playback={queue:[],picks:[],skip:typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches}
  document.querySelector('[data-do=skip]').hidden=true
  document.querySelector('[data-do=cancel]').hidden=false
  const payload=animate?{...action,animate:true}:action
  try {
    if (!worker) {
      const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
      worker=new Worker(url)
      URL.revokeObjectURL(url)
      worker.onerror=()=>{stopWorker();warn('The game couldn’t start. Try opening it in a new tab.')}
      worker.onmessage=receive
      if (!['new','restore'].includes(action.op)) {
        worker.postMessage({...payload,recover:historyLog})
        return
      }
    }
    worker.postMessage(payload)
  } catch (error) {
    stopWorker()
    warn(error.message)
  }
}
function undo() {
  const history=historyLog.slice(0,-1)
  while (history.at(-1)?.op==='wipe') history.pop()
  if (history.length) submit({op:'restore',history})
}
function edit(action,id,pos) {
  if (action==='pick' && draft.t===id) action='right'
  if (tileLocked && ['pick','place','left','right','swap'].includes(action)) return
  if (!tileLocked && ['animal','discard'].includes(action)) return
  if (action==='lock') {
    if (!draft.p || tileLocked) return
    tileLocked=true
    draw('land')
    return
  }
  hinted=false
  let motion=''
  switch(action) {
    case 'pick': draft={t:id,w:id,r:0}; swaps.clear(); break
    case 'token':
      if (draft.t==null) draft.t=id
      draft.w=id
      draft.a=undefined
      break
    case 'place': draft.p=pos; draft.a=undefined; motion='preview'; break
    case 'animal': draft.a=pos; motion='token'; break
    case 'unlock': tileLocked=false; draft.a=undefined; break
    case 'left':
    case 'right':
      if (draft.t==null) return
      draft.r=(draft.r+(action==='left'?1:5))%6
      draft.a=undefined
      motion=action
      break
    case 'reset': resetDraft(); break
    case 'discard': draft.a=null; break
    case 'swap': swaps.has(id)?swaps.delete(id):swaps.add(id); break
  }
  draw(motion)
}
function dispatch(element) {
  const {do:action,face,pos}=element.dataset
  const id=Number(element.dataset.id)
  if (pending && !['cancel','skip'].includes(action)) return
  switch(action) {
    case 'all': cards.fill('A'); return drawCards()
    case 'random': cards.forEach((_,i)=>cards[i]=faces[Math.floor(Math.random()*4)]); return drawCards()
    case 'face': cards[id]=face; drawCards(); $('cards').querySelector(`[data-id="${id}"][data-face="${face}"]`).focus(); return
    case 'settings': return openSetup()
    case 'back': return openMatch()
    case 'help': $('guide').querySelector('details').open=true; return $('guide').showModal()
    case 'close': return $('guide').close()
    case 'resume': return submit({op:'restore',history:historyLog})
    case 'skip': return skipMoves()
    case 'cancel': return stopWorker()
    case 'view': view=id; return draw()
    case 'undo': return undo()
    case 'hint': return submit({op:'hint',budget:hintBudget,neural:true,guided:hintMode==='policy'})
    case 'wipe': return submit({op:'wipe',slots:[...swaps]})
    case 'free': return submit({op:'wipe'})
    case 'play':
      if (tileLocked && draft.p && draft.a!==undefined) submit({op:'play',...draft})
      return
    default: edit(action,id,pos?.split(',').map(Number))
  }
}
document.addEventListener('change',event=>{
  if (event.target.id==='hintModel') hintMode=event.target.value
  if (event.target.id==='hintBudget') hintBudget=Number(event.target.value)
})
document.addEventListener('click',event=>{
  const item=event.target.closest('[data-do]')
  if (item && !item.disabled) dispatch(item)
})
document.addEventListener('keydown',event=>{
  if (pending || $('guide').open || $('match').hidden || view!==game.me || game.end) return
  if (event.target.matches('g[role=button]') && ['Enter',' '].includes(event.key)) {
    event.preventDefault()
    dispatch(event.target)
  }
  if (event.key==='Escape') edit('reset')
  if (event.key.toLowerCase()==='r' && !event.metaKey && !event.ctrlKey && !tileLocked && draft.t!=null) edit('right')
})
$('warning').onclick=()=> $('warning').hidden=true
try {
  const saved=JSON.parse(localStorage.getItem(saveKey))
  if (Array.isArray(saved) && saved[0]?.op==='new') historyLog=saved
} catch {}
initOptions()
openSetup()
