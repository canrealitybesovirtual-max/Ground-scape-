# Ground-scape: build prompt

Use this prompt as the brief for every session on this game. The owner's reference photos are the visual target. Match them before adding features.

## 1. The game in one paragraph
Ground-scape is a first-person extraction survival horror game for PC (mouse and keyboard, gamepad) and VR (WebXR, Quest), with 1-4 player co-op multiplayer. It is always night: fog, moonlight and the beam of your own flashlight. You drop into a dead forest region with ruined buildings, loot what you can carry and reach an extraction point before the night ends. Everything you carry in is lost if you die (Escape from Tarkov rules). One huge, all-black animal-like creature roams the map and hunts players from a distance. You see it as a moving silhouette between the trees and hear it far away. It stalks, waits, and closes in when you are alone, loud or lit. Guns cannot kill it, only slow it down or drive it off.

## 2. Visual target (from the reference photo)
- **Resolution:** low internal render, 640 x 360 (VR: per eye, about 0.35 of native), upscaled with nearest-neighbour. Rounded-corner screen frame on PC.
- **Dither:** ordered Bayer 4x4 dithering over a 4-6 tone palette. This is the defining look: every gradient (fog, sky, shading) breaks into a visible halftone pattern.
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
  - textures at most 256 px with nearest filtering
  - no anti-aliasing
  - slight colour banding
- **Night only:**
  - Moon key light is cold and dim.
  - Thick distance fog takes everything to the fog colour by about 60-90 m.
  - The flashlight is the main light: a hard cone with a dithered falloff.
  - The sky is a flat, dithered, overcast moonlit gradient.
- **Scene content:** tall dark conifers, undergrowth, mud paths, distant ruined concrete buildings fading into fog, fallen logs, rusted vehicles, power lines.
- **Viewmodel:** a detailed first-person gun and gloved hands, large in frame (pistol bottom centre as in the photo). Weapon sway, breathing and a reload with real mechanics (magazine out and in, slide).
- **Post stack, in this order:**
  1. low-res render
  2. fog
  3. Bayer dither + palette quantise
  4. light grain (animated, very faint)
  5. vignette
  6. upscale
  7. frame mask
- In VR, keep dither and palette but drop the frame and the vignette, and keep the dither pattern locked to world space or the eye so it does not swim.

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
  - Shrink textures to 128-256 px with nearest filtering.
  - Bake a darker, desaturated albedo.
  - Keep the normal map only on the viewmodel.
  - Meshopt-compress.
  - The in-game shader does the rest (palette, dither, vertex snap), so source assets keep real proportions and real-world scale in metres.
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
- One creature per raid, shared by all players. The host or server owns its position and decisions; clients only interpolate it.

## 5. Gameplay loop (Tarkov-style, kept simple)
- **Stash (hideout):**
  - a gear grid
  - pick a loadout: gun, ammo, flashlight, batteries, flares, medical, backpack
  - start the raid
- **Raid:**
  - Night timer of 25-35 minutes, with 3-5 extraction points, some needing conditions (a key, a flare fired, a generator powered).
  - Loot containers and bodies.
  - Weight affects stamina and noise.
  - Batteries drain.
  - Bleeding and fractures are treated with items.
- **Death:**
  - Everything carried is lost and your body stays in the raid, lootable by teammates.
- **Extract:**
  - Loot goes to the stash.
  - Simple trader screen: sell loot, buy gear.
- **Optional later:**
  - PvP (other teams in the same raid)
  - weather variants (heavier fog, rain)
  - more maps

## 6. Multiplayer
- 1-4 players co-op first, PC and VR in the same session. One protocol for every device; never send device-specific data.
- Host-authoritative (one player hosts) over WebRTC data channels (PeerJS), with a version check that refuses mismatched builds. Design it so a dedicated server (Node) can replace the host later.
- Synced:
  - player poses (VR: head and hands; PC: head yaw and pitch, body)
  - held item, shots, hits
  - doors, loot containers (each container opened and emptied once for everyone)
  - creature state
  - raid timer and extract states
- Sends 20-30 Hz, interpolated 100 ms behind, lag-compensated hits checked by the host.
- Proximity voice chat (spatial, through walls muffled). The creature hears loud voices too.

## 7. Tech
- Browser game, Three.js (pinned version) + WebXR, one page plus asset files.
- **Physics:** Rapier (character controller, ragdolls).
- **Target:** 72-90 fps on Quest 3, 60+ fps on a mid laptop.
- **Performance:**
  - instanced trees and undergrowth with distance LODs
  - fog hides the far clip at about 120 m
  - chunked map streaming
  - shaders compiled before the raid starts
- **VR:**
  - hands on controllers
  - physical reloading (grab the magazine from the belt)
  - holsters on the body
  - smooth and snap turn
  - comfort vignette
- **PC:**
  - WASD, mouse, lean, crouch, prone
  - gamepad support

## 8. Build order (one item at a time, each tested in game by the owner before the next)
1. **Look test:** a 200 x 200 m foggy night forest patch (realistic CC0 trees restyled), the full post stack (low-res, Bayer dither, palette, vignette, frame), a PC walker with a flashlight. Compare side by side with the reference photo until it matches.
2. **Viewmodel:** realistic pistol GLB restyled, gloved hands, sway, shoot, reload.
3. **VR:** same scene in WebXR, hands, holster, physical reload, comfort settings.
4. **Creature v1:** model, walk and run animations, roam and stalk at a distance, sound cues.
5. **Map v1:** one region with ruins, paths, loot spots, 3 extracts.
6. **Raid loop:** timer, loot, inventory weight, death, extract, stash, simple trader.
7. **Multiplayer v1:** co-op 2-4, host-authoritative, PC + VR together, proximity voice.
8. **Creature v2:** full hunting behaviour (noise, light, isolation, attacks, flares drive it off).
9. **Polish:** medical, more guns, more maps, weather variants.

## 9. Rules for every session
- Realism first: real scale, real light falloff, real gun mechanics. The PSX dither look comes from the shader, never from crude geometry.
- Keep code logical and efficient: no per-frame allocations, no dead code.
- Short reports to the owner. Ask only for in-game tests.
