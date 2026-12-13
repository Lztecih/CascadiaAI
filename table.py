import random
import sys
import secrets
from pathlib import Path


root = Path(__file__).resolve().parent
sys.path.insert(0, str(root/'third_party/cascadia-bot'))
from cascadia_bot.game import Game, Placement, WipeOverpopulation, NatureWipe
from cascadia_bot.scoring import ScoringCards
from cascadia_bot.bots.simple import HeuristicBot, GreedyBot
from cascadia_bot.bots.value import ValueBot
from cascadia_bot.bots.mce import MCEBot

def tile(t, rot=0):
    if t:
        return dict(e=t.edges(rot), w=sorted(t.wildlife))

def monte_carlo(seed):
    return MCEBot(seed=seed, playouts=16, top_k=6, reward='relative')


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
    def new(cls, options):
        seed = options.get('seed')
        return cls(options['cards'], options['seat'],
                   secrets.randbelow(100_000_000) if seed in ('', None) else int(seed),
                   options.get('mode', 'deep'), options.get('king', 0))

    def best_move(self, *, for_cut=False):
        preview = self.g.clone()
        preview.current_player = self.me
        seed = self.seed + self.g.turn
        judge = ValueBot(seed=seed, model=self.model, top_k=24) if for_cut else monte_carlo(seed)
        judge.reset(preview, self.me)
        return judge.choose_placement(preview)

    def __init__(self, cards, seat, seed, mode, king=0):
        if seat not in range(4) or mode not in ('mix','fast','deep'):
            raise ValueError
        if type(king) is not int or not 0 <= king <= 100:
            raise ValueError
        self.model = str(root/'models/a4_v1.json') if cards == 'AAAAA' else ''
        self.king = king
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
            name = 'Monte Carlo' if self.mode == 'deep' else bot.name
            self.names[position] = f'AI {order} · {name}'
            self.bots[position] = bot
            bot.reset(g, position)
        self.advance()

    def make_bot(self, order, seed):
        if self.mode == 'deep':
            return monte_carlo(seed)
        if self.mode == 'mix' and order in (1, 2):
            return {1: GreedyBot, 2: HeuristicBot}[order](seed=seed)
        if self.model and order == 3:
            bot = ValueBot(seed=seed, model=self.model)
            bot.name = 'A4'
            return bot
        return ValueBot(seed=seed, top_k=8 + order * 4)

    def deny(self):
        game = self.g
        target = self.best_move(for_cut=True)
        tile_index, token_index = target.tile_slot, target.token_slot
        if (tile_index, token_index) not in game.draft_options():
            token_index = tile_index
        mover = DraftBot((tile_index, token_index), seed=self.seed + game.turn + 100, model=self.model)
        mover.reset(game, game.current_player)
        move = mover.choose_placement(game)
        game.check_placement(move)
        self.cut = dict(
            tile=tile(game.display_tiles[tile_index]),
            animal=game.display_tokens[token_index],
            partial=token_index != target.token_slot,
            seat=game.current_player,
        )
        self.cuts += 1
        return move

    def advance(self):
        game = self.g
        self.cut = None
        while not game.game_over and game.current_player != self.me:
            if (game.current_player + 1) % 4 == self.me and game.turns_taken[self.me] < 20:
                self.opportunities += 1
                if self.roll.randrange(100) < self.king:
                    game.apply_placement(self.deny())
                    continue
            bot = self.bots[game.current_player]
            for _ in range(64):
                action = bot.choose_pre_action(game)
                if action is None:
                    break
                game.apply_pre_action(action)
            game.apply_placement(bot.choose_placement(game))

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
            game.apply_placement(move)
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
            me=self.me, names=self.names, seed=self.seed, mode=self.mode, cards=str(game.cards),
            scores=[score.as_dict() for score in game.scores()], turn=game.turns_taken[self.me],
            end=game.game_over, winners=game.winners() if game.game_over else [],
            tiles=[tile(t) for t in game.display_tiles], tokens=game.display_tokens,
            free=game.can_wipe_overpopulation(), front=sorted(game.boards[self.me].frontier()),
            boards=boards,
        )
