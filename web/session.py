import json
from table import Table


class Session:
    def __init__(self):
        self.table = None
        self.report_move = None

    def handle(self, payload):
        action = json.loads(payload)
        if "recover" in action:
            self.handle(json.dumps(dict(op="restore", history=action.pop("recover"))))
        frames = []
        def emit(frame):
            if self.report_move:
                self.report_move(json.dumps(frame))
            else:
                frames.append(frame)
        callback = emit if action.get('animate') else None
        if action['op'] == 'restore':
            first, *moves = action['history']
            candidate = Table.new(first)
            for move in moves:
                candidate.act(move)
            self.table = candidate
        elif action['op'] == 'new':
            self.table = Table.new(action, callback)
        elif action['op'] == 'hint':
            move = self.table.best_move(budget=action.get('budget', 16))
            return json.dumps(dict(hint=dict(t=move.tile_slot, w=move.token_slot,
                p=move.tile_pos, a=move.token_pos, r=move.rotation)))
        else:
            self.table.on_move = callback
            self.table.act(action)
        self.table.on_move = None
        result = dict(game=self.table.state())
        if frames:
            result['frames'] = frames
        return json.dumps(result)


session = Session()
