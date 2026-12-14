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

## Search settings

| Setting | How it picks |
| --- | --- |
| MCE 16, 48 or 96 | Compare a shortlist under sampled draws. Drop the weaker moves after each round. |
| MCTS 200, 400, 800 or 1,600 | Build a tree and revisit promising moves more often. Play the most visited move at the root. |
| Value | Score the current move and estimate how much room it leaves for future turns. |
| Mixed | Play against Greedy, Builder and Value. Builder puts extra weight on habitat connections. |

A budget applies to one decision. You can use MCE 16 for the opponents and ask for an 800-simulation hint on a close turn. The search looks ahead up to three rounds, samples hidden draws and estimates the score gap to the strongest opponent. Later branches track move rank because the next market changes between simulations.

**Kingmaker** sets the chance that the player before you will try to block your best pick. Before your last five turns, that player first checks whether a placement can take away any of your habitat bonus points.

## Working on the engine

The five files in `engine/` run in order. The tile list comes from this project’s illustrated tile set. Scoring and placement live in `scoring.js` and `game.js`. To change how the opponents play, start with `rankMoves` and `leafValue` in `search.js`. The evaluator uses hand-written weights. There is no model to download.

Build with Python 3 and run the tests with Node.js 20 or later. Neither step needs a package install.

```sh
python3 build_browser.py
node tests/game.cjs
python3 practice.py
```

Open http://127.0.0.1:8765 in a browser. GitHub Pages serves the same file from `main/docs`.

To compare a search budget with MCE 16, run a five-game set. The first game uses MCE 16 in all four seats. The other four games change one seat at a time. Try several seeds and card sets before drawing conclusions.

```sh
node tests/arena.cjs 800 19423865 AAAAA
node tests/arena.cjs 800 77 ADBCD
```
