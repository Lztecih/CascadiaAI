import json
from web.session import Session
from table import MCEBot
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


if __name__ == '__main__':
    test_monte_carlo()
    test_session()
