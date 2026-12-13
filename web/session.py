import json
from table import Table


class Session:
    def __init__(self):
        self.table = None

    def handle(self, payload):
        action = json.loads(payload)
        if "recover" in action:
            self.handle(json.dumps(dict(op="restore", history=action.pop("recover"))))
        if action['op'] == 'restore':
            first, *moves = action['history']
            candidate = Table.new(first)
            for move in moves:
                candidate.act(move)
            self.table = candidate
        elif action['op'] == 'new':
            self.table = Table.new(action)
        elif action['op'] == 'hint':
            move = self.table.best_move(budget=action.get('budget', 16))
            return json.dumps(dict(hint=dict(t=move.tile_slot, w=move.token_slot,
                p=move.tile_pos, a=move.token_pos, r=move.rotation)))
        else:
            self.table.act(action)
        return json.dumps(dict(game=self.table.state()))


session = Session()
