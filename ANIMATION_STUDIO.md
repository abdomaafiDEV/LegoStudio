# Animation Studio

## Implemented

- Shared deterministic animation evaluation for frame and time playback
- Looping and non-looping frame normalization
- Linear, constant, eased, and cubic value interpolation
- Animation clips and typed tracks for object, camera, light, character, and environment targets
- Real-time viewport application of animated position, rotation, scale, and visibility
- Professional timeline frame markers, FPS control, and add-position-keyframe workflow
- Hierarchical LEGO minifigure rig with head, torso, arms, hands, legs, pivots, and joint limits
- IK/FK configuration fields and reusable character assets
- Animation presets for idle, walk, run, jump, turns, gestures, sit, fall, celebrate, point, and pickup
- Animation sequencing data
- CLI list, inspect, create, validate, export, and render-preview commands
- `.lego` 1.2 migration preserving 1.0 and 1.1 projects

## Experimental

Graph handles, quaternion interpolation, two-joint IK solving, and keyframe copy/paste are foundation-level and not yet complete viewport editors.

## CLI examples

```powershell
lego-studio animation list project.lego --json
lego-studio animation inspect project.lego --json
lego-studio animation create --file=project.lego --name=Walk --target=character-1 --json
lego-studio animation validate project.lego --json
lego-studio animation export project.lego --output=animations.json --json
lego-studio animation render-preview project.lego --frame=24 --json
```
