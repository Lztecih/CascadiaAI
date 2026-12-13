import json
from web.session import Session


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


if __name__ == '__main__':
    test_session()
