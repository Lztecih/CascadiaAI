from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from random import Random
from statistics import mean
import subprocess
import sys

root = Path(__file__).resolve().parent

def play(k):
    job = subprocess.run(['node',root/'policy_match.cjs',str(k),str(budget)],
                         check=True,text=True,stdout=subprocess.PIPE)
    return [json.loads(s) for s in job.stdout.splitlines()]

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
    print('Neural wins, policy wins, shared:',wins)
    print('Mean scores (Neural, policy):',points,'ms/move:',ms)
    paired = []
    for g in games:
        keys = list(zip(g['scores'],g['nature']))
        assert len(keys)==4 and g['winners']==[i for i,key in enumerate(keys) if key==max(keys)]
        assert g['budget']==budget and 93000000<=g['seed']<93010000
    for i in range(0,len(games),2):
        a,b = games[i:i+2]
        assert a['seed']==b['seed'] and a['cards']==b['cards'] and [a['parity'],b['parity']]==[0,1]
        w,_,_ = summarize([a,b])
        paired.append((w[1]-w[0])/2)
    assert len(set(g['seed'] for g in games))==len(paired)
    rand = Random(1300)
    boot = sorted(mean(rand.choices(paired,k=len(paired))) for _ in range(10000))
    print('Policy minus Neural win rate and 95% paired bootstrap interval:',mean(paired),boot[249],boot[9749])

if __name__=='__main__':
    budget = int(sys.argv[1]) if len(sys.argv)>1 else 200
    count = int(sys.argv[2]) if len(sys.argv)>2 else 32
    dest = root/f'matches-policy-{budget}.jsonl'
    if '--report' in sys.argv:
        games = [json.loads(s) for s in dest.read_text().splitlines()]
    else:
        games = []
        with ThreadPoolExecutor(max_workers=8) as pool, dest.with_suffix('.tmp').open('w') as f:
            for i,pair in enumerate(pool.map(play,range(count)),1):
                games.extend(pair)
                for g in pair:
                    print(json.dumps(g),file=f,flush=True)
                print(f'{i}/{count} pairs. Neural, policy, shared: {summarize(games)[0]}',flush=True)
        dest.with_suffix('.tmp').replace(dest)
    report(games)
