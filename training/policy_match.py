from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from random import Random
from statistics import mean
import subprocess
import argparse
import hashlib

root = Path(__file__).resolve().parent

def play(k):
    job = subprocess.run(['node',root/'policy_match.cjs',str(k),str(budget),str(candidate or ''),str(seed_base)],
                         check=True,text=True,stdout=subprocess.PIPE)
    rows = [json.loads(s) for s in job.stdout.splitlines()]
    if candidate:
        for row in rows:
            row.update(challenger=challenger_hash, incumbent=incumbent_hash)
    return rows

def summarize(games):
    wins = [0,0,0]
    points = [[],[]]
    ms = [[],[]]
    for g in games:
        winners = {int(i%2==g['parity']) for i in g['winners']}
        wins[2 if len(winners)>1 else winners.pop()] += 1
        for i,p in enumerate(g['scores']):
            points[int(i%2==g['parity'])].append(p)
        for i,t in enumerate(g['ms']):
            ms[i].append(t/40)
    return wins,list(map(mean,points)),list(map(mean,ms))

def report(games):
    wins,points,ms = summarize(games)
    print(labels,'wins and shared first places',wins)
    print('Mean scores',points,'ms/move',ms)
    assert len(games)==count*2
    paired = []
    for g in games:
        keys = list(zip(g['scores'],g['nature']))
        assert len(keys)==4 and g['winners']==[i for i,key in enumerate(keys) if key==max(keys)]
        assert g['budget']==budget and seed_base<=g['seed']<seed_base+10000
        if candidate:
            assert g['challenger']==challenger_hash and g['incumbent']==incumbent_hash
    for i in range(0,len(games),2):
        a,b = games[i:i+2]
        assert a['seed']==b['seed'] and a['cards']==b['cards'] and [a['parity'],b['parity']]==[0,1]
        w,_,_ = summarize([a,b])
        paired.append((w[1]-w[0])/2)
    assert len(set(g['seed'] for g in games))==len(paired)
    if len(paired)<2:
        print('One pair checks the runner. Use more seeds to compare strength.')
        return
    rand = Random(1300)
    boot = sorted(mean(rand.choices(paired,k=len(paired))) for _ in range(10000))
    print('Second minus first win rate and 95% paired bootstrap interval',mean(paired),boot[249],boot[9749])

if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('budget',type=int,nargs='?',default=800,choices=[200,400,800,1600])
    parser.add_argument('count',type=int,nargs='?',default=32)
    parser.add_argument('--candidate',type=int)
    parser.add_argument('--report',action='store_true')
    args = parser.parse_args()
    budget,count,gen = args.budget,args.count,args.candidate
    if not 1<=count<=10000 or gen is not None and not 3<=gen<=999:
        parser.error('Check the seed count or candidate generation.')
    folder = root.parent/'data/policy'
    candidate = folder/f'model-{gen}.json' if gen else None
    if candidate:
        labels = 'Published Policy, candidate'
        seed_base = 100000000+gen*10000
        challenger_hash = hashlib.sha256(candidate.read_bytes()).hexdigest()
        incumbent_hash = hashlib.sha256((root.parent/'engine/policyWeights.js').read_bytes()).hexdigest()
        dest = folder/f'arena-{gen}-{budget}-{count}.jsonl'
    else:
        labels = 'Neural, Policy'
        seed_base = 93000000
        dest = root/f'matches-policy-{budget}.jsonl'
    if args.report:
        games = [json.loads(s) for s in dest.read_text().splitlines()]
    else:
        games = []
        with ThreadPoolExecutor(max_workers=8) as pool, dest.with_suffix('.tmp').open('w') as f:
            for i,pair in enumerate(pool.map(play,range(count)),1):
                games.extend(pair)
                for g in pair:
                    print(json.dumps(g),file=f,flush=True)
                print(f'{i}/{count} pairs. {labels}, shared: {summarize(games)[0]}',flush=True)
        dest.with_suffix('.tmp').replace(dest)
    report(games)
