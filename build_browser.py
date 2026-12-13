from base64 import b64encode
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
ENGINE = ROOT / 'third_party/cascadia-bot/cascadia_bot'
COMMIT = 'ca1da4876d3853c8e4e84167eb7361aa546bc551'
MODULES = ('rules', 'board', 'setup', 'match', 'app')
CORE = ('__init__', 'hexgrid', 'components', 'runner', 'game', 'board', 'scoring')
BOTS = ('__init__','base','evaluation','features','lookahead','mce','mcts','plan',
        'probability','simple','value','wipes')


def browser_worker(local):
    files = {name: (ROOT / name).read_text() for name in ('table.py', 'models/a4_v1.json')}
    files['session.py'] = (WEB / 'session.py').read_text()
    paths = [f'{name}.py' for name in CORE] + [f'bots/{name}.py' for name in BOTS]
    paths.append('models/value_4p.json')
    if local:
        for name in paths:
            path = ENGINE / name
            files[str(path.relative_to(ROOT))] = path.read_text()
    bundle = dict(commit=COMMIT, files=files, external=[] if local else paths)
    return 'const bundle=' + json.dumps(bundle) + '\n' + (WEB / 'worker.js').read_text()


def build(path, worker):
    html = (WEB / 'shell.html').read_text()
    html = html.replace('/*ATLAS*/', b64encode((WEB / 'habitats.jpg').read_bytes()).decode('ascii'))
    html = html.replace('/*THEME*/', (WEB / 'theme.css').read_text())
    html = html.replace('<!--HELP-->', (WEB / 'help.html').read_text())
    scripts = ['const workerSource=' + json.dumps(worker)]
    scripts.extend((WEB / f'{name}.js').read_text() for name in MODULES)
    path.write_text(html.replace('/*APP*/', '\n'.join(scripts).replace('</script>', '<\\/script>')))


if __name__ == '__main__':
    (ROOT / 'docs').mkdir(exist_ok=True)
    (ROOT / 'docs/.nojekyll').touch()
    build(ROOT / 'docs/index.html', browser_worker(False))
    if ENGINE.exists():
        build(ROOT / 'CascadiaPractice.html', browser_worker(True))
    build(ROOT / 'practice.html', (WEB / 'native.js').read_text())
