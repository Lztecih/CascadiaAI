import random
import sys
import secrets
from pathlib import Path


root = Path(__file__).resolve().parent
sys.path.insert(0, str(root/'third_party/cascadia-bot'))
from cascadia_bot.game import Game, Placement, WipeOverpopulation, NatureWipe
from cascadia_bot.scoring import ScoringCards, majority_bonuses
from cascadia_bot.bots.simple import HeuristicBot, GreedyBot
from cascadia_bot.bots.value import ValueBot
from cascadia_bot.bots.mce import MCEBot
from cascadia_bot.bots.mcts import MCTSBot


MCE_WIDTHS = {16: 6, 48: 8, 96: 12}
TREE_BUDGETS = (200, 400, 800, 1600)
report_search = None


def tile(t, rot=0):
    if t:
        return dict(e=t.edges(rot), w=sorted(t.wildlife))

class TreeSearch(MCTSBot):
    def choose_placement(self, game):
        self.completed = 0
        if report_search:
            report_search(game.current_player, 0, self.iterations)
        return super().choose_placement(game)

    def _reward(self, sim, me):
        value = super()._reward(sim, me)
        self.completed += 1
        if report_search and self.completed % 40 == 0:
            report_search(me, self.completed, self.iterations)
        return value


def check_budget(budget):
    if type(budget) is not int or (budget not in MCE_WIDTHS and budget not in TREE_BUDGETS):
        raise ValueError('Invalid search budget')
    return budget


def monte_carlo(seed, budget=16):
    if check_budget(budget) in TREE_BUDGETS:
        return TreeSearch(seed=seed, iterations=budget, top_k=24, depth=3, evaluator='learned')
    return MCEBot(seed=seed, playouts=budget, top_k=MCE_WIDTHS[budget], reward='relative')


class DraftBot(ValueBot):
    def __init__(self, pair, **settings):
        super().__init__(**settings)
        self.pair = pair

    def candidates(self, game):
        return [
            item for item in super().candidates(game)
            if (item.placement.tile_slot, item.placement.token_slot) == self.pair
        ]


class Table:
    @classmethod
    def new(cls, options, on_move=None):
        seed = options.get('seed')
        return cls(options['cards'], options['seat'],
                   secrets.randbelow(100_000_000) if seed in ('', None) else int(seed),
                   options.get('mode', 'deep'), options.get('king', 0), options.get('budget', 16),
                   options.get('contest', False), on_move)

    def best_move(self, *, for_cut=False, budget=16):
        preview = self.g.clone()
        preview.current_player = self.me
        seed = self.seed + self.g.turn
        judge = ValueBot(seed=seed, model=self.model, top_k=24) if for_cut else monte_carlo(seed, budget)
        judge.reset(preview, self.me)
        return judge.choose_placement(preview)

    def __init__(self, cards, seat, seed, mode, king=0, budget=16, contest=True, on_move=None):
        if seat not in range(4) or mode not in ('mix','fast','deep'):
            raise ValueError
        if type(king) is not int or not 0 <= king <= 100:
            raise ValueError
        self.model = str(root/'models/a4_v1.json') if cards == 'AAAAA' else ''
        self.king = king
        self.contest = contest
        self.on_move = on_move
        self.budget = check_budget(budget)
        self.roll = random.Random(f'cut:{seed}')
        self.cut = None
        self.cuts = self.opportunities = 0
        self.me, self.seed, self.mode = seat, seed, mode
        g = self.g = Game(num_players=4, cards=ScoringCards(tuple(cards)), seed=seed)
        self.bots = {}
        self.names = ['คุณ'] * 4
        for order in range(1, 4):
            position = (seat + order) % 4
            bot = self.make_bot(order, seed + 10 + position)
            name = bot.name
            if self.mode == 'deep':
                name = 'MCTS' if self.budget in TREE_BUDGETS else 'Monte Carlo'
            self.names[position] = f'AI {order} · {name}'
            self.bots[position] = bot
            bot.reset(g, position)
        self.advance()

    def make_bot(self, order, seed):
        if self.mode == 'deep':
            return monte_carlo(seed, self.budget)
        if self.mode == 'mix' and order in (1, 2):
            return {1: GreedyBot, 2: HeuristicBot}[order](seed=seed)
        if self.model and order == 3:
            bot = ValueBot(seed=seed, model=self.model)
            bot.name = 'A4'
            return bot
        return ValueBot(seed=seed, top_k=8 + order * 4)

    def contest_bonus(self, target, fallback):
        g = self.g
        ai = g.current_player
        sizes = [b.largest_corridors() for b in g.boards]
        probe = g.board.probe()
        before = {h: majority_bonuses([s[h] for s in sizes]) for h in sizes[ai]}
        best, chosen, losses = float('-inf'), fallback, {}
        for cand in GreedyBot(seed=self.seed + g.turn).candidates(g):
            p = cand.placement
            item = g.display_tiles[p.tile_slot]
            for r in item.rotations():
                after = probe.sizes_after(p.tile_pos, item, r)
                lost = {}
                gain = cand.token_gain - int(p.uses_nature_token)
                for h, length in after.items():
                    if length <= sizes[ai][h]:
                        continue
                    values = [s[h] for s in sizes]
                    values[ai] = length
                    bonus = majority_bonuses(values)
                    gain += length - sizes[ai][h] + bonus[ai] - before[h][ai]
                    if bonus[self.me] < before[h][self.me]:
                        lost[h] = before[h][self.me] - bonus[self.me]
                if not lost:
                    continue
                block = 2 * (p.tile_slot == target.tile_slot) + (p.token_slot == target.token_slot)
                value = gain + 2 * sum(lost.values()) + block
                if value > best:
                    best, losses = value, lost
                    chosen = Placement(p.tile_slot, p.token_slot, p.tile_pos, r, p.token_pos)
        return chosen, losses

    def deny(self):
        game = self.g
        target = self.best_move(for_cut=True)
        tile_index, token_index = target.tile_slot, target.token_slot
        if (tile_index, token_index) not in game.draft_options():
            token_index = tile_index
        mover = DraftBot((tile_index, token_index), seed=self.seed + game.turn + 100, model=self.model)
        mover.reset(game, game.current_player)
        move = mover.choose_placement(game)
        losses = {}
        if self.contest and game.turns_taken[self.me] >= 15:
            move, losses = self.contest_bonus(target, move)
            tile_index, token_index = move.tile_slot, move.token_slot
        game.check_placement(move)
        self.cut = dict(
            tile=tile(game.display_tiles[tile_index]),
            animal=game.display_tokens[token_index],
            partial=token_index != target.token_slot,
            seat=game.current_player,
        )
        if losses:
            self.cut.update(areas=list(losses), loss=sum(losses.values()))
        self.cuts += 1
        return move

    def place(self, move):
        g = self.g
        if self.on_move:
            event = dict(seat=g.current_player, t=move.tile_slot, w=move.token_slot,
                         p=move.tile_pos, a=move.token_pos, r=move.rotation,
                         tiles=[tile(t) for t in g.display_tiles], tokens=list(g.display_tokens))
        g.apply_placement(move)
        if self.on_move:
            self.on_move(dict(**event, game=self.state()))

    def advance(self):
        game = self.g
        self.cut = None
        while not game.game_over and game.current_player != self.me:
            if (game.current_player + 1) % 4 == self.me and game.turns_taken[self.me] < 20:
                self.opportunities += 1
                if self.roll.randrange(100) < self.king:
                    self.place(self.deny())
                    continue
            bot = self.bots[game.current_player]
            for _ in range(64):
                action = bot.choose_pre_action(game)
                if action is None:
                    break
                game.apply_pre_action(action)
            self.place(bot.choose_placement(game))

    def act(self, action):
        game = self.g
        if game.game_over or game.current_player != self.me:
            raise ValueError('Not your turn')
        if action['op'] == 'wipe':
            wipe = NatureWipe(tuple(action['slots'])) if 'slots' in action else WipeOverpopulation()
            game.apply_pre_action(wipe)
        elif action['op'] == 'play':
            token = None if action['a'] is None else tuple(action['a'])
            move = Placement(action['t'], action['w'], tuple(action['p']), action['r'], token)
            self.cut = None
            self.place(move)
            self.advance()
        else:
            raise ValueError('Unknown action')

    def state(self):
        game = self.g
        boards = [
            [dict(**tile(cell.tile, cell.rotation), p=pos, a=board.tokens.get(pos))
             for pos, cell in board.tiles.items()]
            for board in game.boards
        ]
        return dict(
            king=self.king, cut=self.cut, cuts=self.cuts, opportunities=self.opportunities,
            me=self.me, names=self.names, seed=self.seed, mode=self.mode, budget=self.budget, cards=str(game.cards),
            scores=[score.as_dict() for score in game.scores()], turn=game.turns_taken[self.me],
            end=game.game_over, winners=game.winners() if game.game_over else [],
            tiles=[tile(t) for t in game.display_tiles], tokens=list(game.display_tokens),
            free=game.can_wipe_overpopulation(), front=sorted(game.boards[self.me].frontier()),
            boards=boards,
        )
