import os
os.environ['VECLIB_MAXIMUM_THREADS'] = '1'
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import json
import sys
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
folder = root/'data/policy'
gen = int(sys.argv[1])
if not 1<=gen<=999:
    sys.exit('Choose generation 1 to 999.')
games, budget = 80, 48
if gen>2:
    import hashlib
    config = json.loads((folder/f'config-{gen}.json').read_text())
    games, budget = config['games'],config['budget']
    parent = (folder/f'model-{gen-1}.json').read_bytes()
    if hashlib.sha256(parent).hexdigest()!=config['parent']:
        sys.exit('The previous policy changed. Use the same weights that generated the data.')
rng = np.random.default_rng(16509+gen)


def dataset(games):
    rows = [np.fromfile(folder/f'game-{i}-{k}.f32',np.float32).reshape(80,24,34)
            for i in range(1 if gen<=2 else gen,gen+1) for k in games]
    data = np.concatenate(rows)
    assert np.isfinite(data).all() and (data[:,:,33].sum(axis=1)==budget).all()
    visits = data[:,:,33]-1
    assert (visits>=0).all()
    return data[:,:,:33].copy(), visits/(budget-24)


def predict(x,params):
    w,b,v = params
    h = np.maximum(0, x.reshape(-1,33) @ w+b)
    logits = (h @ v).reshape(-1,24)
    exp = np.exp(logits-logits.max(axis=1,keepdims=True))
    return h, exp/exp.sum(axis=1,keepdims=True)


def loss(pred,target):
    return float(-np.mean((target*np.log(np.maximum(pred,1e-12))).sum(axis=1)))


split = games-max(1,games//10)
x,y = dataset(range(split))
val,truth = dataset(range(split,games))
params = [rng.normal(0, .19, (33,32)).astype('f'), np.zeros(32,'f'),
          rng.normal(0, .15, (32,1)).astype('f')]
if gen>2:
    a,b,c = [np.asarray(t,dtype='f') for t in json.loads(parent)]
    params = [a.T.copy(),b,c[:,None]]
first = [np.zeros_like(p) for p in params]
second = [np.zeros_like(p) for p in params]
best,step = np.inf,0
if gen>2:
    best,chosen,at = loss(predict(val,params)[1],truth),[p.copy() for p in params],0
    initial = best
for epoch in range(1,51):
    order = rng.permutation(len(x))
    for pos in range(0,len(x),96):
        idx = order[pos:pos+96]
        h,p = predict(x[idx],params)
        dz = ((p-y[idx])/len(idx)).reshape(-1,1)
        dh = (dz @ params[2].T)*(h>0)
        grads = [x[idx].reshape(-1,33).T @ dh, dh.sum(0), h.T @ dz]
        step += 1
        for w,d,m,s in zip(params,grads,first,second):
            m *= .9
            m += .1*d
            s *= .999
            s += .001*d*d
            w -= (.002 if gen<=2 else .0005)*(m/(1-.9**step))/(np.sqrt(s/(1-.999**step))+1e-8)
    score = loss(predict(val,params)[1],truth)
    if score < best:
        best,chosen,at = score,[p.copy() for p in params],epoch
    elif epoch-at>=6:
        break
w,b,v = chosen
model = [np.round(a.astype(float),8).tolist() for a in (w.T,b,v[:,0])]
raw = json.dumps(model,separators=(',',':'))
(folder/f'model-{gen}.json').write_text(raw)
stats = dict(generation=gen, games=games, train_positions=len(x), validation_positions=len(val),
             epoch=at, validation_cross_entropy=best, uniform=float(np.log(24)))
if gen>2:
    stats.update(parent_cross_entropy=initial, budget=budget)
    print('Candidate saved to',folder/f'model-{gen}.json')
print(stats)
(folder/f'metrics-{gen}.json').write_text(json.dumps(stats))
if gen==2:
    (root/'engine/policyWeights.js').write_text('const policyWeights = '+raw+'\n')
    metrics = [json.loads((folder/f'metrics-{i}.json').read_text()) for i in [1,2]]
    (root/'training/policy-metrics.json').write_text(json.dumps(metrics,indent=2)+'\n')
