const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {policyLogits}=require('../tests/load.cjs')
const report=require('./policy-metrics.json').at(-1)
let count=0,loss=0
for(let gen=1;gen<=2;gen++) for(let k=72;k<80;k++) {
  const data=fs.readFileSync(path.join(__dirname,'../data/policy','game-'+gen+'-'+k+'.f32'))
  const values=new Float32Array(data.buffer,data.byteOffset,data.length/4)
  for(let start=0;start<values.length;start+=24*34) {
    const inputs=Array.from({length:24},(_,i)=>values.subarray(start+34*i,start+34*i+33))
    const logits=policyLogits(inputs)
    const peak=Math.max(...logits)
    const total=Math.log(logits.reduce((a,v)=>a+Math.exp(v-peak),0))+peak
    logits.forEach((v,i)=>loss+=(total-v)*(values[start+34*i+33]-1)/24)
    count++
  }
}
assert.equal(count,report.validation_positions)
assert(Math.abs(loss/count-report.validation_cross_entropy)<1e-5)
console.log('Policy export matches training on',count,'validation positions. Cross-entropy',loss/count)
