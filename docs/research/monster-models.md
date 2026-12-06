# Monster models for the Aligned table

Eight rigged models are ready for a visual choice. All are by Quaternius and each linked model page labels the individual asset CC0 1.0. The artist also publishes the Ultimate Monsters pack with editable Blender sources. CC0 permits copying, modification and commercial redistribution without attribution. A voluntary credit for the gallery and final game is “Monster models by Quaternius (CC0 1.0).” [Creator’s pack](https://quaternius.com/packs/ultimatemonsters.html) · [Creator’s release and source folder](https://www.patreon.com/quaternius/posts/ultimate-50-73633148) · [CC0 1.0 terms](https://creativecommons.org/publicdomain/zero/1.0/)

## Candidates

Triangle counts include every primitive in the local GLB. Clip names below omit each author's armature prefix. Each source link goes to the individual model published by the creator, with a 3D preview, download and license.

| Role | Gallery candidate | Triangles | Clips | Motion and visual trade-off |
| --- | --- | ---: | ---: | --- |
| Swarmer | [Armabee](https://poly.pizza/m/42djT5zJnx) | 2,280 | 8 | Yellow stripes and side wings give the trio a distinct outline. Use Fast_Flying for approach and Headbutt on contact. Compare the wing span with the ball diameter. |
| Swarmer | [Green Blob](https://poly.pizza/m/y4kJh8EeYS) | 1,520 | 9 | One large eye and a compact spiked outline. Walk, Jump and Bite_Front support a quick hopping approach. Keep the eye visible from the fixed camera. |
| Web-Sapper | [Spider](https://poly.pizza/m/yRYJiAJyiM) | 2,712 | 5 | Eight legs give the web attack a literal source. Spider_Walk, Spider_Idle and Spider_Attack are distinct clips. The thin legs need a contrast check against the table. |
| Web-Sapper | [Squidle](https://poly.pizza/m/54QyRcsogk) | 4,880 | 8 | Flying_Idle and Headbutt suit a winged caster that throws a web from its front tentacles. Give it a distinct casting cue if Armabee is also chosen. |
| Shieldbearer | [Orc](https://poly.pizza/m/5vO2YJsPEf) with [heater shield](https://poly.pizza/m/xoHSnOjsBG) | 9,292 | 14 | Gallery assembly attaches the separate shield mesh to the Orc's torso, on its left and forward. Walk, Weapon and HitReact are available. The shield can be recolored and hidden on armor break independently of the Orc. |
| Shieldbearer | [Crab Enemy](https://poly.pizza/m/Gs3yfsV5lB) | 3,624 | 10 | Compact shell, raised claws, Walk and Bite_InPlace. Add a blue front plate across the claws for the game. The stock shell alone gives weak front–rear contrast. |
| Siege Boss | [Yeti](https://poly.pizza/m/ceRHrn8HHE) | 6,094 | 14 | A grounded figure with broad arms. Walk communicates the Gate approach, and HitReact gives a short response to a ball impact. |
| Siege Boss | [Dragon Evolved](https://poly.pizza/m/LlwD0QNUPj) | 7,438 | 8 | Wide wings make the finale legible. Flying_Idle, Headbutt and HitReact give it several distinct beats. Check whether the wings obscure escorts or imply a wider rebound surface. |

## Fixed-camera adaptations to review

- Keep Swarmers small enough for three separate targets. Review Armabee and the darker Spider together at actual table scale so their limbs remain distinguishable. Use their short attack clips when gameplay triggers the event. [Fixed camera](https://github.com/ChristopheCVB/bumper-bastion/issues/29) · [Wave formations](https://github.com/ChristopheCVB/bumper-bastion/issues/44)
- Aim the Web-Sapper at its chosen West or East Bumper. Keep the purple target ring visible during approach and place a persistent web on the jammed Bumper. A short cast animation should lead into that state. [Jam and recovery behavior](https://github.com/ChristopheCVB/bumper-bastion/issues/44)
- Keep the Shieldbearer's blue armor facing the Bastion Gate, regardless of an arm swing or movement direction. Tilt the top edge toward the fixed camera and suppress the plate on the rear Kinetic hit that breaks it. The Orc assembly currently shows the source wood-and-metal materials. [Shield direction and armor break](https://github.com/ChristopheCVB/bumper-bastion/issues/44)
- Center the Siege Boss over the moving Bumper collider. Keep its health readable and use a floor ring to show the rebound radius. Gate approach speed, hit events, ball rebound and escort arrivals remain simulation-driven. [Finale behavior](https://github.com/ChristopheCVB/bumper-bastion/issues/44)

## File verification and edits

The gallery contains self-contained GLB 2.0 files with skinned meshes, colored materials and animation tracks. Downloading the binary from each creator-published Poly Pizza model page worked without sign-in. Every gallery file loads with Three.js GLTFLoader. Sampling the midpoint of every clip produced finite skinned-mesh bounds. Khronos glTF Validator reported zero errors for the eight gallery files, with warnings about transforms and parent nodes on the FBX-derived skinned meshes. [Creator’s Ultimate Monsters collection](https://poly.pizza/bundle/x-5oyGWAmOB6) · [Spider creator pack](https://quaternius.com/packs/easyenemy.html) · [Khronos validator](https://github.com/KhronosGroup/glTF-Validator)

The Green Blob and Crab source exports declare a skeleton root that excludes some joints. Their gallery copies point to the existing common armature. Six Crab vertices also have non-finite weights in the source. Their gallery copy uses the nearest valid vertex's joint indices and weights within the same mesh primitive. The Orc includes a second CC0 mesh for its shield. The five other GLBs are unmodified. Keep these edits with the selected assets if they enter the game. [Green Blob source](https://poly.pizza/m/y4kJh8EeYS) · [Crab source](https://poly.pizza/m/Gs3yfsV5lB) · [Orc source](https://poly.pizza/m/5vO2YJsPEf) · [Shield source](https://poly.pizza/m/xoHSnOjsBG)
