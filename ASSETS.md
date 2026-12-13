# Assets and credits

| File | Source | Licence | Restyle |
|---|---|---|---|
| assets/tex/bark.jpg | Poly Haven "Fir Tree 01" bark (Rob Tuytel, Rico Cilliers) | CC0 | 256 px, 60 % saturation (tools/prep_textures.py) |
| assets/tex/ground.jpg | Poly Haven "Forest Ground 04" | CC0 | 256 px, 60 % saturation |
| assets/tex/ground2.jpg | Poly Haven "Brown Mud Leaves 01" | CC0 | 256 px, 60 % saturation (not used yet) |
| assets/models/collapsed_house.glb | Gazebo Fuel "Collapsed House" (Open Robotics), converted from DAE | CC0 | already hollow; textures desaturated, 512 px (tools/restyle_glb.mjs) |
| assets/models/forest_cabin.glb | BlenderKit "Forest Cabin" (3dquads blender) | CC0 | door, glass, props removed so it can be entered; meshopt-simplified 58k -> 1.7k tris; textures 512 px desaturated |
| needle spray cards | drawn in code (src/world.js) | own | the scan's twig sheet has no alpha |

The full Poly Haven fir model (7.8 M triangles, 465 MB) is too heavy for the game; trees are built in code at real
spruce / Scots pine proportions with its bark texture.
Three.js r170 (MIT) from jsdelivr.

Rejected: 3dassets.dev "Abandoned Telephone Exchange" (CC0, AI-generated flat boxes, not realistic); Gazebo "House 1-3" (American suburban, wrong setting).
Building tools: tools/restyle_glb.mjs (gltf-transform, meshoptimizer, sharp, draco3dgltf).
