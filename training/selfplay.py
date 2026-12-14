from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent
folder = root.parent / 'data/policy'
folder.mkdir(parents=True, exist_ok=True)
gen = int(sys.argv[1])
assert 1 <= gen <= 2

def play(k):
    subprocess.run(['node', root/'selfplay.cjs', folder, str(gen), str(k), str(k+1)],
                   check=True, stdout=subprocess.DEVNULL)

with ThreadPoolExecutor(max_workers=8) as pool:
    for n, job in enumerate(as_completed([pool.submit(play, k) for k in range(80)]), 1):
        job.result()
        if n%8 == 0:
            print(f'Generation {gen}: {n}/80 games', flush=True)
