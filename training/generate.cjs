const fs=require('node:fs')
const path=require('node:path')
const {startGame,place,randomSource,standings,rankMoves,valueInputs}=require('../tests/load.cjs')
const [folder,start=0,count=16]=process.argv.slice(2)
if(!folder) throw Error('Specify an output directory.')
fs.mkdirSync(folder,{recursive:true})
const target=path.join(folder,'games-'+String(start).padStart(6,'0')+'.f32')
const out=fs.openSync(target+'.tmp','w')
const begin=Date.now()
for (let id=Number(start);id<Number(start)+Number(count);id++) {
  const seed=31000000+id
  const rng=randomSource(seed^0x7156e21b)
  const cards=id%5===0?'AAAAA':Array.from({length:5},()=>'ABCD'[rng(4)]).join('')
  const g=startGame({seed,cards,seat:0},randomSource(seed))
  const phase=rng(4), rows=[]
  const styles=g.boards.map(()=>['value','value','value','value','builder','greedy'][rng(6)])
  while (g.turn<80) {
    const i=g.turn%4
    const options=rankMoves(g,i,{style:styles[i]})
    const top=rng(100)<18?Math.min(8,options.length):1
    const move=options[rng(top)]
    place(g,move,randomSource(g.seed^Math.imul(g.turn+1,1000033)))
    if (g.turn>=4&&g.turn%4===phase&&g.turn<80) {
      const scores=standings(g.boards)
      for (let j=0;j<4;j++) {
        const inputs=valueInputs(g,j,scores[j])
        rows.push([id,g.turn,j,scores[j].total,...inputs])
      }
    }
  }
  const final=standings(g.boards)
  for(const row of rows) row.push(final[row[2]].total)
  if(rows.length!==76||rows[0].length!==79) throw Error('Unexpected training shape')
  fs.writeSync(out,Buffer.from(Float32Array.from(rows.flat()).buffer))
  if ((id+1-Number(start))%128===0||id+1===Number(start)+Number(count)) {
    console.log('Start',start,'games',id+1-Number(start),'of',count,'seconds',Math.round((Date.now()-begin)/1000))
  }
}
fs.closeSync(out)
fs.renameSync(target+'.tmp',target)
