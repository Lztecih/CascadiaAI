from base64 import b64encode
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
MODULES = ('rules', 'board', 'setup', 'match', 'app')
ENGINE = ('tiles', 'scoring', 'game', 'features', 'weights', 'neural', 'policyWeights', 'policy', 'search', 'session')


def build():
    worker = '\n'.join((ROOT / 'engine' / f'{name}.js').read_text() for name in ENGINE)
    worker += '\n' + (WEB / 'worker.js').read_text()
    html = (WEB / 'shell.html').read_text()
    html = html.replace('/*ATLAS*/', b64encode((WEB / 'habitats.jpg').read_bytes()).decode('ascii'))
    html = html.replace('/*THEME*/', (WEB / 'theme.css').read_text())
    html = html.replace('<!--HELP-->', (WEB / 'help.html').read_text())
    scripts = ['const workerSource=' + json.dumps(worker)]
    scripts.extend((WEB / f'{name}.js').read_text() for name in MODULES)
    return html.replace('/*APP*/', '\n'.join(scripts).replace('</script>', '<\\/script>'))


if __name__ == '__main__':
    (ROOT / 'docs').mkdir(exist_ok=True)
    (ROOT / 'docs/.nojekyll').touch()
    html = build()
    for name in ['docs/index.html', 'CascadiaPractice.html', 'practice.html']:
        (ROOT / name).write_text(html)
