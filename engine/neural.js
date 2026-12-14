function dense(inputs,weights,bias) {
  const out=new Float64Array(bias.length)
  for (let j=0;j<out.length;j++) {
    const row=weights[j]
    let v=bias[j]
    for (let k=0;k<inputs.length;k++) v+=row[k]*inputs[k]
    out[j]=Math.max(0,v)
  }
  return out
}

function neuralPoints(x,total) {
  if (!x[0]) return total
  const [first,b1,second,b2,last,b3]=valueWeights
  const hidden=dense(dense(x,first,b1),second,b2)
  let prediction=total+4.6*x[0]+b3
  for (let i=0;i<hidden.length;i++) prediction+=hidden[i]*last[i]
  return prediction
}
