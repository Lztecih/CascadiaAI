const {startGame,randomSource,search,place,publicState,policyWeights}=require('../tests/load.cjs')
if(!policyWeights) throw Error('Train the policy first')
const k=Number(process.argv[2]),budget=Number(process.argv[3])
if (!Number.isInteger(k)||k<0||k>=10000||budget<200) throw Error('Check match parameters')
const file=process.argv[4]
const candidate=file?JSON.parse(require('node:fs').readFileSync(file,'utf8')):policyWeights
const seed=Number(process.argv[5]||93000000)+k, rng=randomSource(seed^77123)
const cards=k%4===0?'AAAAA':Array.from({length:5},()=>'ABCD'[rng(4)]).join('')
for(let parity=0;parity<2;parity++) {
  const g=startGame({seed,cards,seat:0,mode:'neural',budget},randomSource(seed))
  const ms=[0,0]
  while (g.turn<80) {
    const guided=g.turn%2===parity
    const start=performance.now()
    const m=search(g,budget,undefined,true,!!file||guided,null,guided?candidate:policyWeights)
    ms[Number(guided)]+=performance.now()-start
    place(g,m,randomSource(g.seed^Math.imul(g.turn+1,1000033)))
  }
  const {scores,winners}=publicState(g)
  console.log(JSON.stringify({seed,cards,budget,parity,scores:scores.map(s=>s.total),
    nature:scores.map(s=>s.nature_tokens),winners,ms:ms.map(Math.round)}))
}
