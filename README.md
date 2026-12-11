# LEGO Studio 0.1.0-beta.2

An open-source, browser-first LEGO creation and animation studio.

## Implemented in Beta Foundation

- Interactive Three.js 3D viewport
- Grid-snapped brick placement
- Brick selection, duplicate, and delete
- Brick library palette
- Scene hierarchy
- Transform and material controls
- Undo and redo
- Local autosave
- Versioned `.lego` project import/export
- Basic timeline playback UI
- Phase 5 FFmpeg frame rendering and H.264 MP4 export
- MCP-compatible stdio tool server
- Offline AI scene adapter interface and example plugin manifest
- Shared `@lego-studio/core` project engine
- `.lego` scenes, assets, materials, and animation data
- Cross-interface project serialization
- Tauri 2 desktop shell with native open/save commands and `.lego` file association
- `lego-studio` CLI
- Phase 3 professional scene controls: collections, object transforms, material presets, lighting, cameras, environment settings, templates, and scene validation

## Run the web app

```powershell
cd web
npm install
npm run dev
```

Open the URL shown by Vite.

## Test

```powershell
cd web
npm test
npm run build
```

## Project format

Files use a JSON-based `.lego` container with format `lego`, schema versions `1.0`, `1.1`, and `1.2`. Older projects migrate safely, preserving existing bricks and settings. Version `1.2` adds animation tracks, rigs, characters, sequences, render settings, and playback configuration. Projects are portable and user-owned.

## Beta status

Implemented: Web, Tauri Desktop shell, shared core, `.lego` 1.2 migration, Three.js scene editing, animation, FFmpeg MP4 rendering, offline AI assistance, MCP tools, and permissioned plugin runtime.

Platform limits:
- Windows MSI/NSIS, Linux AppImage/DEB/RPM, and macOS Apple-silicon DMG packages are built and verified through GitHub Actions.
- Standalone native CLI binaries are not yet published; use the Node.js CLI installation.
- Real FFmpeg rendering requires FFmpeg on `PATH`.
- Remote AI providers are adapters, not mandatory services.
