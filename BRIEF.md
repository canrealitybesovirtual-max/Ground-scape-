# Ground-scape: build prompt

Use this prompt as the brief for every session on this game. The owner's reference photos are the visual target. Match them before adding features.

## 1. The game in one paragraph
Ground-scape is a first-person survival horror sandbox for PC (mouse and keyboard, gamepad) and VR (WebXR, Quest), with 1-4 player co-op multiplayer. It is always night: fog, moonlight and the beam of your own flashlight. One large persistent map (owner, Dec 14: no timed raids, no extraction): you live in a dead forest region with ruined buildings with your friends, loot, fight and survive, die and wake up again with nothing, and later build bases and fortifications (like 7 Days to Die or Rust). When you die your body keeps everything you carried, for anyone to loot. One huge, all-black animal-like creature roams the map and hunts players from a distance. You see it as a moving silhouette between the trees and hear it far away. It stalks, waits, and closes in when you are alone, loud or lit. Guns cannot kill it, only slow it down or drive it off.

## 2. Visual target (from the reference photo)
- **Resolution:** full window resolution by default with 4x MSAA (alpha-to-coverage on foliage); `?lines=540` or `?lines=360` give a softer, older look (VR: 0.75 framebuffer scale). Rounded-corner screen frame on PC.
- **No dither pattern** (owner, Dec 13: does not like it). The look is a smooth colour grade onto the palette below, fine moving film grain, and a slight fisheye bend with a touch of colour fringe at the screen edges (PC only; never in VR).
- **Palette:**
  - near-black navy `#0a0d18`
  - deep slate `#1f2433`
  - slate blue-grey `#4a5068`
  - pale lavender-grey fog `#9a9cb4`
  - off-white highlight `#e6e4ee`
  - one muted red accent `#b0544a`, used only on important objects (loot, the suppressor cap, blood, the creature's eyes)
  - Everything else is quantised to these colours after lighting.
- **PSX feel:**
  - vertex snapping to a low-res grid (subtle, scaled with distance)
  - affine-looking texture wobble on large surfaces
  - PBR surfaces (user, Dec 14): scanned colour + normal + roughness maps on the ground, rock slopes, roads, tracks, bark and buildings; the palette ramp, grain and vertex snap keep the PSX feel
  - no anti-aliasing
  - slight colour banding
- **Night only:**
  - Moon key light is cold and dim.
  - Thick distance fog takes everything to the fog colour by about 60-90 m.
  - The flashlight is the main light: a cone with a soft edge.
  - The sky is a flat, overcast moonlit gradient.
- **Scene content:** tall dark conifers, undergrowth, mud paths, distant ruined concrete buildings fading into fog, fallen logs, rusted vehicles, power lines.
- **Viewmodel:** a detailed first-person gun and gloved hands, large in frame (pistol bottom centre as in the photo). Weapon sway, breathing and a reload with real mechanics (magazine out and in, slide).
- **Hands (built, src/hands.js):** both hands are the rigged WebXR generic hands, gloved (user: real rigged hands, never backwards, flipped or rotated wrong, grips exact). Each hand has ONE fixed frame, the WebXR grip space (spec: -z along the fist from the little finger to the thumb, left palm +x, right palm -x, arm toward +y); the hand mesh never moves in it, only the fingers change. Held things are placed into the frame: flashlight body on the fist axis; guns by their measured grip (pistol raked 16 deg, palm flat on the right panel; rifle's straight wrist taken with the fist slanted 55 deg across it, palm on its right). The power grip lies across the palm at a 17 deg slant; fingers close onto the held thing's surface; thumb in opposition (sign checked per hand); the index pad is solved onto each gun's trigger (bend + spread), 2 mm off, and curls through 9 mm with the trigger. Checked numerically per hand and pose: palm side, fingertips on the surface, nothing inside the object, forearm direction, thumb side, trigger reach. VR: empty hands and the flashlight sit exactly on the real hand (grip space); a gun's barrel follows the controller's pointing ray and the hand is mounted on its grip. PC: the flashlight hand palm-up at the lower left (arm from the left), the gun hand on the gun's grip.
- **The flashlight is a real object (built):** held in either hand, passed between hands, clipped to the chest strap (VR: grip at the chest), or put down where it falls and lies on its side, still shining. PC: X puts it down / picks it up, E picks it up in reach. VR: a grip press puts it down (or clips it on at the chest), a free hand near it grabs it, the trigger of the hand holding it switches it. Picked up, it is always held in the flashlight grip. The right hand cannot draw a gun while holding it; the left cannot work the gun (clip it on first). On the ground it does not light your way or count as your light.
- **Post stack, in this order** (src/look.js + src/post.js):
  1. scene render at full resolution, 4x MSAA
  2. fog (in the scene)
  3. fisheye bend + slight colour fringe toward the edges
  4. exposure (eye adaptation), ACES tone map
  5. smooth grade onto the palette (red accent kept)
  6. fine film grain, moving every frame, strongest in mid-tones
  7. vignette, frame mask
- In VR the same grade and grain run at the end of every material (no bend, no frame; comfort vignette only while moving).

## 2b. Realism: researched numbers the game runs on
The vibe (palette grade, grain, lens, fog, PSX feel) is the look layer only. Underneath, every system follows real-world numbers. Sources: Kyba et al. 2017 (moonlight), the American Meteorological Society (dark adaptation), the Met Office and Royal Meteorological Society (fog), US Army/USMC observer tables (sight and sound at night), Seidensticker & McDougal / WDFW / Parks Canada (predator hunting), Karlsson et al. 2007 (wolf flight distance).

**Light and eyes**
- **Night light levels (lux):**
  - full moon 0.05-0.3 (0.3 only at best)
  - no moon, clear sky 0.01-0.03
  - overcast night 0.001
- Each session rolls a sky: clear full moon (rare), half moon, overcast (common). Overcast plus fog makes the flashlight the only real light.
- **Dark adaptation:**
  - The cones adapt in about 3-4 min.
  - The rods take over after about 7-10 min and are full after 20-30 min.
  - Most recovery after a short glare is under 1 s.
  - Game version, lightly time-compressed: after the flashlight goes off, exposure rises over about 25 s, then slowly over about 4 min to a dark-adapted maximum that still leaves the forest hard to see.
  - Looking into a bright light (a teammate's flashlight, a flare) resets it.
  - Colour is lost at night (scotopic vision is grey), which justifies the near-monochrome palette.
- **Flashlight:** real lumens and candela per model (a small 150 lm light vs a 1000 lm weapon light). Beam throw from candela (ANSI throw is where the beam falls to 0.25 lux). Batteries run down. Fog backscatters the beam (a short bright cone, a blinding white wall in thick fog).
- **Being seen at night**, in the open (forest and fog cut it hard; computed per line of sight):
  - flashlight up to 1.5-2 km
  - lit match 1.5 km
  - cigarette 500-800 m
  - muzzle flash of small arms 1.5-2 km
- **Fog** follows meteorological visibility: mist over 1 km, fog under 1 km, thick under 200 m, dense under 50 m. Nights use 80-300 m. Exponential extinction from the visibility (5 % contrast at the visibility distance).

**Sound**
Base audible ranges at night, open ground (forest and wind cut them; walls muffle):
- footsteps of one person 40 m
- speech 100-200 m
- a few men talking 300 m
- metal on metal 300 m
- loading a weapon 500 m
- axe or saw 500 m
- screams 1.5 km
- single rifle shot 2-3 km
- automatic fire 3-4 km
- Spatial HRTF, speed-of-sound delay for distant shots, low-pass with distance and through trees.
- The creature and other players hear by the same table.

**Body and gear**
- **Weight:** carried kilograms slow you, drain stamina and make footsteps louder. Sprinting is short.
- **Heart rate:** breathing gets loud after sprinting or fear and audible to the creature at short range.
- **Wounds:** bleeding (light and heavy), fractures that slow you or make aim shaky, pain, all treated with real items (tourniquet, bandage, splint).
- **Cold:** a night forest is cold. Standing still too long chills you, which shows as shaking aim.
- **Guns:** real calibres, real magazine capacities, chamber plus magazine counts, malfunctions on dirty or cheap ammo. Ballistics with drop and time of flight. Suppressors cut the report but do not silence it (still about 130 dB for a pistol: heard about 100-200 m).

**Setting (believable place)**
- Boreal / taiga forest: Scots pine and Norway spruce dominate, birch on clearings and edges, ferns, moss, peat bog by the lake.
- Abandoned late-Soviet logging settlement: a sawmill with log decks and a debarker, a gantry crane, a narrow-gauge logging railway, panel and brick buildings, a wooden village with cellars, a military post with concrete blocks.
- Real scale for everything: doors 2 m, stair risers 18 cm, trees 20-30 m tall.

## 4b. Creature behaviour, grounded in real predators
Real large stalkers (tigers, cougars, wolves) use the behaviours below. The creature uses the same ones, exaggerated only in size.
- **Travel:** covers huge ground at night (a tiger walks 16-32 km in a night): it crosses the whole 1 km map in minutes when roaming.
- **Senses:**
  - Smell carries downwind: the wind direction matters, and players upwind are scented from far.
  - Hearing uses the sound table.
  - Sight is good for movement, weak for still targets.
- **Stalk:**
  - Approaches from behind and keeps cover between it and the target.
  - Freezes in cover for minutes, assessing, before committing.
  - Never vocalises while stalking.
  - Real predators may stalk for an hour; ours stalks a player for 2-8 minutes.
- **Watch distance:** holds 40-120 m away (wolves keep about 100 m from people on average). It is shown as a silhouette, ears up, staring. Ears flat and body low means an attack is coming (the real warning signs).
- **Target choice:** picks the most vulnerable player:
  - isolated
  - wounded or slow
  - crouched or sitting while looting (most real attacks hit people who were crouched or sitting)
  - not facing it
- **Final rush:** only from within about 25 m and only if undetected or the target turns to flee. A rush that fails within 150-200 m is abandoned.
- **Facing it changes things:**
  - A player who faces it, stands tall and stays together with others makes it hesitate and pull back.
  - Running from it triggers the chase.
  - Loud, aggressive groups, fire and flares drive it off (it retreats about 1 km, then circles back later).
- **After a kill:** drags the body into cover (it can be followed by the drag marks to recover the gear, at great risk). It is calmer for a while after feeding.
- **Night rhythm:** most active in the first and last hours of the night; it rests in the quarry lair in the middle hours.

## 3. Assets: most realistic GLBs, restyled
- Search the asset tools first, in this order. Prefer the most realistic, scanned or PBR models:
  - 3D Valley / Poly Haven / ambientCG (CC0)
  - the Assets search across sources
  - GameCrew open library
  - Model hub
  - Psx (low-poly CC0) only when nothing realistic fits
  - Generate a model only when nothing exists, and state the cost first.
- Every asset gets a credit line and its licence in `ASSETS.md`. CC0 first; CC-BY only with a credit. No unclear licences.
- **Restyle pipeline** (`tools/`, Node + gltf-transform):
  - Decimate to a PSX budget: props 300-2k triangles, trees 1-3k, the creature 8-15k, viewmodel weapon 6-12k.
  - Textures 512-1024 px; keep normal and roughness maps (PBR).
  - Bake a darker, desaturated albedo.
  - Search the asset libraries for a GLB every time something is designed (user rule).
  - No grey placeholder blocks in the world (user): only real models and the structures built in code; unbuilt plan items are left out.
  - Loot containers are placed by hand in src/crates.js (F8 in game copies the line for a spot).
  - No realistic free model (log houses, sheds, army tents, site trailers, plank huts, booths, outhouse, boathouse, watchtowers): build it in code at real proportions with scanned PBR textures (src/buildings.js), hollow and enterable.
  - Meshopt-compress.
  - The in-game shader does the rest (palette grade, grain, vertex snap), so source assets keep real proportions and real-world scale in metres.
- Every building is a found GLB (never hand-made boxes), restyled with tools/restyle_glb.mjs: doors and glass removed so it can be entered, walls and floors used for collision.
- Show each new asset to the owner (render next to the reference) before it ships.

## 4. The creature
- **Body:**
  - All-black, about 4-5 m at the shoulder.
  - Long thin limbs, a low head and an animal gait (quadruped, sometimes rising onto its hind legs).
  - Matte black, swallows light: albedo near 0, rim-lit faintly by the fog only.
  - Two dim eyes in the red accent, visible only when it looks at you.
- **Behaviour** (server-side state machine):
  - **Roam:** long loops across the map, visible as a silhouette in the fog.
  - **Track:** follows noise (shots, sprinting, doors, loot), light (flashlight seen through trees) and the trail of the last player it noticed.
  - **Stalk:** holds 40-120 m away and keeps to tree lines. It stops when looked at and moves when you look away. It circles.
  - **Approach:** when a player is isolated (more than 30 m from the team), wounded, or standing still in the open.
  - **Attack:** rare, fast charge. Kills or downs one player, then withdraws.
  - **Driven off:** flares, fire and sustained fire make it retreat for a while. It cannot be killed.
- **Sound is the main warning:**
  - distant cracks of branches
  - low breathing carried by the wind
  - silence of the forest ambience when it is near (insects and wind drop out)
  - spatial (HRTF) audio
- One creature in the world, shared by all players. The host or server owns its position and decisions; clients only interpolate it.

## 5. Gameplay loop (persistent survival sandbox; owner, Dec 14)
- **One world that keeps going:** no timer and no extraction. The host's device owns and saves the world (containers, dropped piles, bodies, the generator); friends join it, and it is there next session.
- **Loot:** containers from the site plans; looted ones refill after about 20 minutes when nobody is within 60 m (Rust-style). Keys open the safe, the armory and the generator shed.
- **Death:** the body stays with everything carried (lootable by anyone, gone after 20 minutes). You wake at the edge of the map or near a friend, with the clothes on your back: a flashlight on half-used cells, the pistol and one magazine, a dressing.
- **Your character** (gear, place, wounds) is saved on your own device per world; you wake where you left.
- **Weight** affects stamina and speed. **Batteries** drain. **Bleeding and fractures** are treated with items.
- **Building** (src/build.js): a claw hammer (found) and carried materials (boards 12 kg a bundle, boxes of nails, corrugated iron sheets; bundles and sheets are carried one at a time, so what lies dropped within 4 m of you is used too). Any shape: square and triangle decks (3 m sides) snap edge to edge at any turn; the first floor goes down anywhere (R turns it). Pieces: floor and triangle floor (plank deck, joists, log sleepers, concrete block piers to the real ground), platform on timber posts, wall, doorway, window, half wall / railing (the scanned plank panel), door with a scanned padlock, stairs (one storey, walked on by a hidden ramp), ceiling and triangle ceiling (the next storey's floor), iron lean-to roof. Snapping picks the spot nearest your line of sight; a ghost of the real piece shows where it goes; X takes your own piece down with the materials back. Health in joules of bullet energy (a wall takes ~18 rifle rounds); what stood on a fallen piece falls. The host owns, saves and sends the buildings.
- **Light and power** (src/things.js): a petrol generator (2.8 kW, 15 l tank, 0.45-1.3 l/h by load, loud: heard ~600 m), bulkhead wall lamps (60 W, go on any wall) and halogen work lights on stands (500 W), each run off it on a 20 m extension cable (to the generator or to a lamp already on it); over 2.8 kW trips the breaker. A kerosene lantern (lit with matches, 6 h of oil). Refuelled from the fuel can (it keeps its litres). Furniture (table, chair, shelf rack) built in building mode. Lit lamps take real spot lights from a fixed pool (nearest first). Host-owned, saved, synced.
- **Next:** crafting from salvage, sleeping bags / beds as spawn points.
- **Optional later:** weather variants (heavier fog, rain), more maps.

## 5b. Map design (Tarkov-style rules, our own map)
Researched from Escape from Tarkov's Woods and Customs: their spawns, loot zones and flow (their extracts no longer apply: the world is persistent). We use the same design rules on a map of our own. Do not copy Tarkov's layout, names or buildings.

**Rules taken from Tarkov**
- **Size:** about 1 x 1 km of playable ground. Hard map edges are minefields, cliffs, rivers and fences, with warning signs.
- **Spawns and extracts:**
  - Spawns are on two opposite sides (west and east).
  - People wake on two opposite edges (west and east), so the centre is where they meet.
  - Teams that spawn on the same side move in parallel; teams from opposite sides meet head-on in the middle.
- **Hot zone:** one big hot zone in the centre, the best loot and the most danger, where routes cross. Mid-value spots ring it, and low-value scatter (cars, tents, sheds) lies along the paths.
- **Landmarks for navigation without a minimap:** one large lake, power lines across the map, a radio mast, a tall rock or hill, roads that bend in places you can remember. Players get a paper map item and a compass.
- **Extract types:**
  - always open
  - flare (fire a green flare at it)
  - key (locked gate)
  - power (switch on a generator somewhere else)
  - paid single-use vehicle (leaves after the first group)
  - co-op (two players must stand in it together)
  - hidden (needs a found map or note)
- **Loot:**
  - Locked rooms, safes and caches need keys that are found in the world.
  - High-value loot is always in dangerous places: the centre, bunkers, the top floors of ruins.
- **Sightlines:** long ones on open fields, roads and the lake shore; short ones in the woods, the village and interiors. The routes give a choice between fast and exposed or slow and covered.

**Map 1: "Blackpine" (about 1000 x 1000 m, forest with ruins)**
```
            N  (cliffs, power-line pass, minefield strip)
   +----------------------------------------------------+
   | [Radio mast hill]      [Ruined chapel village]      |
   |   E: Hilltop gate(key)   loot: houses, cellar caches |
 W | [Bunker W]  ~~ creek ~~   |power lines|   [Bunker E] | E
   | spawns W   [Pine quarry]  ===== TIMBER YARD =====  spawns E
   |            cliffs/caves   centre hot zone: sawmill,  |
   | [Trailer camp]            crane, office safe, lots   |
   |   E: Logging road(open)  of cover and noise          |
   |      ~~~~~~~~~ BLACK LAKE ~~~~~~~~~   [Army checkpoint]
   | [Crash site: transport plane]  boat dock  E: Roadblock(flare)
   +----------------------------------------------------+
            S  (river, rail bridge, fenced border)
```
- **Timber Yard (centre)** (built in code, src/yard.js: steel-frame sawmill hall with saw line, mezzanine, stairs and office; debarker shed with drum; two-storey brick admin block with stairs; concrete drying kilns; brick canteen; six rows of log decks; gantry crane): a sawmill hall with an upstairs office (safe and key loot), log piles, a crane, conveyor sheds, a generator that powers one extract. Loud metal floors draw the creature.
- **Black Lake (south):** a large open shore with long sightlines, a boat dock (boat extract, paid single use), a fishing hut.
- **Ruined chapel village (north-east)** (chapel, bell tower with stairs to the 13 m belfry, graveyard and well built in code, src/chapel.js): 8-10 rotten houses, a chapel tower lookout, cellar caches, the best loose loot. The creature likes to roam here.
- **Bunkers W and E** (built, src/under.js: blockhouse with blast door, concrete stairs 4-6.5 m down, corridor, dormitory, radio room, armory, generator room, escape tunnel and stair to an open hatch; you walk below the forest floor there, it is pitch dark without your light; crates placed with F8 down there keep their height): underground concrete, short and dark, both extracts (bunker W: flare inside; bunker E: needs its key). Military loot.
- **Crash site (south-west)** (model: a real An-12 (helijah, CC-BY) broken in five by tools/make_an12_wreck.mjs: tail torn off on the approach path, right wing ripped away, the hold with the left wing beside it, the cockpit slid furthest; belly-down, gear gone, props bent, sooted, the hold burnt through, Soviet grey with red stars): a burnt transport plane in a clearing, a marked military crate, very exposed.
- **Pine quarry (west centre)** (excavator: CAT 323D model, blast shelter built in src/quarry.js; caves come with the creature): a cliff bowl with caves. The creature's lair: it returns here to rest between hunts. The loot is good and the risk is huge.
- **Army checkpoint (south-east):** sandbags, a container yard (no trucks until a realistic model exists: owner, Dec 14), the roadblock extract (flare).
- **Radio mast hill (north-west):** the highest point, a sniper overwatch of the yard, a power-line pass extract (flare fired into the sky).
- **Workers' town (east, on the gravel loop)** (built, src/town.js: panel blocks with stairwells to the roof and flats, school, store with pharmacy counter, fuel station, kiosk, bus shelter, boiler house and 40 m chimney, garages, engine shed; its centre-cab diesel shunter is a model (Dr14 by Simon Pasi, CC-BY, scaled to a 750 mm TU2-class shunter, Soviet green)): the logging settlement: four 5-storey panel blocks round a courtyard, a brick general store with a pharmacy counter, a fuel station, a bus shelter, a 3-storey school, a coal boiler house with a 40 m brick chimney (outside ladder: sniper perch and landmark), heating pipes on stilts arching over the street, a garage row, and the narrow-gauge depot where the line from the Timber Yard ends. Close-quarters fighting in stairwells and flats, next to the open lake shore and the checkpoint.
- **Trailer camp (west):** an early low-value loot route and the always-open logging road extract.
- **Paths:**
  - a gravel road loop round the lake and the yard
  - logging tracks
  - the power-line corridor (open, fast, exposed)
  - a railway on the south border with a bridge (hidden extract: needs the "border crossing note")
- **Creature on this map:**
  - It roams between the quarry, the village and the yard.
  - Fog and the tree density are tuned so it can be seen at 60-120 m between the trunks.
  - Open ground (the lake shore, the power lines) is where it watches from the tree line.

**Site plans (build instructions):** `src/sites.js` holds one plan per area in metres local to the area centre of `src/mapdata.js`: footprints at real size, floors, heights, doors, loot, extracts, paths. `plans.html` shows the world sheet and all ten site plans (also rendered to `docs/plans/*.jpg` by `tools/render_plans.cjs`). When we work on an area we build it from its sheet; because every plan is in the world map's own frame, the finished areas assemble into the one playable Blackpine map without moving anything.

**Map build method:**
- Block the whole layout out first in grey (heightmap, roads, POI footprints, extracts).
- Walk it in game for timing: crossing west to east is 8-12 min walking.
- Then dress it with the restyled GLBs.
- The paper map item is drawn from the same data (src/mapdata.js -> src/map.js): printed topo sheet with contours, forest, water, roads, power line, railway, grid, numbered areas, extracts, legend, and pencil / red-marker notes. PC: M, dim unless the flashlight is on, compass heading under it. VR: X holds it in the left hand, lit by real light. A red arrow marks where you are and which way you face (user).

## 6. Multiplayer
- 1-4 players co-op first, PC and VR in the same session. One protocol for every device; never send device-specific data.
- Host-authoritative (one player hosts) over WebRTC data channels (PeerJS), with a version check that refuses mismatched builds. Design it so a dedicated server (Node) can replace the host later.
- Synced:
  - player poses (VR: head and hands; PC: head yaw and pitch, body)
  - held item, shots, hits
  - doors, loot containers (each container opened and emptied once for everyone)
  - creature state
  - the world state: containers, piles, bodies, refills, the generator
- Sends 20-30 Hz, interpolated 100 ms behind, lag-compensated hits checked by the host.
- Proximity voice chat (spatial, through walls muffled). The creature hears loud voices too.

## 7. Tech
- Browser game, Three.js (pinned version) + WebXR, one page plus asset files.
- **Physics:** Rapier (character controller, ragdolls).
- **Target:** 72-90 fps on Quest 3, 60+ fps on a mid laptop.
- **Performance:**
  - every tree, sapling, fern, grass tuft, twig, log and rock is a BatchedMesh instance: one draw per material, per-instance view culling (per eye in VR), LOD by swapping the instance geometry
  - fog hides the far clip at about 120 m
  - chunked map streaming
  - shaders compiled before play starts
- **VR:**
  - hands on controllers
  - physical reloading (grab the magazine from the belt)
  - holsters on the body
  - smooth and snap turn
  - comfort vignette
- **PC:**
  - WASD, mouse, lean, crouch, prone
  - gamepad support

## 8. Build order (smart order: the parts that are expensive to add later come first; each step ends with an in-game test by the owner)
1. **Engine + look** (first pass built: index.html, src/; waiting for the owner's test): Three.js scene at real scale, low-res render, post stack (fog, palette grade, film grain, fisheye edges, vignette, frame), night sky, moon, a 200 m forest test patch from realistic CC0 trees restyled, PC walker (WASD, mouse, sprint, crouch), flashlight with real lumens. Compare with the reference photo until it matches.
2. **VR from day one** (built: WebXR rig, stick walk/jog, snap or smooth turn, room-scale walking stopped by walls, flashlight in the right hand, comfort vignette, look applied per material in the headset; waiting for a Quest test): the same scene in WebXR (Quest): head, hands, smooth and snap turn, comfort vignette, the look stable in the headset. Built now so nothing later assumes a mouse.
3. **Netcode backbone** (built: src/net.js, host code + join, version refusal, host clock with ping offset, 20 Hz poses relayed by the host, remote survivor bodies interpolated 100 ms behind with walk/run by speed, head look, VR hands, remote flashlights from a fixed light pool; `?broker=host:port` for a self-hosted relay; tested with two pages, waiting for a real two-device test): host-authoritative 2-4 player co-op (PeerJS), version check, player poses for PC and VR, interpolation. Everything after this is built networked from the start (retrofitting multiplayer is the costliest mistake).
4. **Perception systems** (built: src/perception.js sound table with spreading, forest loss (0.06 dB/m, max 8 dB), walls 15 dB, wind refraction; seen range from fog visibility (moonlit body 0.35 V, beam 1.6 V, lens 3 V); wind with gusts that sways trees, ferns and grass; scent crumbs every 2 m, 10 min half-life, Gaussian downwind plume; synthesised audio in src/audio.js: wind roar and needle hiss, footsteps by gait and surface, other players' steps and switch clicks with HRTF; `?debug` map; NET_PROTO 2; waiting for test): the light-exposure field (moon, flashlight, flares), the sound-propagation table (2b), wind and scent direction, dark adaptation. The creature and other players read these, so they come before the creature.
5. **Map grey-box (Blackpine)** (built: the whole 1 x 1 km map in src/terrain.js + world.js: terrain from the map's own heights on a 2.5 m grid (5-15 m ridges, the 62 m mast hill, northern cliffs, quarry bowl, lake basin, river valley; mean slope 8 deg, slopes over ~48 deg cannot be climbed), pads levelled under buildings, roads graded, lake and streams carved with water at their level; ~20k trees + 9k saplings with LOD and fog range, undergrowth streamed in 16 m tiles; every site plan as grey blocks on its pad, the restyled models where a plan names one; extract posts; spawn at the west spawn, `?at=N` starts beside area N; 33 draws / 0.24M triangles in a typical view; waiting for a walk-timing test): heightmap, roads, lake, power lines, POI footprints, spawns and extracts in grey. Walk-timed (8-12 min crossing).
6. **Gun + body:** viewmodel pistol and rifle (realistic GLBs restyled), real reloads (PC and VR), ballistics, suppressor, weight, stamina, heart rate, wounds.
   *Built (in test):* src/weapons.js (9x19 pistol 8+1, 7.62x54R bolt rifle 5 + clips, real projectiles: drag vs the wind, gravity, zeroed 25 / 100 m, time of flight, penetration by material and thickness (E = k A t: wood, logs, brick, concrete, steel and sheet, measured through the mesh; tumbling and a seeded turn after, exit holes torn wider); 3.5x scope on PC; VR holsters, hand-worked bolt / slide, magazines and clips from the belt), src/body.js (stamina, pulse, breathing, hold breath, arm fatigue, part wounds, bleeding, dressings, fall damage, blood loss dims vision). Shots and hits networked (NET_PROTO 3); every client flies the same rounds.
7. **World loop** (was the raid loop; owner, Dec 14: persistent world, no raids): loot containers, inventory grid with weight, keys, death and body looting, waking again, the world saved.
   *Built (in test):* src/items.js (real items, loot pools, container kinds, grid placement), src/survival.js (the host owns and saves the world on its device: 32 containers from the site plans rolled from the world seed, refills after 20 min with nobody within 60 m, piles and bodies rot after 30 / 20 min; take / put / drop decided by the host; keys, locked safe and armory, the yard generator (key + hold E, runs loud; a 20 kVA diesel set: 60 l tank found with 4-12 l, burns 1.8 l/h, stops when dry, refilled from a 20 l diesel jerrycan); flares; flashlight cells drain; each player's gear, place and wounds saved on their own device; death leaves the body, wake at the map edge or near a friend; a joiner first wakes near the host), src/invui.js (gear screen and the wake-up screen; PC mouse, VR ray). Extracts removed from the map and the world. NET_PROTO 5.
8. **Building and fortifications** (7 Days to Die / Rust): foundations, walls, floors, doors with locks, stairs, ramparts; block health, upkeep, raiding; snap placement on PC and VR; saved with the world, synced by the host. Then crafting from salvage and sleeping bags as spawn points.
9. **Map dressing:** replace grey-box with restyled GLBs, interiors, cellars, bunkers (the 2D paper map item is done).
10. **Polish:** proximity voice, more guns, weather variants (rain, heavier fog), performance pass for Quest.
11. **Creature v1** (owner: the creature comes last): model + animations restyled, roam, stalk at distance, freeze, watch, warning signs, sound cues, host-owned and synced. It reads the perception systems of step 4.
12. **Creature v2:** full predator behaviour (target choice, rush, drag a kill, driven off by groups, fire and flares, night rhythm).

## 9. Rules for every session
- **Never a flat map:** terrain always follows the map's elevation (ridges, hollows, hills, cliffs, basins). Ground is levelled only under building pads and road beds, as real ground work would be.
- Realism first, from the researched numbers in 2b and 4b (light, sound, body, guns, predator behaviour); research any new system before building it. The look comes from the shader (grade, grain, lens), never from crude geometry.
- Keep code logical and efficient: no per-frame allocations, no dead code.
- Short reports to the owner. Ask only for in-game tests.

- Flashlight (user, Dec 14): a scanned plastic torch held in a gloved left hand (rigged WebXR hand, fingers wrapped round the body by solving each joint onto the grip, thumb on the switch, wrist bent). PC: low left in view; VR: in the left controller grip. The light comes from the lens; a faint bezel spill lights the hand.
