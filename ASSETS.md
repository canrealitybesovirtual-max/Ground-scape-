# Assets and credits

| File | Source | Licence | Restyle |
|---|---|---|---|
| assets/tex/ground_{d,n,r}.jpg | Poly Haven "Forest Ground 04" | CC0 | PBR set: colour 1024 px at 60 % saturation, normal 1024, roughness 512 (tools/prep_textures.py) |
| assets/tex/rock_{d,n,r}.jpg | Poly Haven "Rock Face 03" | CC0 | PBR set, blended onto slopes |
| assets/tex/gravel_{d,n,r}.jpg | Poly Haven "Gravel Road" | CC0 | PBR set, roads |
| assets/tex/mud_{d,n,r}.jpg | Poly Haven "Muddy Tracks" | CC0 | PBR set, forest tracks |
| assets/tex/concrete_{d,n,r}.jpg | Poly Haven "Concrete Wall 007" | CC0 | PBR set, grey-box buildings (world-space UVs) |
| assets/tex/bark_{d,n,r}.jpg | Poly Haven "Pine Bark" | CC0 | PBR set, trunks and logs |
| assets/models/collapsed_house.glb | Gazebo Fuel "Collapsed House" (Open Robotics), converted from DAE | CC0 | already hollow; textures desaturated, 512 px (tools/restyle_glb.mjs) |
| assets/models/forest_cabin.glb | BlenderKit "Forest Cabin" (3dquads blender) | CC0 | door, glass, props removed so it can be entered; meshopt-simplified 58k -> 1.7k tris; textures 512 px desaturated |
| assets/models/survivor.glb | 3dassets.dev "Gorgehold Scout" (AI-made, 74-joint rig, idle / walk / run / grasp clips) | CC0 | other players' body; simplified 98k -> 25k tris, textures 512 px desaturated |
| assets/models/pistol.glb | Poly Haven "Service Pistol" (Mateusz Sadek) | CC0 | variant A only; slide, trigger, magazine kept as parts; 12.4k tris, 1024 px desaturated |
| assets/models/rifle.glb | Poly Haven "Bolt Action Rifle 7.62" (Mateusz Sadek) | CC0 | bolt, scope, trigger kept as parts; 15k tris, 1024 px desaturated |
| needle spray cards | drawn in code (src/world.js) | own | the scan's twig sheet has no alpha |

The full Poly Haven fir model (7.8 M triangles, 465 MB) is too heavy for the game; trees are built in code at real
spruce / Scots pine proportions with its bark texture.
Three.js r170 (MIT) from jsdelivr.

Rejected: 3dassets.dev "Abandoned Telephone Exchange" (CC0, AI-generated flat boxes, not realistic); Gazebo "House 1-3" (American suburban, wrong setting).
Building tools: tools/restyle_glb.mjs (gltf-transform, meshoptimizer, sharp, draco3dgltf).
Rejected for players: BlenderKit "Special Sniper Soldier" (royalty-free, Auto-Rig Pro rig of 367 bones with constraints that do not export, too hard to drive).
Suppressors, stripper clip strip, muzzle flash, bullet holes: drawn in code (src/weapons.js). All gun and body sounds are synthesised (src/audio.js).
Multiplayer: PeerJS 1.5.4 (MIT) from esm.sh, loaded only when hosting or joining.
