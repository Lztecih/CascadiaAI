const {startGame,randomSource,search,place,standings}=require('../tests/load.cjs')
const from=Number(process.argv[2]||0),count=Number(process.argv[3]||32),budget=Number(process.argv[4]||16)
for(let k=from;k<from+count;k++) {
  const seed=71000000+k
  const rng=randomSource(seed^77123)
  const cards=k%4===0?'AAAAA':Array.from({length:5},()=>'ABCD'[rng(4)]).join('')
  for (let parity=0;parity<2;parity++) {
    const g=startGame({seed,cards,seat:0,mode:'deep',budget},randomSource(seed))
    const ms=[0,0]
    while (g.turn<80) {
      const neural=g.turn%2===parity
      const start=performance.now()
      const m=search(g,budget,undefined,neural)
      ms[Number(neural)]+=performance.now()-start
      place(g,m,randomSource(g.seed^Math.imul(g.turn+1,1000033)))
    }
    const scores=standings(g.boards)
    const t=scores.map(s=>s.total*100+s.nature_tokens)
    const winners=t.flatMap((v,i)=>v===Math.max(...t)?[i]:[])
    console.log(JSON.stringify({seed,cards,budget,parity,scores:scores.map(s=>s.total),winners,ms:ms.map(Math.round)}))
  }
}
