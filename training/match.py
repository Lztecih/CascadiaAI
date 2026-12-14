import subprocess, sys, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from statistics import mean, stdev

budget = int(sys.argv[1]) if len(sys.argv)>1 else 16
count = int(sys.argv[2]) if len(sys.argv)>2 else 32
root = Path(__file__).resolve().parent

def pair(seed):
    result = subprocess.run(['node',str(root/'match.cjs'),str(seed),'1',str(budget)],
                            capture_output=True,text=True,check=True)
    return [json.loads(line) for line in result.stdout.splitlines()]

if __name__ == '__main__':
    dest = root / f'matches-{budget}.jsonl'
    scores = [[],[]]
    differences, wins = [],0
    with ThreadPoolExecutor(max_workers=4) as pool, dest.open('w') as f:
        for i, games in enumerate(pool.map(pair,range(count))):
            totals = [[],[]]
            for g in games:
                print(json.dumps(g),file=f,flush=True)
                for seat,points in enumerate(g['scores']):
                    variant = int(seat%2==g['parity'])
                    totals[variant].append(points)
                    scores[variant].append(points)
                wins += mean(int(s%2==g['parity']) for s in g['winners'])
            differences.append(mean(totals[1])-mean(totals[0]))
            print(f'{i+1}/{count} pairs, delta {mean(differences):+.3f}, wins {wins}/{2*i+2}',flush=True)
    print('Classic and neural means',list(map(mean,scores)))
    if count>1:
        print('Paired standard error',stdev(differences)/(count**.5))
