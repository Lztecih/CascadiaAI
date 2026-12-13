onmessage = async ({data})=>{
  try {
    const response=await fetch(self.location.origin+'/move',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    postMessage(await response.json())
  } catch(error) { postMessage({error:String(error)}) }
}
