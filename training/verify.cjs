const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {neuralPoints}=require('../tests/load.cjs')
const metrics=require('./metrics.json')
const folder=process.argv[2]||'data/standalone-v1'
let n=0,error=0,square=0
for(const id of [5632,5888]){
  const data=fs.readFileSync(path.join(folder,'games-'+String(id).padStart(6,'0')+'.f32'))
  const values=new Float32Array(data.buffer,data.byteOffset,data.length/4)
  for(let start=0;start<values.length;start+=79){
    const y=neuralPoints(values.subarray(start+4,start+78),values[start+3])
    const d=y-values[start+78]
    error+=Math.abs(d)
    square+=d*d
    n++
  }
}
assert.equal(n,metrics.test_rows)
assert(Math.abs(error/n-metrics.neural.mae)<.00001)
assert(Math.abs(Math.sqrt(square/n)-metrics.neural.rmse)<.00001)
console.log('JavaScript evaluation verified on',n,'holdout rows, MAE',error/n)
