const disabled = test=>test?'disabled':''
function market(g,d,nature,motion) {
  const turning=motion==='left'||motion==='right'
  const items = g.tiles.map((tile,i)=>{
    const blocked = d.t!=null && i!==d.t && !nature
    const name = [...new Set(tile.e)].map(h=>habitat[h]).join(' / ')+' · '+tile.w.map(id=>species[id]).join(' ')
    return `<div><button data-do="pick" data-id="${i}" aria-label="คู่ที่ ${i+1} ${name}" title="${d.t===i&&!tileLocked?'กดซ้ำเพื่อหมุนตามเข็ม 60°':name}" class="${d.t===i&&turning?motion:''}" aria-pressed="${d.t===i}" ${disabled(tileLocked)}>${mini(tile,d.t===i?d.r:0)}</button>
      <button class="token" aria-label="${species[g.tokens[i]]} คู่ที่ ${i+1}" data-do="token" data-id="${i}" aria-pressed="${i===d.w}" ${disabled(blocked)}>${badge(g.tokens[i])}<span>${species[g.tokens[i]]}</span></button>
      ${nature&&!tileLocked?`<button data-do="swap" data-id="${i}" aria-pressed="${swaps.has(i)}">${swaps.has(i)?'✓ ':''}สลับ</button>`:''}</div>`
  }).join('')
  return `<aside><div class="line"><h2>ตลาดกลาง</h2><small>ธรรมชาติ × ${nature}</small></div>
    <div class="market">${items}</div>
    ${g.free&&!tileLocked?'<button data-do="free">เปลี่ยนสัตว์ซ้ำ 3 ตัวฟรี</button>':''}
    ${tileLocked?'<small>เลือกสัตว์แล้วแตะช่องขอบทอง หรือกดคืนสัตว์</small>':nature?`<button data-do="wipe" ${disabled(!swaps.size)}>เปลี่ยนสัตว์ที่เลือก −1</button>
    <small>เลือกสัตว์ต่างคู่ได้โดยใช้ 1 โทเคน</small>`:'<small>วางสัตว์บนแผ่นที่มีรูปเดียวเพื่อรับโทเคนธรรมชาติ</small>'}</aside>`
}
function scorePanel(g,index) {
  const score = g.scores[index]
  const areas = Object.values(score.habitat)
  const bonuses = Object.values(score.habitat_bonus)
  const points = Object.values(score.wildlife)
  return `<section class="score"><div class="line"><h2>${g.names[index]} · ${score.total} แต้ม</h2><small>โทเคนธรรมชาติ ${score.nature_tokens} · วงเล็บคือโบนัสอันดับ</small></div>
    <div class="legend">${habitat.map((name,i)=>`<span><svg viewBox="-48 -48 96 96" aria-hidden="true">${terrain(Array(6).fill(i))}</svg>${name} ${areas[i]} (+${bonuses[i]})</span>`).join('')}</div>
    ${[...g.cards].map((face,i)=>`<div class="animal">${badge(i)}<b>${species[i]} ${face}</b><small>${rules[i][faces.indexOf(face)]}</small><b>${points[i]} แต้ม</b></div>`).join('')}</section>`
}
function promptText(g,d,active) {
  if (g.end) return 'ผู้ชนะ · '+g.winners.map(i=>g.names[i]).join(' และ ')
  if (!active) return 'กำลังดูกระดานคู่แข่ง'
  if (d.t==null) return 'เลือกคู่แผ่นและสัตว์จากตลาด'
  if (!d.p) return 'เลือกช่อง + เพื่อดูตัวอย่าง · กดไทล์เดิมซ้ำเพื่อหมุน ↻ 60°'
  if (!tileLocked) return (hinted?hinted+' แนะนำ · ':'')+'กดไทล์ซ้ำเพื่อหมุน ↻ หรือเลือกช่องใหม่ แล้วกดยืนยันไทล์'
  if (d.a===undefined) return 'วาง'+species[g.tokens[d.w]]+'ในช่องขอบทอง หรือคืนสัตว์'
  return (hinted?'คำแนะนำจาก '+hinted+' · ':'')+(d.a===null?'คืนสัตว์ลงถุง':'พร้อมวาง')+' · ยืนยันเพื่อจบตา'
}
function cutInfo(g) {
  if (!g.king) return ''
  const c=g.cut
  const note=c?`<span class="readout">${g.names[c.seat]} ตัด${c.partial?'เฉพาะแผ่นเป้าหมาย':''}${mini(c.tile)}${badge(c.animal)}</span>`:''
  return `<div class="line"><small>Kingmaker ${g.king}% · ตัด ${g.cuts}/${g.opportunities} ครั้ง</small>${note}</div>`
}
function controls(d) {
  if (tileLocked) return `<div class="controls">
    <button data-do="unlock">แก้ไขไทล์</button>
    <button data-do="discard" aria-pressed="${d.a===null}">คืนสัตว์</button>
    <button class="primary" data-do="play" ${disabled(d.a===undefined)}>ยืนยันจบตา${d.t!==d.w?' −1 โทเคน':''}</button></div>`
  return `<div class="controls">
    <button data-do="left" ${disabled(d.t==null)}>↶ 60°</button>
    <button data-do="right" ${disabled(d.t==null)}>↷ 60°</button>
    <button data-do="reset">ล้าง</button>
    <button class="primary" data-do="lock" ${disabled(!d.p)}>ยืนยันไทล์</button></div>`
}
function draw(motion='') {
  const g=game
  const active=view===g.me && !g.end
  const people=g.names.map((name,i)=>`<button data-do="view" data-id="${i}" aria-pressed="${view===i}"><span>${i+1} · ${name}<small>ธรรมชาติ ${g.scores[i].nature_tokens}</small></span><b>${g.scores[i].total}</b></button>`).join('')
  const action = active ? `<div class="hint-tools">
    <select id="hintBudget" aria-label="รอบค้นหาสำหรับคำแนะนำ" ${disabled(tileLocked)}>${searchOptions(hintBudget)}</select>
    <button data-do="hint" ${disabled(tileLocked)}>แนะนำตาเดิน</button></div>` : g.end?'<button data-do="settings">เล่นอีกครั้ง</button>':`<button data-do="view" data-id="${g.me}">กลับกระดานฉัน</button>`
  const panel = active ? market(g,draft,g.scores[g.me].nature_tokens,motion) : ''
  $('match').innerHTML=`
    <div class="line"><h2>${g.end?'จบเกม':'รอบ '+(g.turn+1)+' / 20'} · ${g.cards}</h2>
    <small>${g.mode==='deep'?budgets[g.budget??16]:modes[g.mode][0]} · Seed ${g.seed}</small><button data-do="undo" ${disabled(historyLog.length<2)}>ย้อนตา</button></div>
    <div class="players ${motion==='played'?'played':''}">${people}</div>
    ${cutInfo(g)}
    <div class="line notice"><span role="status">${promptText(g,draft,active)}</span>${action}</div>
    <div class="${active?'table':''}"><div style="min-width:0">
      <div class="map">${board(g,view,draft,active,tileLocked,motion)}</div>
      ${active?controls(draft):''}</div>${panel}</div>
    ${scorePanel(g,view)}`
}
