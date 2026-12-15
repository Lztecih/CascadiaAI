# CascadiaAI

[Play a game](https://lztecih.github.io/CascadiaAI/) against three computer players. Each player gets 20 turns. Choose the wildlife cards, pick a seat and leave the seed blank for a fresh game.

To play offline, save `docs/index.html` and open it in a browser. The file includes the artwork, rules, scoring and search code. The browser runs the opponents in a worker. Nothing gets sent to a game server.

## Your turn

1. Pick a tile and its animal. A nature token lets you mix pairs.
2. Click a + to try the tile. Click it again or press R to rotate clockwise.
3. Choose **Place tile**. Put the animal on a matching space or return it to the bag.
4. Choose **End turn**. Watch the other players pick, or press **Skip** and check the recent picks below the board.

**Hint** previews a move. Change it as much as you like. **Undo** replays the game up to the start of your previous turn.

The browser keeps one game at a time. This version deals tiles differently from the old Python version. It leaves older saves alone and starts a separate save.

## Opponents and hints

New games start with **Planner Hex MCTS** (Planner V4) and **800 simulations per move**. Hints start with the same settings. You can change either one independently.

| Opponent | How it chooses a move |
| --- | --- |
| Planner Hex MCTS | Evaluates wildlife combinations, habitat connections and picks that opponents might want. |
| Neural MCTS | Balances the results so far against how often it has tried each move. |

Choose 400 simulations for faster turns or 1,600 for a longer search. Planner Hex MCTS searches up to 36 moves at 800 simulations. It looks ahead up to five rounds on selected visits. Hints show the immediate score change, a potential follow-up animal and the share of undrawn tiles that could add at least two habitat points. Other players may take those tiles first.

New saves record the computer players’ choices. Undo and Resume replay those moves without repeating each search. Planner V4 uses a separate save slot. Previous saves stay in local storage.

**Kingmaker** sets the chance that the player before you will try to block your best pick. During your last five turns, that player first checks whether a placement can take away any of your habitat bonus points.

## Working on the engine

The tile list comes from this project’s illustrated tile set. Scoring and placement live in `scoring.js` and `game.js`. To change how the opponents play, start with `rankMoves` and `leafValue` in `search.js`. The trained weights are bundled in the page. Playing a game still works offline.

Build with Python 3 and run the tests with Node.js 20 or later. Neither step needs a package install.

```sh
python3 build_browser.py
node tests/game.cjs
node tests/neural.cjs
node tests/policy.cjs
node tests/defaults.cjs
node tests/planning.cjs
node tests/board_browser.cjs --plan
python3 practice.py
```

Open http://127.0.0.1:8765 in a browser. GitHub Pages serves the same file from `main/docs`.

The default build loads `engine/plannerV4.json` for root decisions, the win estimate and the score forecast. It uses the frozen `engine/rolloutV4.js` for later moves. The original policy in `engine/policyWeights.js` remains available with `python3 build_browser.py --classic`. Run the default build again to restore Planner V4 before publishing.

In a four-player pilot with two seats of each version and swapped seats on each seed, Planner V4 took first place in 14 of 16 games against Tactics V3 at 800 simulations. V4 averaged 99.59 points versus 95.72 for V3. This small test covered eight seeds. V4 took about 16% longer per move under concurrent load.

The following training and benchmark sections describe earlier models. To compare Policy MCTS budgets, run a five-game set. The first game uses 400 simulations in all four seats. The other four games change one seat at a time. Try several seeds and card sets before drawing conclusions.

```sh
node tests/arena.cjs 800 19423865 AAAAA
node tests/arena.cjs 800 77 ADBCD
```

## Training a value network

The model estimates how many points a player can still earn. It takes 74 inputs, including the scoring cards, wildlife groups, open spaces, habitat lengths and opponents’ leads. Two ReLU layers with 48 and 24 units predict a correction to the current score plus 4.6 points per remaining turn. At the end of the game the engine uses the exact score.

The data generator plays four computer opponents against each other. It mixes Value, Builder and Greedy strategies with occasional lower-ranked picks. Each game supplies 19 snapshots for all four players. The network learns from their final scores. Move generation and tree exploration still use hand-written rules.

| Split | Games | Player positions |
| --- | ---: | ---: |
| Training | 5,120 | 389,120 |
| Validation | 512 | 38,912 |
| Test | 512 | 38,912 |

Game seeds are disjoint across the three sets. The best validation checkpoint was epoch 2. On the test set the mean absolute error fell from 6.62 to 3.40 points. After subtracting the average error at each table, the root mean squared error fell from 4.30 to 3.93 points. The second measure focuses on differences between players.

To retrain, use Node.js 20 or newer and Python with NumPy. These commands generate about 148 MB of local data and replace the bundled weights and metrics. Use a fresh data directory if you change the features or players.

```sh
python3 training/generate.py
python3 training/train.py
node training/verify.cjs
python3 build_browser.py
node tests/game.cjs
node tests/neural.cjs
```

## Earlier benchmark with the original opponents

Two seats used Neural and two used Classic. Each seed was played twice with the seats reversed. Both sides had the same search budget. These are four-player games with no teams. A win means that one of the two seats using that evaluator finished first.

```sh
python3 training/match.py 16 32
python3 training/match.py 200 8
```

| Search | Games | Neural wins | Classic wins | Shared | Neural mean | Classic mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [MCE 16](training/matches-16.jsonl) | 64 | 44 | 19 | 1 | 92.11 | 89.73 |
| [MCTS 200](training/matches-200.jsonl) | 16 | 13 | 3 | 0 | 94.03 | 89.56 |

The MCTS test covers only eight seeds, a subset of the 32 MCE seeds. Neither test measures performance against human players.

## Original Policy MCTS

Neural MCTS and Policy MCTS share the same value network, move generator and lookahead. Neural uses UCT. Policy uses PUCT, which gives promising moves more visits based on what a small network learned from self-play. Both try all 24 shortlisted moves at the root. At later turns, the search tracks ranks among six candidates because each simulation samples a different market.

This is an AlphaZero-style experiment. The value network stays fixed. The policy scores a shortlist of moves, and the search simulates the other players with the existing rollout rules. The neural networks run locally in the browser.

### Train the next policy

Use Node.js 20 or newer and Python 3 with NumPy. A fresh checkout can start at generation 3 using the bundled policy. The value network stays fixed.

```sh
python3 training/selfplay.py 3 800 80
python3 training/train_policy.py 3
python3 training/policy_match.py 800 32 --candidate 3
```

The first command plays 80 games with 800 simulations per decision. Rerun it with the same settings to finish an interrupted run. The next command starts from the previous weights and trains on the new games. It holds out the last 10% of games and keeps the parent if the validation loss never improves.

The candidate stays in `data/policy/model-3.json`. The browser keeps using the published policy. The last command compares the two policies over 32 fresh seeds, switching seats for a second game on each seed. Both use 800 simulations. Read the saved results again with `python3 training/policy_match.py 800 32 --candidate 3 --report`.

Check the win-rate difference, mean scores and time per move. If the interval for the win-rate difference includes zero, try more seeds before deciding. To continue from the candidate, change the generation from 3 to 4 in all three commands. The training data and trial results stay on your machine.

### Reproduce the original two generations

Use Python 3 with NumPy and Node.js 20 or later. Each generation runs 80 games with 48 simulations per decision. Generation one starts with the move ranking formula. Generation two uses the first network. Each game uses a new seed. The search mixes in noise at the root and samples moves for the first 12 rounds.

Each position has 24 candidates. The target distribution uses each candidate’s visit count minus its one forced visit. The network maps 33 features per candidate through a 32-unit ReLU layer to a logit. Training minimizes cross-entropy across the shortlist. Eight games per generation are reserved for validation. The final fit combines both generations, with 11,520 training positions and 1,280 validation positions.

```sh
python3 training/selfplay.py 1
python3 training/train_policy.py 1
python3 training/selfplay.py 2
python3 training/train_policy.py 2
node training/verify_policy.cjs
python3 build_browser.py
node tests/game.cjs
node tests/neural.cjs
node tests/policy.cjs
```

### Policy vs Neural

Run a fresh match with the first command or read the saved results with the second.

```sh
python3 training/policy_match.py 200 32
python3 training/policy_match.py 200 32 --report
```

Each game has two Policy seats and two Neural seats, all playing for themselves. The two versions swap seats on the second game of each seed. Both use 200 simulations per decision. The 32 seeds start at 93,000,000 and never appear in training. Eight seeds use all A cards and the rest sample card faces independently. Neither side uses Kingmaker or optional redraws. Nature tokens break score ties. If both models still share first place, the game counts as a draw.

[All 64 games](training/matches-policy-200.jsonl) used the same two networks throughout the match. Each row lists scores and nature tokens in seat order, starting at seat zero. Policy played the seats whose index modulo two equals `parity`. The two times in `ms` cover 40 decisions each, Neural first.

| Search | First places | Win rate | Mean score per seat |
| --- | ---: | ---: | ---: |
| Policy MCTS 200 | 42 | 65.63% | 95.96 |
| Neural MCTS 200 | 22 | 34.38% | 94.03 |

No game ended with both models tied for first. The observed difference was 31.25 percentage points. A 95% bootstrap interval for that difference ran from 6.25 to 53.13 points, resampling the 32 seed pairs together 10,000 times. Policy took about 4% longer per move on this machine. The match says little about other budgets or human opponents.
