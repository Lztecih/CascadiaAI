from practice import Table
def run(seat, rate, seed=57):
    t=Table('ABCDA',seat,seed,'mix',rate)
    events=[]
    for i in range(20):
        s=t.state()
        events.append(s['cut'])
        if s['cut']:
            assert s['cut']['seat']==(seat-1)%4
            assert t.g.history[-2].player==s['cut']['seat']
        p=next(t.g.legal_placements())
        t.act(dict(op='play',t=p.tile_slot,w=p.token_slot,p=p.tile_pos,a=p.token_pos,r=p.rotation))
    assert t.g.game_over and t.opportunities==19+int(seat!=0)
    assert sum(bool(x) for x in events)==t.cuts
    print(seat,rate,t.cuts,t.opportunities)
    if rate==100: assert t.cuts==t.opportunities
    if rate==0: assert not t.cuts
    return events
for seat in range(4): run(seat,100)
run(0,0)
assert run(2,45)==run(2,45)
