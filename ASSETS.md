# Assets and credits

| File | Source | Licence | Restyle |
|---|---|---|---|
| assets/tex/ground_{d,n,r}.jpg | Poly Haven "Forest Ground 04" | CC0 | PBR set: colour 1024 px at 60 % saturation, normal 1024, roughness 512 (tools/prep_textures.py) |
| assets/tex/rock_{d,n,r}.jpg | Poly Haven "Rock Face 03" | CC0 | PBR set, blended onto slopes |
| assets/tex/turf_{d,n,r}.jpg | Poly Haven "Grass Ground" (Charlotte Baglioni) | CC0 | PBR set: worn dry grass in the clearings |
| assets/tex/chips_{d,n,r}.jpg | Poly Haven "Wood Chips" (eye-candy.xyz) | CC0 | PBR set: the Timber Yard chip pile |
| assets/tex/burnt_{d,n,r}.jpg | Poly Haven "Burned Ground 01" (Rob Tuytel) | CC0 | PBR set: the crash site burn scar |
| assets/tex/soilwall_{d,n,r}.jpg | Poly Haven "Excavated Soil Wall" (Amal Kumar) | CC0 | PBR set 1k: the bunker trenches' spade-cut earth walls |
| assets/tex/oldplanks_{d,n,r}.jpg | Poly Haven "Old Planks 02" (Rob Tuytel) | CC0 | PBR set 1k: trench revetment boards and duckboards (one plank of the scan per board) |
| assets/tex/wetmud_{d,n,r}.jpg | Poly Haven "Brown Mud 02" (Rob Tuytel) | CC0 | PBR set 1k: the trench floors |
| assets/tex/duff_{d,n,r}.jpg | Poly Haven "Forest Ground 03" (Rob Tuytel) | CC0 | PBR set: pine-needle forest floor |
| assets/tex/groundatlas_{d,n}.jpg | turf, duff and rock above | CC0 | packed by tools/make_ground_atlas.py (colour; normal xy + roughness) so the terrain shader stays within 16 textures |
| assets/tex/gravel_{d,n,r}.jpg | Poly Haven "Gravel Road" | CC0 | PBR set, roads |
| assets/tex/mud_{d,n,r}.jpg | Poly Haven "Muddy Tracks" | CC0 | PBR set, forest tracks |
| assets/tex/bark_{d,n,r}.jpg | Poly Haven "Pine Bark" | CC0 | PBR set, trunks and logs |
| assets/tex/planks_{d,n,r}.jpg | Poly Haven "Wood Planks Grey" (Rob Tuytel) | CC0 | PBR set: log walls, boards, floors (src/buildings.js) |
| assets/tex/iron_{d,n,r}.jpg | Poly Haven "Rusty Corrugated Iron" (Charlotte Baglioni) | CC0 | PBR set: roofs, ribs run down the slope |
| assets/tex/canvas_{d,n,r}.jpg | Poly Haven "Hessian 380" (colormass, Rico Cilliers) | CC0 | PBR set, tinted olive drab: army tents |
| assets/tex/metal_{d,n,r}.jpg | Poly Haven "Rusty Painted Metal" (Amal Kumar) | CC0 | PBR set, tinted olive: steel watchtowers |
| assets/tex/slab_{d,n,r}.jpg | Poly Haven "Concrete Floor Worn 001" | CC0 | PBR set: Timber Yard floors |
| assets/tex/concrete_{d,n,r}.jpg | Poly Haven "Concrete Wall 008" | CC0 | PBR set: plinths, kilns, admin floors and roof |
| assets/tex/brick_{d,n,r}.jpg | Poly Haven "Red Brick 03" | CC0 | PBR set: admin block, canteen |
| assets/tex/steel_{d,n,r}.jpg | Poly Haven "Rusty Metal 02" | CC0 | PBR set: steel frames, saw line, gantry crane |
| assets/tex/cladding_{d,n,r}.jpg | Poly Haven "Corrugated Iron 02" | CC0 | PBR set: sawmill and debarker walls and roofs |
| assets/models/hand_left.glb | WebXR Input Profiles "generic-hand" left (immersive-web/webxr-input-profiles, @webxr-input-profiles/assets 1.0) | MIT | rigged hand, gloved; posed in code (src/hands.js): flashlight grip, controller fist |
| assets/models/hand_right.glb | WebXR Input Profiles "generic-hand" right (same package) | MIT | rigged hand, gloved; posed in code: pistol / rifle grip with the index on the trigger, flashlight grip, controller fist |
| assets/models/torch.glb | Poly Haven "Small Plastic Torch" (Abiyyu Panggalih) | CC0 | 3.3k tris, 512 px desaturated, normal + roughness kept; the flashlight, light at its lens |
| assets/tex/leather_{d,n,r}.jpg | Poly Haven "Fabric Leather 02" (Rob Tuytel) | CC0 | PBR set, tinted dark: gloves |
| assets/models/container.glb | BlenderKit "Used Shipping Container" by Nikhil Mathavan | Royalty Free | 20 ft ISO container, 9.8k tris, 1024 px, fitted to 6.06 x 2.59 x 2.44 m; container yard |
| assets/models/collapsed_house.glb | Gazebo Fuel "Collapsed House" (Open Robotics), converted from DAE | CC0 | already hollow; textures desaturated, 512 px (tools/restyle_glb.mjs) |
| assets/models/forest_cabin.glb | BlenderKit "Forest Cabin" (3dquads blender) | CC0 | door, glass, props removed so it can be entered; door, glass and furniture removed, not simplified (5.6k tris: keeps the porch stairs and every wall); textures 512 px desaturated |
| assets/models/survivor.glb | three.js examples "Soldier" (Mixamo character and Idle / Walk / Run clips, github.com/mrdoob/three.js, r170) | MIT (repo); Mixamo terms | other players' body; 11.4k tris, textures 512 px desaturated |
| assets/models/pistol.glb | Poly Haven "Service Pistol" (Mateusz Sadek) | CC0 | variant A only; slide, trigger, magazine kept as parts; 12.4k tris, 1024 px desaturated |
| assets/models/rifle.glb | Poly Haven "Bolt Action Rifle 7.62" (Mateusz Sadek) | CC0 | bolt, scope, trigger kept as parts; 15k tris, 1024 px desaturated |
| assets/models/crate.glb | Poly Haven "Wooden Crate 02" (James Ray Cock, Jurita Burger) | CC0 | 1.9k tris, 512 px desaturated, normal + roughness kept (tools/restyle_glb.mjs) |
| assets/models/bag.glb | BlenderKit "Wool and Leather Backpack Scan" by GL3D Gabriela Linhares | Royalty Free | photogrammetry scan, 194k -> 9.7k tris, 512 px |
| assets/models/cabinet.glb | Poly Haven "Painted Wooden Cabinet 02" (Kirill Sannikov) | CC0 | 966 tris, drawn at 0.75 scale |
| assets/models/medbox.glb | Poly Haven "Medical Box" (Ulan Cabanilla) | CC0 | 1.5k tris |
| assets/models/milbox.glb | Poly Haven "Old Military Crate" (Jack Mava) | CC0 | 4.1k tris |
| assets/models/armory.glb | Poly Haven "Wooden Military Crate" (Prabhjinder Singh) | CC0 | 2k tris |
| assets/models/safe.glb | BlenderKit "Old Rusty Metallic Safe" by Dennis Hafemann | Royalty Free | 1 m safe, 64k -> 15k tris (rivets sloppy-simplified), 256 px |
| assets/models/well.glb | BlenderKit "Well" by Dovydas Alytas | Royalty Free | stone well, shingled roof, windlass; 22k tris, 256 px; chapel village |
| assets/models/firewood.glb | BlenderKit "Photogrammetry Wood Logs Stack" by Guinter Ramos | Royalty Free | photogrammetry scan, 100k -> 6k tris, 512 px; trailer camp woodpile |
| assets/models/creature.glb | BlenderKit "Tree Monster Rigged Animated" by Silent Wolf | Royalty Free | the creature (owner's pick): rigged, Idle / Walk / AttackL / AttackR / Hit / Die; 42k -> 26k tris, 1024 px, animation channels trimmed to the deforming bones (3.1 -> 2.8 MB); grown to 5.5 m and made gaunt and near black in game; held poses (scream, leap, cling, sprint crouch) layered from frames of its own clips; Run clip retargeted from BlenderKit "Horror monster Bloodfang-Rigged-Animated" by Silent Wolf (Royalty Free), walk and run blended on one stride phase |
| assets/models/generator.glb | Poly Haven "Portable Generator" | CC0 | 5.8k tris, at every generator spot |
| needle spray cards | drawn in code (src/world.js) | own | the scan's twig sheet has no alpha |

The full Poly Haven fir model (7.8 M triangles, 465 MB) is too heavy for the game; trees are built in code at real
spruce / Scots pine proportions with its bark texture.
Three.js r170 (MIT) from jsdelivr.

Rejected: 3dassets.dev "Abandoned Telephone Exchange" (CC0, AI-generated flat boxes, not realistic); Gazebo "House 1-3" (American suburban, wrong setting).
- assets/models/excavator.glb: "Excavator caterpillar 323d" by Hamid Bairouk (BlenderKit, Royalty Free, free tier). 1.37M triangles cut to ~90k: tools/restyle_glb.mjs --ratio .03 --err .05 --tex 256, tools/sloppy_glb.mjs .1 20000 (track chains), tools/join_glb.mjs, tools/sloppy_glb.mjs .15 20000, tools/quantize_glb.mjs. 64 draws, 3.7 MB.
- assets/models/plankwall.glb: "Wooden Door" by REAL SCANS (BlenderKit, Royalty Free, free tier), a photo-scanned weathered plank panel with battens; restyle_glb.mjs --ratio .05 --tex 512 (2.5k triangles). Player-built walls, doorways and doors are cut from it in src/build.js.
- assets/models/padlock.glb: "Rusty Old Vintage Metal Padlock" by Robert Restu Pambudi (BlenderKit, Royalty Free, free tier), real size (4 x 6 cm); restyle_glb.mjs --ratio .4 --tex 256.
- assets/models/worklight.glb: "Flood Lights" (standing_single only), Poly Haven, CC0; restyle_glb.mjs --ratio .25 --tex 512 (2.8k triangles). Placed work light (src/things.js).
- assets/models/walllamp.glb: "Industrial Wall Lamp", Poly Haven, CC0; restyle_glb.mjs --ratio .5 --tex 512 (2.8k triangles), mount face at z 0. Placed wall lamp.
- assets/models/lantern.glb: "Lantern 01", Poly Haven, CC0; restyle_glb.mjs --ratio .15 --tex 512 (6.5k triangles). Placed kerosene lantern.
- assets/models/table.glb: "Painted Wooden Table", Poly Haven, CC0; --tex 512 (600 triangles). Furniture built in building mode.
- assets/models/chair.glb: "Painted Wooden Chair 02", Poly Haven, CC0; --tex 512 (1.2k triangles).
- assets/models/rack.glb: "Worn Metal Rack", Poly Haven, CC0; restyle_glb.mjs --ratio .6 --tex 512 (3.8k triangles).
- assets/models/an12_nose / _mid / _tail / _wingL / _wingR.glb: "Antonov An 12" by Emmanuel Baranger (helijah), CC-BY 4.0 (https://sketchfab.com/3d-models/antonov-an-12-707e22f6edc64871b8c02f556be03075; the same model ships with FlightGear as Antonov-An-12). Real size (32.9 m, 38 m span). tools/make_an12_wreck.mjs cuts it where it broke (ragged tears, wing roots torn), drops the gear (belly landing), bends the props, crushes the belly and nacelles, burns holes over the hold, breaks windows, adds soot in vertex colours, a primer inner skin and a cargo floor; tools/an12_livery.py repaints the texture as a Soviet VTA An-12BP (grey, red fin stars, Antonov titles and flags painted out). Changes by Ground-scape. ~35k triangles in all, 1 draw per piece.
- assets/models/an12_doors / _tipR / _gearA / _gearD.glb: debris from the same An-12 (same credit and licence): the cargo doors, the outer right wing tip and both main gear legs the wreck tool drops, cut out of the source by tools/make_an12_wreck.mjs (burnt, sooted); the gear welded and simplified to ~3k / 2k triangles.
- assets/models/shunter.glb: "Industrial train Dr14" by Simon Pasi, CC-BY 4.0 (https://sketchfab.com/3d-models/54b78d37edc248a380c5112935465dbb, via the codepawl objaverse-clean-glb repack). The Dr14 is a 1524 mm centre-cab shunter (14 x 3.2 x 4.7 m); tools/make_shunter.mjs scales it to 0.8 (the size of a 750 mm TU2-class logging-line shunter) and draws its running gear in to 750 mm gauge; tools/shunter_livery.py repaints the VR red as faded Soviet green and paints out the VR logos and numbers. Changes by Ground-scape. 37.6k triangles, 1 draw.
Building tools: tools/restyle_glb.mjs, sloppy_glb.mjs, join_glb.mjs, quantize_glb.mjs (gltf-transform, meshoptimizer, sharp, draco3dgltf).
Rejected for players: BlenderKit "Special Sniper Soldier" (royalty-free, Auto-Rig Pro rig of 367 bones with constraints that do not export, too hard to drive).
Suppressors, stripper clip strip, muzzle flash, bullet holes: drawn in code (src/weapons.js). All gun and body sounds are synthesised (src/audio.js).
Multiplayer: PeerJS 1.5.4 (MIT) from esm.sh, loaded only when hosting or joining.
- assets/models/boat.glb: "Wooden Boat" by o0ozexo0o, CC-BY 4.0 (https://sketchfab.com/3d-models/55118b23a5494e4b81eed831b9f8c871, via the codepawl objaverse-clean-glb repack). Restyled by tools/restyle_glb.mjs (512 px, desaturated); 4.2 m in game, tied afloat at the Black Lake pier end. Changes by Ground-scape.
- assets/models/campfire.glb: "Camp Fire" by JalenJacobson, CC-BY 4.0 (https://sketchfab.com/3d-models/b7967d9c16b64f2790b87e5ff8a80b52, same repack). Restyled (512 px, desaturated, no glow: a cold fire ring); trailer camp. Changes by Ground-scape.
- assets/models/barrier.glb: "Road Barrier" by Daniyal Malik, CC-BY 4.0 (https://sketchfab.com/3d-models/f0dfd8023cc949f4b6049e9d09f1dd89, same repack). Restyled; 2.4 m concrete jersey barriers across the Timber Yard gates and the army checkpoint road. Changes by Ground-scape.
- assets/models/swings.glb: "Playground" by Deshan, CC-BY 4.0 (https://sketchfab.com/3d-models/c5075f4e4a534969ab19fd49564f65d2, same repack). Restyled, its ground plate dropped; swing set and seesaw in the workers' town courtyard. Changes by Ground-scape.
- assets/models/logpile.glb: BlenderKit "Photogrammetry Wood Logs Stack" by Guinter Ramos (BlenderKit Royalty Free licence, free asset). Restyled by tools/restyle_glb.mjs: simplified 100k -> 10k tris, 512 px desaturated; firewood stacked by the trailer camp lodge.
- assets/models/dieseltank.glb: "Rust pipe tank." by Fruit_Route, CC-BY 4.0 (https://sketchfab.com/3d-models/771fcf3c9d7b450b9eaa763902b41622, via the codepawl objaverse-clean-glb repack). Restyled (512 px, desaturated); 5 m rusted diesel tank on its plinth in the Timber Yard. Changes by Ground-scape.
- assets/models/tanklid.glb: BlenderKit "Scan manhole cover" by Free poly, CC0 (photogrammetry, Draco removed, 4.2k tris): the town's underground fuel tank lid.
- assets/models/culvert.glb: BlenderKit "Concrete Pipe" by REAL SCANS (photogrammetry, BlenderKit Royalty Free licence, free asset): ground patch removed, axis centred, 41k -> 5k tris, 1024 px. Culverts under the road embankments where they cross the creek (terrain.js CULVERTS), a spare one at each dump.
- assets/models/boulder.glb, mossrocks.glb, firepit.glb, tyre.glb, barrel.glb, stump.glb: Poly Haven "Boulder 01", "Rock Moss Set 01", "Stone Fire Pit", "Old Tyre", "Barrel 03", "Tree Stump 02" (CC0, photo-scanned), simplified and 1024 / 512 px by a scratch script (weld + meshoptimizer): the forest landmarks (sites.js LANDMARKS).
| assets/models/fps_arms.glb | Sketchfab "fps arms" by DJMaesen (https://sketchfab.com/3d-models/fps-arms-08ec4403a47645d8ad80633abf13d39d) | CC-BY 4.0 | PC viewmodel arms (jacket sleeves, fingerless gloves, 47-bone rig): spec-gloss -> metal-rough, textures 1024 JPEG, spare UV sets dropped (tools/optimize_arms.mjs; 3.0 -> 1.0 MB); posed in code (src/arms.js: IK to the gun, fingers wrapped round the grip) |
| assets/anim/pistol.json | Sketchfab "FPS pistol animations" by Cransh (https://sketchfab.com/3d-models/fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d) | CC-BY 4.0 | Reload_easy / Reload_full motion (gun, left hand, magazine) baked to 30 fps deltas by tools/bake_pistol_clips.py; drives the PC pistol reload |
