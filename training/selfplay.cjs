const {search,place,randomSource,startGame}=require('../tests/load.cjs')
const fs=require('node:fs')
const [dir,gen,first,last,simulations]=process.argv.slice(2)
const budget=Number(simulations??(Number(gen)<=2?48:800))
const model=Number(gen)===1?null:JSON.parse(fs.readFileSync(dir+'/model-'+(gen-1)+'.json'))
for(let k=Number(first);k<Number(last);k++) {
  const seed=82000000+10000*Number(gen)+k
  const rng=randomSource(seed^390111)
  const cards=k%4===0?'AAAAA':Array.from({length:5},()=>'ABCD'[rng(4)]).join('')
  const g=startGame({seed,cards,seat:0},randomSource(seed))
  const rows=[]
  const record=(inputs,visits)=>{
    if(inputs.length!==24||visits.reduce((x,y)=>x+y)!==budget) throw Error('Invalid training position')
    inputs.forEach((x,i)=>rows.push(...x,visits[i]))
  }
  while(g.turn<80) {
    const move=search(g,budget,undefined,true,true,{model,rng,record})
    place(g,move,randomSource(g.seed^Math.imul(g.turn+1,1000033)))
  }
  if(!rows.every(Number.isFinite)) throw Error('Invalid features')
  fs.writeFileSync(dir+'/game-'+gen+'-'+k+'.f32',new Float32Array(rows))
  console.log(gen,k,cards)
}
