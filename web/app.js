const saveKey='cascadia.practice.v2'
let game, view, worker, pending, draft, hinted
let tileLocked=false, hintBudget=16
let historyLog=[]
const swaps=new Set()
function resetDraft() {
  tileLocked=false
  draft={r:0}
  swaps.clear()
  hinted=false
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
  if (historyLog.length) $('saved').textContent='เกมล่าสุด · '+historyLog[0].cards+' · เล่นแล้ว '+historyLog.filter(x=>x.op==='play').length+' ตา'
}
function openMatch(motion='') {
  $('setup').hidden=true
  $('match').hidden=false
  document.querySelector('[data-do=settings]').hidden=false
  draw(motion)
}
function finish() {
  pending=null
  $('progress').hidden=true
}
function stopWorker() {
  worker?.terminate()
  worker=null
  finish()
}
function receive({data}) {
  const action=pending
  if (data.progress) {
    const {seat,done,total}=data.progress
    const who=action.op==='hint' && seat===game?.me?'แนะนำตาเดิน':'ผู้เล่น '+(seat+1)
    $('message').textContent=`${who} · MCTS ${done.toLocaleString('en-US')} / ${total.toLocaleString('en-US')}`
    return
  }
  finish()
  if (data.error) {
    stopWorker()
    warn('โหลดเกมไม่สำเร็จ ลองอีกครั้ง · '+data.error.slice(-150))
    return
  }
  resetDraft()
  if (data.hint) {
    draft=data.hint
    hinted=budgets[action.budget]
    draw('preview')
    return
  }
  game=data.game
  view=game.me
  if (action.op==='restore') {
    cards.splice(0,5,...game.cards)
    $('seat').selectedIndex=game.me
    $('options').elements.mode.value=game.mode
    $('botBudget').value=String(game.budget??16)
    showBudget()
    $('king').value=game.king
    $('king').oninput()
    drawCards()
  }
  if (action.op==='new') historyLog=[{...action,seed:game.seed}]
  else if (action.op==='restore') historyLog=action.history
  else historyLog.push(action)
  try { localStorage.setItem(saveKey,JSON.stringify(historyLog)) }
  catch { warn('เบราว์เซอร์ไม่อนุญาตให้บันทึกเกม กรุณาอย่ารีเฟรช') }
  openMatch(action.op==='play'?'played':'')
}
function submit(action) {
  if (pending) return
  $('warning').hidden=true
  const thinking=action.op==='hint'?'Monte Carlo กำลังหาตาเดิน…':action.op==='restore'?'กำลังจำลองเกมเดิม…':'AI กำลังคิด…'
  $('message').textContent=!worker?'กำลังโหลดเอนจิน…':thinking
  $('progress').classList.toggle('thinking',action.op==='play')
  $('progress').hidden=false
  pending=action
  try {
    if (!worker) {
      const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
      worker=new Worker(url)
      URL.revokeObjectURL(url)
      worker.onerror=()=>{stopWorker();warn('เปิดเอนจินไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่')}
      worker.onmessage=receive
      if (!['new','restore'].includes(action.op)) {
        worker.postMessage({...action,recover:historyLog})
        return
      }
    }
    worker.postMessage(action)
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
  if (pending && action!=='cancel') return
  switch(action) {
    case 'all': cards.fill('A'); return drawCards()
    case 'random': cards.forEach((_,i)=>cards[i]=faces[Math.floor(Math.random()*4)]); return drawCards()
    case 'face': cards[id]=face; drawCards(); $('cards').querySelector(`[data-id="${id}"][data-face="${face}"]`).focus(); return
    case 'settings': return openSetup()
    case 'back': return openMatch()
    case 'help': $('guide').querySelector('details').open=true; return $('guide').showModal()
    case 'close': return $('guide').close()
    case 'resume': return submit({op:'restore',history:historyLog})
    case 'cancel': return stopWorker()
    case 'view': view=id; return draw()
    case 'undo': return undo()
    case 'hint': return submit({op:'hint',budget:hintBudget})
    case 'wipe': return submit({op:'wipe',slots:[...swaps]})
    case 'free': return submit({op:'wipe'})
    case 'play':
      if (tileLocked && draft.p && draft.a!==undefined) submit({op:'play',...draft})
      return
    default: edit(action,id,pos?.split(',').map(Number))
  }
}
document.addEventListener('change',event=>{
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
