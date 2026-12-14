const $ = id=>document.getElementById(id)
const modes = {
  neural:['Neural Monte Carlo','A trained network estimates final scores after each simulation.'],
  policy:['Policy MCTS','A second network helps the search choose which moves to revisit.'],
  deep:['Classic Monte Carlo','Use the original scoring formula with the same search budgets.'],
  mix:['Mixed','Play against Greedy, Builder and Value.'],
  fast:['Value','Quick turns. Each opponent weighs points and room to grow.']
}
const budgets={16:'MCE · 16',48:'MCE · 48',96:'MCE · 96',200:'MCTS · 200',400:'MCTS · 400',800:'MCTS · 800',1600:'MCTS · 1,600'}
const searchLabels={neural:'Neural',deep:'Classic',policy:'Policy'}
function searchOptions(selected,policy=false) {
  return Object.entries(budgets).filter(([n])=>!policy||Number(n)>=200).map(([n,label])=>
    `<option value="${n}" ${Number(n)===selected?'selected':''}>${label}</option>`).join('')
}
function showBudget() {
  const mode=$('options').elements.mode.value
  $('botSearch').hidden=!searchLabels[mode]
  const n=Number($('botBudget').value)
  $('botBudget').innerHTML=searchOptions(mode==='policy'?Math.max(200,n):n,mode==='policy')
  $('slowSearch').hidden=Number($('botBudget').value)<200
}
const faces = [...'ABCD']
const cards = Array(5).fill('A')
function drawCards() {
  $('cards').innerHTML = cards.map((face,id)=>`
    <div class="animal">${badge(id)}<b>${species[id]}</b>
    <div class="tabs">${faces.map(letter=>`<button type="button" data-do="face" data-id="${id}" data-face="${letter}" aria-label="${species[id]} ${letter}" aria-pressed="${letter===face}">${letter}</button>`).join('')}</div>
    <small>${rules[id][faces.indexOf(face)]}</small></div>`).join('')
}
function initOptions() {
  $('pines').innerHTML=Array.from({length:42},(_,i)=>{
    const x=i<25?i*14:630+(i-25)*14
    const height=24+Math.abs(Math.sin(i*13))*(x>730?105:52)
    return `<path transform="translate(${x},210) scale(${height/100})" d="M-3 0V-12H-25L-12 -38H-20L-9 -61H-13L0 -100 13 -61H9L20 -38H12L25 -12H3V0Z"/>`
  }).join('')
  $('modes').innerHTML=Object.entries(modes).map(([mode,[name,description]])=>
    `<label class="option"><input type="radio" name="mode" value="${mode}" ${mode==='neural'?'checked':''}><span><b>${name}</b><small>${description}</small></span></label>`).join('')
  $('botBudget').innerHTML=searchOptions(16)
  $('modes').onchange=showBudget
  $('botBudget').onchange=showBudget
  $('king').oninput=()=> $('rate').textContent=$('king').value+'%'+(Number($('king').value)?'':' · Off')
  $('options').onsubmit=event=>{
    event.preventDefault()
    if (historyLog.length && !game?.end && !confirm('Replace your saved game?')) return
    submit({op:'new',cards:cards.join(''),seat:$('seat').selectedIndex,
      mode:$('options').elements.mode.value,budget:Number($('botBudget').value),king:Number($('king').value),seed:$('seed').value})
  }
  drawCards()
}
