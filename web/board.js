const species = ['หมี','กวาง','แซลมอน','เหยี่ยว','จิ้งจอก']
const habitat = ['ภูเขา','ป่า','ทุ่งหญ้า','พื้นที่ชุ่มน้ำ','แม่น้ำ']
const colors = ['#aaa2b2','#509465','#f0bf54','#9fd2bb','#5cace0']
const ink = ['#784a37','#88552d','#ad423b','#334958','#c05222']
const shapes = [
  '<circle r="13"/><circle cx="-10" cy="-9" r="6"/><circle cx="10" cy="-9" r="6"/><ellipse cy="6" rx="8" ry="6" fill="#efd8af"/><path d="M-4 3H4L0 8Z"/>',
  '<path d="M-8 -5L-14 -2 -9 4 -4 5 -3 13 3 13 5 5 14 -2 8 -5Z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M-4 0L-7 -10M4 0L7 -10M-6 -5L-13 -9 -14 -15M6 -5L13 -9 14 -15"/>',
  '<path d="M-17 -9L-9 -4Q3 -15 17 0Q3 15 -9 4L-17 9 -15 0Z"/><circle cx="9" cy="-1" r="2" fill="white"/>',
  '<path d="M-17 -11L-4 -7 0 -12 4 -7 17 -11 12 0 5 3 7 13 0 10 -7 13 -5 3 -12 0Z"/><path fill="#ffe1a2" d="M-3 -5H3L0 2Z"/>',
  '<path d="M-15 -15L-5 -9H5L15 -15 12 1 0 14 -12 1Z"/><path d="M-13 0L0 6 13 0 0 14Z" fill="#ffeacd"/><circle cy="10" r="3" fill="#25312d"/>'
]
function stamp(id, x=0, y=0, scale=1, placed=false) {
  const eyes = [0,1,4].includes(id) ? '<g fill="#201a16"><circle cx="-5" cy="-2" r="1.7"/><circle cx="5" cy="-2" r="1.7"/></g>' : ''
  return `<g transform="translate(${x} ${y}) scale(${scale})" color="${ink[id]}" fill="currentColor">
    <circle r="20" fill="#fff9e6" stroke="${placed?'#133d35':ink[id]}" stroke-width="${placed?4:1.4}"/>
    ${shapes[id]}${eyes}</g>`
}
function badge(id) {
  return `<svg viewBox="-23 -23 46 46" aria-label="${species[id]}">${stamp(id)}</svg>`
}
const xy = ([q,r]) => [Math.sqrt(3)*46*(q+r/2),69*r]
function vertex(i) {
  const angle = (90-i*60)*Math.PI/180
  return [45*Math.cos(angle),45*Math.sin(angle)].join(',')
}
const outline = Array.from({length:6}, (_,i)=>vertex(i)).join(' ')
function hex(cell, rotation=0) {
  const terrain = cell.e.map((_,i)=>{
    const color = colors[cell.e[(i-rotation+6)%6]]
    return `<polygon points="0,0 ${vertex(i)} ${vertex(i+1)}" fill="${color}" stroke="${color}"/>`
  }).join('')
  if (cell.a!=null) return terrain + stamp(cell.a,0,0,1.23,true)
  const layout = [[],[[0,0]], [[-16,0],[16,0]], [[-15,-10],[15,-10],[0,15]]]
  return terrain + cell.w.map((id,i)=>stamp(id,...layout[cell.w.length][i],cell.w.length===1?.86:.65)).join('')
}
const mini = (cell,r=0)=>`<svg viewBox="-48 -48 96 96">${hex(cell,r)}</svg>`
const same = (a,b)=>a && b && a[0]===b[0] && a[1]===b[1]
function board(game, view, draft, active) {
  const {p,t,a,r,w} = draft
  const cells = [...game.boards[view]]
  if (active) for (const pos of game.front) {
    cells.push(same(pos,p) ? {...game.tiles[t],p:pos,fresh:true} : {p:pos,empty:true})
  }
  const coords = cells.map(cell=>xy(cell.p))
  const min = [0,1].map(i=>Math.min(...coords.map(c=>c[i]))-52)
  const size = min.map((start,i)=>Math.max(...coords.map(c=>c[i]))+52-start)
  const content = cells.map(cell=>{
    const target = active && p && !cell.empty && cell.a==null && cell.w.includes(game.tokens[w])
    const selected = active && same(a,cell.p)
    const action = target?'animal':cell.empty && t!=null?'place':''
    const edge = selected?'#082b24':target?'#ffcf39':cell.fresh?'#c65023':'#8ca69a'
    const label = cell.empty?'วางแผ่น':[...new Set(cell.e)].map(h=>habitat[h]).join(' / ')+' '+(cell.a!=null?species[cell.a]:cell.w.map(id=>species[id]).join(' '))
    const attr = action?`role="button" tabindex="0" data-do="${action}" data-pos="${cell.p}" aria-label="${label} ${cell.p}"`:''
    const body = cell.empty?`<text font-size="22" fill="#58786c">${t==null?'':'+'}</text>`:hex(selected?{...cell,a:game.tokens[w]}:cell,cell.fresh?r:0)
    return `<g transform="translate(${xy(cell.p)})" ${attr}><title>${label}</title>${body}
      <polygon points="${outline}" fill="${cell.empty?'#ffffff44':'none'}" stroke="${edge}" stroke-width="${target||cell.fresh?4:1}" ${cell.empty?'stroke-dasharray="5 5"':''}/></g>`
  }).join('')
  return `<svg viewBox="${[...min,...size].join(' ')}">${content}</svg>`
}
