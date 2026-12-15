# CascadiaAI

[Play a game](https://lztecih.github.io/CascadiaAI/) against three computer players. Each player gets 20 turns. Choose the wildlife cards, pick a seat and leave the seed blank for a fresh game.

To play offline, save `docs/index.html` and open it in a browser. The file includes the artwork, rules, scoring and search code. The browser runs the opponents in a worker. Nothing gets sent to a game server.

[Model architecture](#how-planner-v12-chooses-a-move) · [Public opponents](#public-opponents-on-aaaaa) · [V12 vs V4](#v12-versus-v4-at-equal-search-budgets) · [Build and test](#working-on-the-engine)

## Your turn

1. Pick a tile and its animal. A nature token lets you mix pairs.
2. Click a + to try the tile. Click it again or press R to rotate clockwise.
3. Choose **Place tile**. Put the animal on a matching space or return it to the bag.
4. Choose **End turn**. Watch the other players pick, or press **Skip** and check the recent picks below the board.

**Hint** previews a move. Change it as much as you like. **Undo** replays the game up to the start of your previous turn.

The browser keeps one game at a time. This version deals tiles differently from the old Python version. It leaves older saves alone and starts a separate save.

## Opponents and hints

New games start with **Planner Hex V12 MCTS** and **800 simulations per move**. Hints start with the same settings. You can change either one independently.

| Opponent | How it chooses a move |
| --- | --- |
| Planner Hex V12 MCTS | Evaluates wildlife combinations, habitat connections and picks that opponents might want. |
| Neural MCTS | Balances the results so far against how often it has tried each move. |

Choose 400 simulations for faster turns or 1,600 for a longer search. Planner V12 considers up to 72 moves at 800 simulations. It repeatedly drops the lower-ranked half of the candidates and spends the remaining simulations on the survivors. It looks ahead up to five rounds on selected visits. Hints show the immediate score change, a potential follow-up animal and the share of undrawn tiles that could add at least two habitat points. Other players may take those tiles first.

New saves record the computer players’ choices. Undo and Resume replay those moves without repeating each search. Planner V12 uses a separate save slot. Previous saves stay in local storage.

**Kingmaker** sets the chance that the player before you will try to block your best pick. During your last five turns, that player first checks whether a placement can take away any of your habitat bonus points.

## How Planner V12 chooses a move

A move picks a tile and an animal, chooses a hex and rotation, then places or returns the animal. The policy estimates which moves deserve a closer look. The value network forecasts how the four boards might finish. Search combines the two, so a tile that scores less now can still win by connecting two habitats or leaving a useful spot for the next animal.

| Stage | Model or rule | What it contributes |
| --- | --- | --- |
| Candidate generation | V4 planner with a 65-feature linear forecast that changes with turns remaining | Keeps 24 shortlisted moves and adds promising alternatives. The limit is 48 at 400 simulations and 72 at 800 or 1,600. |
| Policy | A shared 23 → 8 ReLU layer encodes each of the tile and token locations. The two embeddings join 65 other features in an 81 → 32 → 1 network. | Scores each candidate using local connections, wildlife supply and rival demand. The planner adjusts the normalized move probabilities. |
| Search | Sequential halving at the root, policy-guided tree search on later turns | Tests surviving moves with the same random seeds, drops the weaker half and spends the remaining budget on fewer moves. |
| Board value | 74 → 48 → 24 → 1 network with ReLU hidden layers | Corrects a baseline of current points plus 4.6 per turn remaining. A separate four-seat model estimates the chance of first place. |
| Final play | Direct scoring of candidate placements and rotations | On the table’s last turn, recomputes habitat awards and uses remaining nature tokens to break score ties. |

**How a candidate survives.** After each search round, V12 ranks moves by `mean simulated reward + 3 × ln(move probability) / visits`. The policy matters most when a move has few visits. With 72 candidates the successive rounds can leave 36, 18, 9, 5, 3, 2 and finally 1. The last round of the game uses a shorter list of up to 24 candidates.

Most simulations cover up to three rounds of play. Selected simulations extend to five. The bot samples up to 12 open hexes on its own turns and two on each rival turn. It evaluates the margin over the strongest rival and the estimated chance of finishing first. It samples unseen tiles and tokens without using the order of future draws.

### Training the value network

V12 keeps the V4 planner and policy. To update the value network, four V4 players generated 1,200 games at 200 simulations per move. Each game supplied 304 board snapshots. We split by game, with 1,020 games for training and 180 for validation. Starting from the previous weights gave a lower validation error than training from scratch.

| Final score forecast | Mean absolute error in points | Root mean squared error in points |
| --- | ---: | ---: |
| Previous network | 5.41 | 6.78 |
| Trained from scratch | 2.38 | 3.20 |
| V12, continued training | **2.32** | **3.11** |

These are validation results used to select the network. The matches below measure full-game performance on separate seeds.

## V12 match results

Each four-player table has two V12 seats and two opponent seats. All four players compete individually. Each seed is played twice with the versions swapping seats. Scores are per seat. A first place shared by both versions gives each half credit after the nature-token tiebreak.

### Public opponents on AAAAA

All five wildlife cards use face A. V12 ran the published browser search at 800 simulations per move. Each opponent used its default settings on the same 20 seeds, giving 40 games per matchup. The public game engine handled draws, legal moves and scoring. Both scoring implementations agreed on the final breakdown for every seat.

| Opponent | Games | V12 wins / losses / draws | V12 first-place share | V12 points | Opponent points | Difference |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| One-ply value model | 40 | 40 / 0 / 0 | 100.00% | 102.25 | 95.00 | +7.25 |
| Monte Carlo tree search | 40 | 39 / 1 / 0 | 97.50% | 101.30 | 94.3125 | +6.9875 |

- **One-ply value model** ranks up to 12 promising placements by the resulting board score plus a learned linear estimate of future points.
- **Monte Carlo tree search** runs up to 150 iterations, starts with up to eight candidate moves, samples hidden draws and models opponents with greedy picks. It looks ahead two of its own turns and evaluates the remaining opportunities.

Across the 20 paired seeds, the 95% bootstrap interval for V12’s mean advantage was +6.46 to +8.01 points against the value model and +5.96 to +8.03 against tree search.

The public matches compare default playing settings. The search budgets and time per move differ, so the results cannot establish which algorithm is more efficient. The sample covers only 20 independent starting seeds per opponent and one card combination.

### V12 versus V4 at equal search budgets

Both versions used 800 simulations per move. We reserved 200 new seeds for this comparison and excluded the 16 pilot games. Half the seeds use AAAAA. The rest sample each wildlife card independently from A through D.

| Cards | Games | V12 points | V4 points | Difference | V12 first-place share |
| --- | ---: | ---: | ---: | ---: | ---: |
| AAAAA | 200 | 100.565 | 99.7325 | +0.8325 | 55.00% |
| Random | 200 | 100.075 | 99.1575 | +0.9175 | 56.75% |
| All cards | 400 | 100.32 | 99.445 | +0.875 | 55.88% |

V12 recorded **218 wins, 171 losses and 11 draws**. Its first-place share had a 95% interval of 51.00% to 60.75% (two-sided p = 0.02297). The mean score difference had a 95% interval of +0.56 to +1.18 points (p = 6.065e-08). The first-place result clears the 5% significance threshold.

**Where the points changed.** Per seat, V12 gained 2.69 points on bears and 1.03 on hawks. It gave up 2.10 points on elk and 0.75 on foxes. Habitat scores including majority bonuses changed by -0.01 points. These averages describe the games played. They do not isolate the effect of any one model change.

We resampled whole seed pairs 30,000 times for the intervals and used an exact paired sign-flip test for each p-value. The primary outcome is first-place share. These results describe four-player bot games and do not predict performance against human players.

## Working on the engine

The tile list comes from this project’s illustrated tile set. V12 uses `engine/scoring.js` for scoring and `engine/v12_game.js` for placement. Start with `search12` in `engine/v12.js` and `rankMoves` in `engine/v12_search.js` to change how V12 plays. The trained weights are bundled in the page. Playing a game still works offline.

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

The default V12 build uses a value network trained on Planner V4 games and loads `engine/plannerV4.json` for root decisions, the win estimate and the score forecast. It uses the frozen `engine/rolloutV4.js` for later moves. The original policy in `engine/policyWeights.js` remains available with `python3 build_browser.py --classic`. Run the default build again to restore Planner V12 before publishing.

<details>
<summary>Historical benchmarks and training instructions for earlier versions</summary>

## V4 benchmark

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

</details>
