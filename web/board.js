const species = ['หมี','กวาง','แซลมอน','เหยี่ยว','จิ้งจอก']
const habitat = ['ภูเขา','ป่า','ทุ่งหญ้า','พื้นที่ชุ่มน้ำ','แม่น้ำ']
const colors = ['#97a6ba','#175937','#efb533','#a8ce56','#2288c5']
const ink = ['#583525','#f4c451','#c62446','#215a9d','#ed7017']
const shapes = [
  `<path d="M-11 -4C-18 -11 -9 -16 -6 -10Q0 -12 6 -10C10 -16 18 -10 11 -4C16 6 9 12 0 12S-16 6 -11 -4Z"/>
   <g fill="currentColor"><circle cx="-5.7" cy="-2" r="1.65"/><circle cx="5.7" cy="-2" r="1.65"/>
   <path d="M-4 3Q0 1 4 3Q4 5 1 6L1 7Q2 9 5 7Q4 11 0 9Q-4 11 -5 7Q-2 9 -1 7L-1 6Q-4 5 -4 3Z"/></g>`,
  `<path fill="none" stroke="#4a2c1b" stroke-width="2.35" stroke-linecap="round" d="M-4 -4Q-14 -7 -12 -12M-8 -6L-7 -14M-4 -5L-3 -10M4 -4Q14 -7 12 -12M8 -6L7 -14M4 -5L3 -10"/>
   <path d="M-6 0Q-10 -4 -15 -2Q-13 3 -7 3L-3 13Q0 15 3 13L7 3Q13 3 15 -2Q10 -4 6 0L4 -5H-4Z"/>
   <path fill="currentColor" d="M-5 1L-2 2L-2 4Z M5 1L2 2L2 4Z M-2 10H2L0 12Z"/>`,
  `<g transform="rotate(-24)"><path d="M-16 -8L-9 -3Q-5 -6 -3 -6L-6 -10Q0 -11 4 -7Q13 -6 17 0Q12 6 2 7L-4 10L-3 6Q-6 5 -9 3L-16 8L-14 0Z"/>
   <path d="M7 -5Q4 0 7 5Q1 1 7 -5M2 0L-4 3L-2 0Z" fill="currentColor"/><circle cx="11" cy="-1.4" r="1.45" fill="currentColor"/></g>`,
  `<path d="M-2 -4Q-3 -10 2 -9L5 -6L2 -6L3 -3L15 -10L13 -5L17 -7L13 0L16 -1L10 4L5 3L3 5L7 12L0 14L-7 12L-3 5L-5 3L-10 4L-16 -1L-13 0L-17 -7L-13 -5L-15 -10Z"/>
   <path fill="currentColor" d="M-8 -1L-3 0L-5 1ZM8 -1L3 0L5 1ZM-1 7L0 12L1 7Z"/>`,
  `<path d="M-12 -13L-4 -7L0 -8L4 -7L12 -13L11 -1L14 3L5 9L0 14L-5 9L-14 3L-11 -1Z"/>
   <path fill="currentColor" d="M-10 -9L-6 -6L-10 -3ZM10 -9L6 -6L10 -3ZM-11 1L-5 0L0 6L5 0L11 1L5 4L0 10L-5 4Z"/>
   <path fill="#472919" d="M-9 0L-4 1L-4 3ZM9 0L4 1L4 3ZM-3 9H3L0 13Z"/>`
]
function stamp(id,x=0,y=0,scale=1,solid=false) {
  const rim=solid?`<circle cy="1.2" r="21.5" fill="#322412" opacity=".82"/>
    <circle r="21" fill="#fff2d3"/>`:''
  return `<g transform="translate(${x} ${y}) scale(${scale})" color="${ink[id]}">
    ${rim}<circle r="19.6" fill="currentColor" stroke="${solid?'#301c1359':'#fffae8'}" stroke-width="${solid?1:3}"/>
    ${solid?'<circle r="19" fill="url(#glaze)"/><circle r="17.4" fill="none" stroke="#fff4c6" stroke-opacity=".47" stroke-width=".65"/>':''}
    <g fill="${id===1?'#4a2c1b':'#fff9e8'}" transform="scale(${solid ? .92 : 1})">${shapes[id]}</g></g>`
}
function badge(id) {
  return `<svg viewBox="-23 -23 46 46" role="img" aria-label="${species[id]}">${stamp(id,0,0,1,true)}</svg>`
}
const xy = ([q,r]) => [Math.sqrt(3)*46*(q+r/2),69*r]
function vertex(i) {
  const angle = (90-i*60)*Math.PI/180
  return [45*Math.cos(angle),45*Math.sin(angle)].join(',')
}
const outline = Array.from({length:6}, (_,i)=>vertex(i)).join(' ')
const patterns=colors.map((color,i)=>`<pattern id="land-${i}" patternUnits="userSpaceOnUse" x="-48" y="-48" width="96" height="96" viewBox="${i%3*96} ${Math.floor(i/3)*96} 96 96">
  <rect width="288" height="192" fill="${color}"/><use href="#landscape"/>
</pattern>`).join('')
document.getElementById('paint').insertAdjacentHTML('beforeend',patterns)
function terrain(edges,rotation=0) {
  const start=edges.findIndex((id,i)=>id!==edges[(i+5)%6])
  let art=`<polygon points="${outline}" fill="url(#land-${edges[(start+3)%6]})"/>`
  if (start>=0) {
    const side=Array.from({length:4},(_,i)=>vertex(start+rotation+i)).join(' ')
    art+=`<polygon points="${side}" fill="url(#land-${edges[start]})"/>`
  }
  return art+`<polygon points="${outline}" fill="none" stroke="#594933" stroke-width="1.25" stroke-linejoin="round"/>
    <polygon points="${outline}" transform="scale(.971)" fill="none" stroke="#fff9de" stroke-opacity=".66" stroke-width="1.05"/>`
}
function hex(cell,rotation=0,drop=false) {
  const art=terrain(cell.e,rotation)
  if (cell.a!=null) {
    const token=stamp(cell.a,0,0,1.09,true)
    return art+(drop?`<g class="token-drop">${token}</g>`:token)
  }
  const layout=[[],[[0,0]],[[-12.8,0],[12.8,0]],[[-12.2,-7.2],[12.2,-7.2],[0,13.8]]]
  return art+cell.w.map((id,i)=>stamp(id,...layout[cell.w.length][i],cell.w.length===1 ? .69 : .52)).join('')
}
function mini(cell,r=0) {
  const label=[...new Set(cell.e)].map(i=>habitat[i]).join(' / ')+' · '+cell.w.map(i=>species[i]).join(' ')
  return `<svg viewBox="-48 -48 96 96" role="img" aria-label="${label}"><title>${label}</title>${hex(cell,r)}</svg>`
}
const same = (a,b)=>a && b && a[0]===b[0] && a[1]===b[1]
function board(game,view,draft,active,locked=false,motion='',move=null) {
  const {p,t,a,r,w} = draft
  const cells = [...game.boards[view]]
  if (active) for (const pos of game.front) {
    cells.push(same(pos,p) ? {...game.tiles[t],p:pos,fresh:true} : {p:pos,empty:true})
  }
  if (move) cells.sort((a,b)=>Number(!!same(a.p,move.p))-Number(!!same(b.p,move.p)))
  const coords = cells.map(cell=>xy(cell.p))
  const min = [0,1].map(i=>Math.min(...coords.map(c=>c[i]))-52)
  const size = min.map((start,i)=>Math.max(...coords.map(c=>c[i]))+52-start)
  const content = cells.map(cell=>{
    const arriving = move && same(cell.p,move.p)
    const animal = move && same(cell.p,move.a)
    const target = active && locked && !cell.empty && cell.a==null && cell.w.includes(game.tokens[w])
    const selected = active && locked && same(a,cell.p)
    const action = target?'animal':cell.fresh && !locked?'right':cell.empty && t!=null && !locked?'place':''
    const effect = cell.fresh && ['preview','land','left','right'].includes(motion) ? motion : ''
    const drop = selected && (motion==='land' || motion==='token')
    const edge = arriving?'#eaae32':selected?'#082b24':target?'#ffcf39':cell.fresh && !locked?'#c65023':cell.empty?'#8ca69a':'none'
    const label = cell.empty?'วางแผ่น':[...new Set(cell.e)].map(h=>habitat[h]).join(' / ')+' '+(cell.a!=null?species[cell.a]:cell.w.map(id=>species[id]).join(' '))
    const attr = action?`role="button" tabindex="0" data-do="${action}" data-pos="${cell.p}" aria-label="${action==='right'?'หมุนตามเข็ม 60° ':''}${label} ${cell.p}"`:''
    const body = cell.empty?`<text font-size="22" fill="#58786c">${t==null || locked?'':'+'}</text>`:hex(animal?{...cell,a:null}:selected?{...cell,a:game.tokens[w]}:cell,cell.fresh?r:0,drop)
    return `<g transform="translate(${xy(cell.p)})" ${attr}><title>${action==='right'?'กดเพื่อหมุนตามเข็ม 60° · ':''}${label}</title><g class="piece ${effect}${arriving?' arrive-tile':''}">${body}
      <polygon points="${outline}" fill="${cell.empty?'#ffffff44':'none'}" stroke="${edge}" stroke-width="${target||cell.fresh||arriving?4:1}" ${cell.empty?'stroke-dasharray="5 5"':''} ${cell.fresh&&!locked?'stroke-dasharray="7 3"':''}/></g>${animal?`<g class="arrive-animal">${stamp(cell.a,0,0,1.09,true)}</g>`:''}</g>`
  }).join('')
  return `<svg viewBox="${[...min,...size].join(' ')}">${content}</svg>`
}
