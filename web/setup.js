const $ = id=>document.getElementById(id)
const modes = {
  deep:['Monte Carlo','AI ทั้ง 3 คนจำลองการเล่นล่วงหน้า อาจใช้เวลาคิดนานขึ้น'],
  mix:['Mixed','Greedy, Heuristic และ Value อย่างละตัว'],
  fast:['Value','ทั้งสามตัวประเมินคะแนนในอนาคต']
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
    `<label class="option"><input type="radio" name="mode" value="${mode}" ${mode==='deep'?'checked':''}><span><b>${name}</b><small>${description}</small></span></label>`).join('')
  $('king').oninput=()=> $('rate').textContent=$('king').value+'%'+(Number($('king').value)?'':' · ปิด')
  $('options').onsubmit=event=>{
    event.preventDefault()
    if (historyLog.length && !game?.end && !confirm('เริ่มเกมใหม่แทนเกมที่บันทึกไว้?')) return
    submit({op:'new',cards:cards.join(''),seat:$('seat').selectedIndex,
      mode:$('options').elements.mode.value,king:Number($('king').value),seed:$('seed').value})
  }
  drawCards()
}
