const handle=createSession(data=>postMessage(data))
onmessage=event=>{
  try {
    postMessage(handle(event.data))
  } catch(error) {
    postMessage({error:error.message})
  }
}
