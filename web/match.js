const disabled = test=>test?'disabled':''
function market(g,d,nature,motion) {
  const turning=motion==='left'||motion==='right'
  const items = g.tiles.map((tile,i)=>{
    const blocked = d.t!=null && i!==d.t && !nature
    const name = [...new Set(tile.e)].map(h=>habitat[h]).join(' / ')+' · '+tile.w.map(id=>species[id]).join(' ')
    return `<div><button data-do="pick" data-id="${i}" aria-label="Pair ${i+1} ${name}" title="${d.t===i&&!tileLocked?'Click again to rotate clockwise':name}" class="${d.t===i&&turning?motion:''}" aria-pressed="${d.t===i}" ${disabled(tileLocked)}>${mini(tile,d.t===i?d.r:0)}</button>
      <button class="token" aria-label="${species[g.tokens[i]]} Pair ${i+1}" data-do="token" data-id="${i}" aria-pressed="${i===d.w}" ${disabled(blocked)}>${badge(g.tokens[i])}<span>${species[g.tokens[i]]}</span></button>
      ${nature&&!tileLocked?`<button data-do="swap" data-id="${i}" aria-pressed="${swaps.has(i)}">${swaps.has(i)?'✓ ':''}Redraw</button>`:''}</div>`
  }).join('')
  return `<aside><div class="line"><h2>Market</h2><small>Nature × ${nature}</small></div>
    <div class="market">${items}</div>
    ${g.free&&!tileLocked?'<button data-do="free">Redraw three for free</button>':''}
    ${tileLocked?'<small>Choose a gold space or return the animal.</small>':nature?`<button data-do="wipe" ${disabled(!swaps.size)}>Redraw selected (1 token)</button>
    <small>Spend 1 nature token to mix pairs.</small>`:'<small>Place an animal on a single-symbol tile to earn a nature token.</small>'}</aside>`
}
function scorePanel(g,index) {
  const score = g.scores[index]
  const areas = Object.values(score.habitat)
  const bonuses = Object.values(score.habitat_bonus)
  const points = Object.values(score.wildlife)
  return `<section class="score"><div class="line"><h2>${g.names[index]} · ${score.total} pts</h2><small>Nature tokens ${score.nature_tokens} · Habitat bonuses in parentheses</small></div>
    <div class="legend">${habitat.map((name,i)=>`<span><svg viewBox="-48 -48 96 96" aria-hidden="true">${terrain(Array(6).fill(i))}</svg>${name} ${areas[i]} (+${bonuses[i]})</span>`).join('')}</div>
    ${[...g.cards].map((face,i)=>`<div class="animal">${badge(i)}<b>${species[i]} ${face}</b><small>${rules[i][faces.indexOf(face)]}</small><b>${points[i]} pts</b></div>`).join('')}</section>`
}
function strategyDetails({players,seat,rounds}) {
  const percent=v=>Math.round(100*v)+'%'
  const self=players[seat],top=x=>x.indexOf(Math.max(...x))
  const rows=players.map((p,i)=>`<tr><th scope="row">${i===seat?'You':'P'+(i+1)}</th>
    <td>${p.score.toFixed(1)} ± ${p.sd.toFixed(1)}</td>${p.rank.map(v=>'<td>'+percent(v)+'</td>').join('')}</tr>`).join('')
  const animal=top(self.combo),land=top(self.growth),bonus=top(self.bonus)
  return `<details class="forecast"><summary>After this move · ${percent(self.rank[0])} estimated first-place chance</summary>
    <div><table><thead><tr><th>Seat</th><th>Score ± SD</th><th>1st</th><th>2nd</th><th>3rd</th><th>4th</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p>Over your next ${rounds} turn${rounds===1?'':'s'}, the model gives ${species[animal]} a ${percent(self.combo[animal])} chance of gaining 3+ points and ${habitat[land]} a ${percent(self.growth[land])} chance of growing by 2+ tiles.</p>
    <p>Your most likely endgame bonus is ${habitat[bonus]} (${percent(self.bonus[bonus])}).</p>
    <small>Estimates from bot games before the market refills. SD measures score uncertainty. Ties use nature tokens, then split credit. Percentages are rounded.</small></details>`
}
function outlookText(o) {
  const now=(o.now>=0?'+':'')+o.now+' pts now'
  if(o.last) return now+' · Final placement'
  const next=o.gain?' · Open spot for '+species[o.animal]+' (up to +'+o.gain+' pts)':''
  return now+next+' · '+o.dual+'% of undrawn tiles could add at least 2 habitat points.'
}
function promptText(g,d,active) {
  if (g.end) return (g.winners.length>1?'Shared win · ':'Winner · ')+g.winners.map(i=>g.names[i]).join(' and ')
  if (!active) return 'Viewing another board'
  if (d.t==null) return 'Pick a tile and an animal from the market.'
  if (!d.p) return 'Choose a + to preview your tile. Tap it again to rotate.'
  if (!tileLocked) return (hinted?hinted+' hint · ':'')+'Tap the tile to rotate it. Choose Place tile to keep it here.'
  if (d.a===undefined) return 'Place the '+species[g.tokens[d.w]].toLowerCase()+' on a gold space or return it.'
  return (hinted?'Hint from '+hinted+' · ':'')+(d.a===null?'The animal goes back in the bag.':'You can move the animal until you end your turn.')
}
function cutInfo(g) {
  if (!g.king) return ''
  const c=g.cut
  const reason=c?.areas?'contested '+c.areas.map(i=>habitat[i]).join(' / ')+' −'+c.loss+' pts':'took '+(c?.partial?'your tile':'your pair')
  const note=c?`<span class="readout">${g.names[c.seat]} ${reason}${mini(c.tile)}${badge(c.animal)}</span>`:''
  return `<div class="line"><small>Kingmaker ${g.king}% · ${g.cuts} blocks in ${g.opportunities} turns</small>${note}</div>`
}
function controls(d) {
  if (tileLocked) return `<div class="controls">
    <button data-do="unlock">Move tile</button>
    <button data-do="discard" aria-pressed="${d.a===null}">Return animal</button>
    <button class="primary" data-do="play" ${disabled(d.a===undefined)}>End turn${d.t!==d.w?' −1 token':''}</button></div>`
  return `<div class="controls">
    <button data-do="left" ${disabled(d.t==null)}>↶ 60°</button>
    <button data-do="right" ${disabled(d.t==null)}>↷ 60°</button>
    <button data-do="reset">Clear</button>
    <button class="primary" data-do="lock" ${disabled(!d.p)}>Place tile</button></div>`
}
function draw(motion='') {
  const g=game
  const active=view===g.me && !g.end
  const people=g.names.map((name,i)=>`<button data-do="view" data-id="${i}" aria-pressed="${view===i}"><span>${i+1} · ${name}<small>Nature ${g.scores[i].nature_tokens}</small></span><b>${g.scores[i].total}</b></button>`).join('')
  const action = active ? `<div class="hint-tools">
    <select id="hintModel" aria-label="Hint evaluator" ${disabled(tileLocked)}>
      ${Object.entries(searchLabels).map(([id,name])=>`<option value="${id}" ${hintMode===id?'selected':''}>${name}</option>`).join('')}
    </select>
    <select id="hintBudget" aria-label="Hint budget" ${disabled(tileLocked)}>${searchOptions(hintBudget)}</select>
    <button data-do="hint" ${disabled(tileLocked)}>Hint</button></div>` : g.end?'<button data-do="settings">Play again</button>':`<button data-do="view" data-id="${g.me}">My board</button>`
  const panel = active ? market(g,draft,g.scores[g.me].nature_tokens,motion) : ''
  $('match').innerHTML=`
    <div class="line"><h2>${g.end?'Final scores':'Turn '+(g.turn+1)+' / 20'} · ${g.cards}</h2>
    <small>${opponentLabel(g)} · Seed ${g.seed}</small><button data-do="undo" ${disabled(historyLog.length<2)}>Undo</button></div>
    <div class="players ${motion==='played'?'played':''}">${people}</div>
    ${cutInfo(g)}
    <div class="line notice"><span role="status">${promptText(g,draft,active)}${active&&hinted&&planHint?'<br><small>'+outlookText(planHint)+'</small>':''}</span>${action}</div>
    ${active&&hinted&&planHint?.strategy?strategyDetails(planHint.strategy):''}
    <div class="${active?'table':''}"><div style="min-width:0">
      <div class="map">${board(g,view,draft,active,tileLocked,motion)}</div>
      ${active?controls(draft):''}</div>${panel}</div>
    ${lastPicks.length?pickSummary(lastPicks):''}
    ${scorePanel(g,view)}`
}

function pickSummary(picks) {
  return `<div class="recent" aria-label="Recent picks">${picks.map(m=>`
    <div class="readout" title="Tile ${m.t+1} · Animal ${m.w+1}">
      <b>${m.name.split(' · ')[0]}</b>${mini(m.tile)}${badge(m.token)}${m.returned?'<small>Returned</small>':''}</div>`).join('')}</div>`
}
function turnMarket(m) {
  const g=m.game
  const slot=(old,next,taken,kind)=>`<div class="slot ${kind} ${taken?'taken':''}">
    <div>${old}</div>${taken && next?`<div class="refill">${next}</div>`:''}</div>`
  return `<aside><h2>Market</h2><div class="market">${m.tiles.map((tile,i)=>{
    const token=id=>id==null?'':badge(id)+'<b>'+species[id]+'</b>'
    return `<div>${slot(mini(tile),g.tiles[i]?mini(g.tiles[i]):'',i===m.t,'land')}
      ${slot(token(m.tokens[i]),token(g.tokens[i]),i===m.w||m.tokens[i]!==g.tokens[i],'token')}</div>`
  }).join('')}</div><small>Tile ${m.t+1} · Animal ${m.w+1}${m.t!==m.w?' · Spent 1 token':''}</small></aside>`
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
    <div class="line"><h2>${who} · ${g.scores[m.seat].total} pts</h2><small>${g.cards} · Seed ${g.seed}</small></div>
    ${pickSummary(playback.picks.slice(0,playback.picks.length-playback.queue.length))}
    <div class="line notice" role="status"><strong>${who} picked ${terrainName} and ${animal}${m.a==null?' · Returned':''}</strong>
    <span class="phase">${g.end?'Last turn':'Market refilled'}</span></div>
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
