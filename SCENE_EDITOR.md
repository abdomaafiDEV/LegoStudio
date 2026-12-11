# Scene Editor

## Implemented

- Multiple scene records and collections in the shared project model
- Object renaming, numeric position/rotation/scale editing, visibility and lock metadata
- Brick material assignment through the reusable PBR material library
- Directional, point, spot, ambient, and hemisphere light data with live viewport updates
- Perspective/orthographic camera data, active-camera selection, FOV and framing values
- Configurable background, fog, ground, grid, and reflection fields
- Ten reusable scene templates
- Scene validation for broken references, invalid transforms, material references, cameras, performance warnings, and serialization
- CLI scene list, create, inspect, validate, export, template list, and template apply commands

## Notes

Move/rotation gizmos and drag-and-drop hierarchy organization are prepared but not yet exposed as viewport manipulators. Native asset thumbnail and LDraw import pipelines are experimental.

## CLI examples

```powershell
lego-studio scene list project.lego --json
lego-studio scene validate project.lego --json
lego-studio scene template list --json
lego-studio scene template apply medieval-village --file=project.lego --json
lego-studio scene export project.lego --output=scene.json --json
```
