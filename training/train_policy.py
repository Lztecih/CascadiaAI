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
assert gen in [1,2]
rng = np.random.default_rng(16509+gen)


def dataset(games):
    rows = [np.fromfile(folder/f'game-{i}-{k}.f32',np.float32).reshape(80,24,34)
            for i in range(1,gen+1) for k in games]
    data = np.concatenate(rows)
    assert np.isfinite(data).all() and (data[:,:,33].sum(axis=1)==48).all()
    visits = data[:,:,33]-1
    assert (visits>=0).all()
    return data[:,:,:33].copy(), visits/24


def predict(x,params):
    w,b,v = params
    h = np.maximum(0, x.reshape(-1,33) @ w+b)
    logits = (h @ v).reshape(-1,24)
    exp = np.exp(logits-logits.max(axis=1,keepdims=True))
    return h, exp/exp.sum(axis=1,keepdims=True)


def loss(pred,target):
    return float(-np.mean((target*np.log(np.maximum(pred,1e-12))).sum(axis=1)))


x,y = dataset(range(72))
val,truth = dataset(range(72,80))
params = [rng.normal(0, .19, (33,32)).astype('f'), np.zeros(32,'f'),
          rng.normal(0, .15, (32,1)).astype('f')]
first = [np.zeros_like(p) for p in params]
second = [np.zeros_like(p) for p in params]
best,step = np.inf,0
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
            w -= .002*(m/(1-.9**step))/(np.sqrt(s/(1-.999**step))+1e-8)
    score = loss(predict(val,params)[1],truth)
    if score < best:
        best,chosen,at = score,[p.copy() for p in params],epoch
    elif epoch-at>=6:
        break
w,b,v = chosen
model = [np.round(a.astype(float),8).tolist() for a in (w.T,b,v[:,0])]
raw = json.dumps(model,separators=(',',':'))
(folder/f'model-{gen}.json').write_text(raw)
stats = dict(generation=gen, games=80, train_positions=len(x), validation_positions=len(val),
             epoch=at, validation_cross_entropy=best, uniform=float(np.log(24)))
print(stats)
(folder/f'metrics-{gen}.json').write_text(json.dumps(stats))
if gen==2:
    (root/'engine/policyWeights.js').write_text('const policyWeights = '+raw+'\n')
    metrics = [json.loads((folder/f'metrics-{i}.json').read_text()) for i in [1,2]]
    (root/'training/policy-metrics.json').write_text(json.dumps(metrics,indent=2)+'\n')
