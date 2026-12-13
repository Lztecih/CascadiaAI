from practice import Table
import json
for seat,cards in enumerate(['AAAAA','ABCDA','DDDDD','BCABC']):
    t=Table(cards,seat,45+seat,'mix' if seat%2==0 else 'fast')
    for i in range(20):
        s=t.state()
        json.dumps(s)
        assert s['turn']==i and not s['end']
        if s['free']: t.act(dict(op='wipe'))
        if t.g.board.nature_tokens: t.act(dict(op='wipe',slots=[1,3]))
        p=next(t.g.legal_placements())
        t.act(dict(op='play',t=p.tile_slot,w=p.token_slot,r=p.rotation,p=p.tile_pos,a=p.token_pos))
    s=t.state()
    assert s['end'] and s['winners'] and t.g.turns_taken==[20]*4
    print(cards,seat,[x['total'] for x in s['scores']])
