# embergrid-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/herosmeal/embergrid-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/herosmeal/embergrid-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Embergrid Tactics** is an original turn-based tactics game: lead a squad of four heroes — Knight, Archer, Mage and Cleric — across three grid battlefields (Ember Ford, Ashwood Crossing, and the Warlord's Fort) against raiders, brutes, hexers, slingers and a warlord.

## Features

- 10×8 grid battlefield with terrain that matters: forest (+2 DEF), hills (+1 DEF, +1 range for ranged units), forts (+2 DEF, heal 4/turn), impassable water, and terrain movement costs in the pathfinding.
- Four distinct heroes with unique move/range/HP/attack and a signature ability each: Shield Wall, Piercing Shot, Fireball (area damage), and Heal — all on cooldowns.
- Classic tactics flow: select a unit, blue tiles show reachable moves (Dijkstra over terrain costs), red foes are in attack range, and hovering a foe shows a damage forecast including the counterattack and lethality.
- Enemy AI that picks reachable tiles to hit the weakest reachable hero, weighs lethal blows and counterattack risk, uses defensive terrain, and otherwise advances on your squad.
- Turn-order panel (by speed), squad status cards, battle log, HP bars, shields, floating damage numbers, move animation, and synthesized WebAudio sound effects — no assets, no network.
- Title, level-clear, victory and defeat screens; seeded RNG via `?seed=`; deterministic screenshot scenes via `?shot=start|play|battle|end&seed=1`.

## Controls

- Mouse: click a blue hero, click a blue tile to move, click a red foe to attack; use the Ability / Wait / End Turn buttons.
- Keyboard: `1`–`4` or `Tab` select a hero, arrow keys move the cursor, `Enter` confirms, `A` ability, `W` wait, `E` end turn, `Esc` cancels targeting, `R` restarts the map.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

<sub>Entered on [make.fun](https://make.fun/?ref=k2gx7yjv&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
