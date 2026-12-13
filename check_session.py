import json
from web.session import Session
from table import GreedyBot, MCEBot, TreeSearch, monte_carlo
from unittest.mock import patch


def request(session, action):
    return json.loads(session.handle(json.dumps(action)))


def test_session():
    session = Session()
    log = [dict(op='new', cards='DABCA', seat=1, mode='mix', seed=24, king=60)]
    game = request(session, log[0])['game']
    for turn in range(20):
        assert not game['end'] and game['turn'] == turn
        before = game
        hint = request(session, dict(op='hint'))['hint']
        assert request(session, dict(op='hint'))['hint'] == hint
        if turn == 3:
            replay = request(Session(), dict(op='restore', history=log))
            assert replay['game'] == before
            session = Session()
            assert request(session, dict(op='hint', recover=log))['hint'] == hint
        log.append(dict(op='play', **hint))
        game = request(session, log[-1])['game']
    assert game['end'] and game['turn'] == 20
    assert request(Session(), dict(op='restore', history=log))['game'] == game


def test_monte_carlo():
    for mode in ('deep', 'mix', 'fast'):
        spec = dict(op='new', cards='AAAAA', seat=0, seed=906)
        if mode != 'deep':
            spec['mode'] = mode
        session = Session()
        before = request(session, spec)['game']
        assert before['mode'] == mode
        if mode == 'deep':
            assert all(isinstance(bot, MCEBot) for bot in session.table.bots.values())
        with patch.object(MCEBot, 'choose_placement', autospec=True, side_effect=MCEBot.choose_placement) as search:
            move = request(session, dict(op='hint'))['hint']
            assert search.call_count == 1
        assert request(session, dict(op='hint'))['hint'] == move
        action = dict(op='play', **move)
        after = request(session, action)
        assert after == request(Session(), dict(op='restore', history=[spec, action]))


def test_search():
    spec = dict(op='new', cards='AAAAA', seat=0, seed=19423865, mode='deep', budget=1600)
    session = Session()
    before = request(session, spec)['game']
    assert before['budget'] == 1600
    for bot in session.table.bots.values():
        assert isinstance(bot, TreeSearch) and bot.iterations == 1600
    for budget, width in [(16, 6), (48, 8), (96, 12)]:
        bot = monte_carlo(1, budget)
        assert isinstance(bot, MCEBot) and bot.top_k == width and bot.iterations == budget
    for budget in (200, 400, 800):
        with patch('table.report_search') as progress:
            request(session, dict(op='hint', budget=budget))
            assert [c.args for c in progress.call_args_list] == [
                (0, done, budget) for done in range(0, budget + 1, 40)
            ]
        assert all(bot.iterations == 1600 for bot in session.table.bots.values())
    assert json.loads(json.dumps(session.table.state())) == before
    assert request(Session(), dict(op='restore', history=[spec]))['game'] == before
    for budget in (0, 999999, False, '1600', 16.0):
        try:
            request(session, dict(op='hint', budget=budget))
        except ValueError:
            continue
        raise AssertionError(budget)


def test_market_frames():
    log = [dict(op='new', mode='mix', seat=2, cards='ABCDA', seed=57, king=100, contest=True)]
    stream = Session()
    frames = []
    stream.report_move = lambda text: frames.append(json.loads(text))
    result = request(stream, dict(**log[0], animate=True))
    assert [f['seat'] for f in frames] == [0, 1]
    count = len(frames)
    contests = 0
    player = GreedyBot(seed=34)
    player.reset(stream.table.g, 2)
    for turn in range(20):
        game = result['game']
        move = player.choose_placement(stream.table.g)
        log.append(dict(op='play', t=move.tile_slot, w=move.token_slot, r=move.rotation,
                        p=move.tile_pos, a=move.token_pos))
        frames.clear()
        result = request(stream, dict(**log[-1], animate=True))
        assert frames[0]['tiles'] == game['tiles'] and frames[0]['tokens'] == game['tokens']
        assert [f['seat'] for f in frames] == ([2, 3, 0, 1] if turn < 19 else [2, 3])
        assert frames[-1]['game'] == result['game']
        for f in frames:
            next_game = f['game']
            board = next_game['boards'][f['seat']]
            assert any(cell['p'] == f['p'] for cell in board)
            if f['a'] is not None:
                assert any(cell['p'] == f['a'] and cell['a'] == f['tokens'][f['w']] for cell in board)
            for i in range(4):
                if i != f['t']:
                    assert next_game['tiles'][i] == f['tiles'][i]
            cut = next_game['cut']
            if cut and cut.get('areas'):
                assert next_game['turn'] >= 15
                before = sum(game['scores'][2]['habitat_bonus'].values())
                after = sum(next_game['scores'][2]['habitat_bonus'].values())
                assert before - after == cut['loss'] > 0
                contests += 1
            game = next_game
        count += len(frames)
    assert count == 80 and contests > 0
    assert result['game']['end']
    assert request(Session(), dict(op='restore', history=log)) == result
    buffered = request(Session(), dict(**log[0], animate=True))
    assert len(buffered['frames']) == 2
    print('Verified', count, 'moves and', contests, 'habitat bonus cuts')


if __name__ == '__main__':
    test_market_frames()
    test_search()
    test_monte_carlo()
    test_session()
