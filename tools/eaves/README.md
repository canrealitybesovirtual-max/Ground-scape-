How the lists `EAVES` and `RAIN.more` in game.html were made (once, from the finished town; to be made again if houses, awnings or canopies change):

1. `bake.py` writes a copy of the game that also collects every quad of the building kits.
2. `bake.cjs` opens that copy and looks at every top face between 1.9 and 9.8 m above the ground with rays: open to the sky, a free lower lip, free fall below. Result: `bake.json`.
3. `ev.py` picks the edges that really drip and packs them (`EAVES`: x0 z0 x1 z1 in 2 cm steps, lip, floor at both ends in cm).
4. `rf.py` lists the wide roofs the picture `wet` does not know (`RAIN.more`).

The scripts expect the test kit (`yk.cjs`), the picture `wet` and `site.json` (centre and turn of the square) next to them.
