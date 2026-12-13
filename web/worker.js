const runtimeUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
let runtime
async function loadSource(path) {
  const origins = [
    'https://cdn.jsdelivr.net/gh/urunsiyabend/cascadia-bot@' + bundle.commit,
    'https://raw.githubusercontent.com/urunsiyabend/cascadia-bot/' + bundle.commit
  ]
  for (const origin of origins) {
    try {
      const result = await fetch(origin+'/cascadia_bot/'+path)
      if (result.ok) return await result.text()
    } catch {}
  }
  throw Error('โหลดเอนจินไม่ได้ '+path)
}
async function boot() {
  importScripts(runtimeUrl+'pyodide.js')
  const python = await loadPyodide({indexURL:runtimeUrl})
  const files = {...bundle.files}
  await Promise.all(bundle.external.map(async path=>{
    files['third_party/cascadia-bot/cascadia_bot/'+path] = await loadSource(path)
  }))
  for (const [path,source] of Object.entries(files)) {
    const target = python.FS.cwd() + '/' + path
    if (path.includes('/')) python.FS.mkdirTree(target.slice(0,target.lastIndexOf('/')))
    python.FS.writeFile(target,source)
  }
  python.globals.set('reportSearch',(seat,done,total)=>postMessage({progress:{seat,done,total}}))
  python.globals.set('reportMove',frame=>postMessage({frame:JSON.parse(frame)}))
  python.runPython('from session import session\nsession.report_move = reportMove\nimport table\ntable.report_search = reportSearch')
  return python
}
onmessage = async event=>{
  try {
    runtime ??= await boot()
    runtime.globals.set('payload',JSON.stringify(event.data))
    postMessage(JSON.parse(runtime.runPython('session.handle(payload)')))
  } catch(error) {
    postMessage({error:String(error)})
  }
}
