from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess
import sys

output = Path(sys.argv[1] if len(sys.argv)>1 else 'data/standalone-v1')
source = Path(__file__).with_suffix('.cjs')
def run(start):
    target = output / f'games-{start:06}.f32'
    if target.exists() and target.stat().st_size == 256 * 76 * 79 * 4:
        return
    subprocess.run(['node',str(source),str(output),str(start),'256'],check=True)

if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(run, range(0,6144,256)))
