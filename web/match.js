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
  const reason=c?.areas?'แย่งโบนัส'+c.areas.map(i=>habitat[i]).join(' / ')+' −'+c.loss+' แต้ม':'ตัด'+(c?.partial?'เฉพาะแผ่นเป้าหมาย':'')
  const note=c?`<span class="readout">${g.names[c.seat]} ${reason}${mini(c.tile)}${badge(c.animal)}</span>`:''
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
    ${lastPicks.length?pickSummary(lastPicks):''}
    ${scorePanel(g,view)}`
}

function pickSummary(picks) {
  return `<div class="recent" aria-label="หยิบล่าสุด">${picks.map(m=>`
    <div class="readout" title="ไทล์ช่อง ${m.t+1} · สัตว์ช่อง ${m.w+1}">
      <b>${m.name.split(' · ')[0]}</b>${mini(m.tile)}${badge(m.token)}${m.returned?'<small>คืน</small>':''}</div>`).join('')}</div>`
}
function turnMarket(m) {
  const g=m.game
  const slot=(old,next,taken,kind)=>`<div class="slot ${kind} ${taken?'taken':''}">
    <div>${old}</div>${taken && next?`<div class="refill">${next}</div>`:''}</div>`
  return `<aside><h2>ตลาดกลาง</h2><div class="market">${m.tiles.map((tile,i)=>{
    const token=id=>id==null?'':badge(id)+'<b>'+species[id]+'</b>'
    return `<div>${slot(mini(tile),g.tiles[i]?mini(g.tiles[i]):'',i===m.t,'land')}
      ${slot(token(m.tokens[i]),token(g.tokens[i]),i===m.w||m.tokens[i]!==g.tokens[i],'token')}</div>`
  }).join('')}</div><small>ไทล์ช่อง ${m.t+1} · สัตว์ช่อง ${m.w+1}${m.t!==m.w?' · ใช้ 1 โทเคน':''}</small></aside>`
}
function flyPiece(source,dest,delay,angle) {
  if (!source||!dest||!dest.animate) return
  const from=source.getBoundingClientRect(), to=dest.getBoundingClientRect()
  const scale=dest.getScreenCTM()?.a
  if (!scale||!to.width) return
  const x=(from.left+from.width/2-to.left-to.width/2)/scale
  const y=(from.top+from.height/2-to.top-to.height/2)/scale
  const start=`translate(${x}px,${y}px) scale(${from.height/to.height}) rotate(${angle}deg)`
  dest.animate([
    {opacity:0,transform:start},
    {opacity:1,transform:start,offset:.04},
    {opacity:1,transform:'translateY(-5px) scale(1.08)',offset:.77},
    {transform:'translateY(1px) scale(.96)',offset:.91},
    {transform:'none'}
  ],{delay,duration:475,easing:'ease-in-out',fill:'backwards'})
}
function showTurn(m) {
  const g=m.game, who=g.names[m.seat], animal=species[m.tokens[m.w]]
  const terrainName=[...new Set(m.tiles[m.t].e)].map(h=>habitat[h]).join(' / ')
  $('setup').hidden=true
  $('match').hidden=false
  $('progress').classList.toggle('thinking',true)
  document.querySelector('[data-do=skip]').hidden=false
  $('match').innerHTML=`
    <div class="line"><h2>${who} · ${g.scores[m.seat].total} แต้ม</h2><small>${g.cards} · Seed ${g.seed}</small></div>
    ${pickSummary(playback.picks.slice(0,playback.picks.length-playback.queue.length))}
    <div class="line notice" role="status"><strong>${who} หยิบ${terrainName} และ${animal}${m.a==null?' · คืนสัตว์ลงถุง':''}</strong>
    <span class="phase">${g.end?'ตาสุดท้าย':'เติมตลาด'}</span></div>
    <div class="table turn-stage">
      <div class="map">${board(g,m.seat,{},false,false,'',m)}</div>
      ${turnMarket(m)}
    </div>
    ${cutInfo(g)}
    ${scorePanel(g,m.seat)}`
  const find=selector=>$('match').querySelector(selector)
  const stage=find('.turn-stage')
  if (stage.getBoundingClientRect().top<0 || stage.getBoundingClientRect().top>innerHeight*.55) {
    find('.notice').scrollIntoView({block:'start',behavior:'instant'})
  }
  flyPiece(find('.slot.land.taken svg'),find('.arrive-tile'),245,(m.r>3?m.r-6:m.r)*60)
  flyPiece(find(`.market>div:nth-child(${m.w+1}) .token svg`),find('.arrive-animal'),465,0)
}
