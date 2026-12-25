How the constant `FLOOR` in game.html was made (once, from the finished town; to be made again if pavements, steps or yards change height):

1. `bake.cjs` opens the game and looks straight down every half metre: the height of every level face from 40 cm below to 1.3 m above the ground.
2. `pack.py` keeps what one can walk onto from the street in steps of at most 25 cm, one value to a metre (4 cm steps, 0 = -1 m), carries it 3 m into the houses, and packs it.

The game puts it into the fourth channel of the wet map (`RAIN.roofs`); `used()` measures from it how far above the pavement a wall or a thing is dirty. Inside the station halls (`RAIN.halls`) the value is set to 0 afterwards: 0 means indoors, no dirt there. The test kit (`yk.cjs`) is expected next to the scripts, or its path in `YK`.
