const {startGame,place,randomSource,search,standings}=require('./load.cjs')
const budget=Number(process.argv[2]||800)
const seed=Number(process.argv[3]||19423865)
const cards=process.argv[4]||'AAAAA'
function play(special) {
  const g=startGame({seed,seat:0,cards},randomSource(seed))
  while(g.turn<80) {
    const move=search(g,g.turn%4===special?budget:400)
    place(g,move,randomSource(g.seed^Math.imul(g.turn+1,1000033)))
  }
  return standings(g.boards).map(s=>s.total)
}
console.log({seed,cards,budget})
const base=play(-1)
console.log('All Policy MCTS 400',base)
for (let seat=0;seat<4;seat++) {
  const scores=play(seat)
  console.log('Test seat',seat+1,scores,'change',scores[seat]-base[seat])
}
