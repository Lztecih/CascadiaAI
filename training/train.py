import os
os.environ['VECLIB_MAXIMUM_THREADS'] = '1'
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import json
import sys
from pathlib import Path
import numpy as np

folder = Path(sys.argv[1] if len(sys.argv)>1 else 'data/standalone-v1')
root = Path(__file__).resolve().parents[1]
rng = np.random.default_rng(4619)


def split(start, end):
    files = [folder / f'games-{i:06}.f32' for i in range(start, end, 256)]
    data = np.concatenate([np.fromfile(p, np.float32) for p in files]).reshape(-1, 79)
    assert np.array_equal(data[:, 0], np.repeat(np.arange(start, end), 76))
    assert np.all(np.isfinite(data))
    assert np.array_equal(data[:, 2], np.tile(np.arange(4), len(data)//4))
    x = data[:, 4:-1].copy()
    actual = data[:, -1].copy()
    trend = data[:, 3] + 4.6*x[:, 0]
    potential = np.minimum(x[:, 5], 9)*.15 + x[:, 9]*x[:, 34]*.85
    classic = trend + np.minimum(1, x[:, 0]/3)*potential
    return x, trend, actual, classic


def run(x, params):
    a, b, c, d, e, f = params
    u = np.maximum(0, x @ a + b)
    v = np.maximum(0, u @ c + d)
    return u, v, v @ e + f


def errors(pred, actual):
    diff = pred-actual
    centered = diff.reshape(-1, 4)
    centered = centered - centered.mean(1, keepdims=True)
    return dict(mae=float(np.abs(diff).mean()), rmse=float(np.sqrt(np.mean(diff**2))),
                relative_rmse=float(np.sqrt(np.mean(centered**2))))


def export(params, mean, std):
    a, b, c, d, e, f = [val.astype(np.float64) for val in params]
    a /= std[:, None]
    b -= mean @ a
    def rounded(x):
        return np.round(x, 8).tolist()
    model = [rounded(p) for p in (a.T,b,c.T,d,e[:, 0]*6,f[0]*6)]
    (root / 'engine/weights.js').write_text('const valueWeights = '+json.dumps(model, separators=(',',':'))+'\n')
    return model


def train():
    x, base, actual, _ = split(0, 5120)
    val, val_base, val_actual, _ = split(5120, 5632)
    mean = x.mean(0, dtype=np.float64)
    std = np.maximum(x.std(0, dtype=np.float64), .05)
    for inputs in (x, val):
        inputs -= mean
        inputs /= std
    y = ((actual-base)/6).reshape(-1,1)
    params = []
    for n, m in [(74,48),(48,24),(24,1)]:
        params.extend([rng.normal(0, np.sqrt(1/n), (n,m)).astype('f'),np.zeros(m,'f')])
    first = [np.zeros_like(p) for p in params]
    second = [np.zeros_like(p) for p in params]
    step, best, epoch_best = 0, np.inf, -1
    for epoch in range(1, 41):
        lr = .002 if epoch<=18 else .0008 if epoch<=30 else .0003
        order = (rng.permutation(len(x)//4)[:, None]*4+np.arange(4)).reshape(-1)
        for k in range(0,len(x),1024):
            ids = order[k:k+1024]
            data = x[ids]
            a,b,c,d,e,f = params
            u,v,pred = run(data, params)
            err = (pred-y[ids]).reshape(-1,4)
            dy = ((2*err-err.mean(1, keepdims=True))/len(ids)).reshape(-1,1)
            dv = (dy @ e.T)*(v>0)
            du = (dv @ c.T)*(u>0)
            grads = (data.T @ du, du.sum(0), u.T @ dv, dv.sum(0), v.T @ dy, dy.sum(0))
            step += 1
            for p, grad, m, s in zip(params, grads, first, second):
                m *= .9
                m += .1*grad
                s *= .999
                s += .001*grad**2
                p -= lr*(m/(1-.9**step))/(np.sqrt(s/(1-.999**step))+1e-8)
        estimate = val_base + run(val,params)[2][:,0]*6
        metrics = errors(estimate,val_actual)
        loss = metrics['rmse']**2 + metrics['relative_rmse']**2
        print(f"Epoch {epoch:2}   validation MAE {metrics['mae']:.4f}   RMSE {metrics['rmse']:.4f}", flush=True)
        if loss<best:
            best, epoch_best = loss, epoch
            chosen = [p.copy() for p in params]
        elif epoch-epoch_best>=7:
            break
    features, line, truth, classic = split(5632, 6144)
    model = export(chosen, mean, std)
    a,b,c,d,e,f = map(np.array,model)
    u = np.maximum(0,features @ a.T+b)
    v = np.maximum(0,u @ c.T+d)
    result = np.where(features[:,0]>0,line+v @ e+f,line)
    report = dict(train_games=5120, validation_games=512,test_games=512,
                  train_rows=len(x),test_rows=len(truth),epoch=epoch_best,
                  classic=errors(classic,truth),neural=errors(result,truth))
    print(json.dumps(report, indent=2))
    (root / 'training/metrics.json').write_text(json.dumps(report,indent=2)+'\n')
    np.savetxt(folder / 'predictions.txt',result[:8])

if __name__=='__main__':
    train()
