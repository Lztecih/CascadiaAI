from base64 import b64encode
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
MODULES = ('rules', 'board', 'setup', 'match', 'app')
ENGINE = ('tiles', 'scoring', 'game', 'features', 'weights', 'neural', 'policyWeights', 'policy', 'boardPolicy', 'graphValue', 'tactics','planning', 'search', 'session')


def build(board=None, *, published=False):
    modules = list(ENGINE)
    if board and 'plan' in board:
        modules[modules.index('policyWeights')] = 'rolloutV4'
    v12 = board and board.get('v12')
    if v12:
        modules.insert(-2, 'adaptation')
        modules.insert(-2, 'strategy')
        modules = ['v12_' + m if m in ('game', 'weights', 'tactics', 'planning', 'adaptation', 'strategy', 'search', 'session') else m for m in modules]
        modules.append('v12')
    worker = '\n'.join((ROOT / 'engine' / f'{name}.js').read_text() for name in modules)
    if v12:
        worker = 'let labSpots=4\n' + worker
    if board is not None:
        if board.get('kind') != 'hex-policy-v1':
            raise ValueError('Expected the experimental board model')
        if 'value' in board and board['value'].get('kind') != 'hex-value-v2':
            raise ValueError('Expected the Hex Value V2 checkpoint')
        worker += '\nconst sessionPolicy = ' + json.dumps(board, allow_nan=False)
    worker += '\n' + (WEB / 'worker.js').read_text()
    html = (WEB / 'shell.html').read_text()
    html = html.replace('/*ATLAS*/', b64encode((WEB / 'habitats.jpg').read_bytes()).decode('ascii'))
    html = html.replace('/*THEME*/', (WEB / 'theme.css').read_text())
    html = html.replace('<!--HELP-->', (WEB / 'help.html').read_text())
    scripts = ['const workerSource=' + json.dumps(worker)]
    scripts.extend((WEB / f'{name}.js').read_text() for name in MODULES)
    if board is not None:
        tactics = 'win' in board
        value = 'value' in board
        label = 'Hex Value V2' if value else 'Hex Policy'
        save_key = 'cascadia.hex.value.v2' if value else 'cascadia.hex.v1'
        description = ('Estimates final scores from connected habitats and wildlife across each board.'
                       if value else 'Reads nearby hexes, wildlife supply and rival picks before searching.')
        if tactics:
            if board['win'].get('kind') != 'hex-v3' or value:
                raise ValueError('Unexpected tactics model')
            label = 'Tactics V3'
            save_key = 'cascadia.tactics.v3'
            description = 'Weighs first-place chances, redraws wildlife and checks the last move for ties.'
        if 'plan' in board:
            plan = board['plan']
            if not tactics or plan.get('kind') != 'hex-plan-v4' or len(plan.get('w', [])) != 195:
                raise ValueError('Unexpected planner model')
            label = 'Planner Hex' if published else 'Planner V4'
            save_key = 'cascadia.planner.v4'
            description = 'Looks for wildlife combinations and habitat connections up to five rounds ahead.'
        if v12:
            label = 'Planner Hex V12'
            save_key = 'cascadia.planner.v12'
            description = 'Compares up to 72 moves at 800 simulations. Uses a value network trained on Planner V4 games.'
        title = label + (' MCTS' if published else ' experiment')
        short_label = title if published else label
        if published:
            scripts = [s.replace("neural:'Neural'", "neural:'Neural MCTS'").replace('MCTS · ', '') for s in scripts]
        html = html.replace('Practice table', title).replace('Policy MCTS', label + ' MCTS')
        scripts = [s.replace('cascadia.practice.v3', save_key)
                   .replace("policy:['Policy MCTS'", f"policy:['{label} MCTS'")
                   .replace("policy:'Policy'", f"policy:'{short_label}'")
                   .replace('Uses moves learned from self-play to guide the search.', description)
                   for s in scripts]
    return html.replace('/*APP*/', '\n'.join(scripts).replace('</script>', '<\\/script>'))


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--board', type=Path)
    mode.add_argument('--classic', action='store_true', help='Build using the original policy only')
    args = parser.parse_args()
    if args.board:
        model = json.loads(args.board.read_text())
        target = 'CascadiaHexValueV2.html' if 'value' in model else 'CascadiaHex.html'
        if 'win' in model:
            target = 'CascadiaTacticsV3.html'
        if 'plan' in model:
            target = 'CascadiaPlannerV4.html'
        (ROOT / target).write_text(build(model))
        raise SystemExit
    (ROOT / 'docs').mkdir(exist_ok=True)
    (ROOT / 'docs/.nojekyll').touch()
    checkpoint = ROOT / 'engine' / 'plannerV4.json'
    model = json.loads(checkpoint.read_text())
    model['v12'] = True
    html = build() if args.classic else build(model, published=True)
    for name in ['docs/index.html', 'CascadiaPractice.html', 'practice.html']:
        (ROOT / name).write_text(html)
