from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import subprocess
import sys
import json

root = Path(__file__).resolve().parent
folder = root.parent / 'data/policy'
folder.mkdir(parents=True, exist_ok=True)
gen = int(sys.argv[1])
if not 1 <= gen <= 999:
    sys.exit('Choose generation 1 to 999.')
games = int(sys.argv[3]) if len(sys.argv)>3 else 80
if not 4<=games<=10000 or (gen<=2 and games!=80):
    sys.exit('Use 80 games for generations 1 and 2. Later runs allow 4 to 10,000 games.')
budget = int(sys.argv[2]) if len(sys.argv)>2 else (48 if gen<=2 else 800)
if gen<=2 and budget!=48 or gen>2 and budget not in [200,400,800,1600]:
    sys.exit('Use 48 for the original two generations, then 200, 400, 800 or 1600.')
previous = folder/f'model-{gen-1}.json'
if gen==3 and not previous.exists():
    raw = (root.parent/'engine/policyWeights.js').read_text().split('=',1)[1].strip()
    previous.write_text(json.dumps(json.loads(raw)))
if gen>1 and not previous.exists():
    sys.exit(f'Train generation {gen-1} first.')
if gen>2:
    import hashlib
    config = folder/f'config-{gen}.json'
    settings = dict(games=games, budget=budget, parent=hashlib.sha256(previous.read_bytes()).hexdigest())
    if config.exists() and json.loads(config.read_text())!=settings:
        sys.exit('This generation already has a different parent or budget. Use a new data directory.')
    if not config.exists() and any(folder.glob(f'game-{gen}-*.f32')):
        sys.exit('Found untracked self-play files for this generation. Move them aside before continuing.')
    config.write_text(json.dumps(settings))

def play(k):
    out = folder/f'game-{gen}-{k}.f32'
    if gen>2 and out.exists() and out.stat().st_size==80*24*34*4:
        return
    subprocess.run(['node', root/'selfplay.cjs', folder, str(gen), str(k), str(k+1),str(budget)],
                   check=True, stdout=subprocess.DEVNULL)

with ThreadPoolExecutor(max_workers=8) as pool:
    for n, job in enumerate(as_completed([pool.submit(play, k) for k in range(games)]), 1):
        job.result()
        if n%8 == 0 or n==games:
            print(f'Generation {gen}: {n}/{games} games', flush=True)
