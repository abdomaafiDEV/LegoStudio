# LEGO Studio

An open-source, browser-first LEGO creation and animation studio.

The latest published release is [v0.1.0-beta.2](https://github.com/abdomaafiDEV/LegoStudio/releases/tag/v0.1.0-beta.2). Beta.3 completion work is in progress and has not been released.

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
- Offline scene assistance and configurable OpenAI-compatible remote AI adapters
- Restricted-process plugin runtime with fail-closed Node permission controls
- Shared `@lego-studio/core` project engine
- `.lego` scenes, assets, materials, and animation data
- Cross-interface project serialization
- Tauri 2 desktop shell with native open/save commands and `.lego` file association
- `lego-studio` CLI
- Phase 3 professional scene controls: collections, object transforms, material presets, lighting, cameras, environment settings, templates, and scene validation
- CLI MP4 export can produce a basic flat-color animated minifigure/brick preview; it is not a full-fidelity 3D renderer.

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

Implemented: Web, Tauri Desktop shell, shared core, `.lego` 1.2 migration, Three.js scene editing, animation, FFmpeg MP4 rendering, offline and configurable remote AI assistance, MCP tools, and a restricted-process plugin runtime.

Platform limits:
- Windows MSI/NSIS, Linux AppImage/DEB/RPM, and macOS Apple-silicon DMG packages are built and verified through GitHub Actions.
- Standalone native CLI binaries compile and pass smoke/checksum verification in CI for Windows x64, Linux x64/ARM64, and macOS x64/ARM64, but are not published until Beta.3 acceptance gates pass.
- The Intel macOS package and manual install/uninstall workflows are not yet verified.
- Real FFmpeg rendering requires FFmpeg on `PATH`.
- CLI video currently uses a simple software preview renderer; it does not yet reproduce the Web viewport's full materials, lighting, or camera composition.
- Remote AI is optional. Configure `LEGO_STUDIO_AI_BASE_URL`, `LEGO_STUDIO_AI_MODEL`, and optionally `LEGO_STUDIO_AI_API_KEY` in the process environment; credentials are not saved to project files.
- The plugin worker applies Node's filesystem, network, child-process, environment, memory, and execution-time restrictions. This is defense-in-depth, not an OS security boundary; see [Security](SECURITY.md) and [Plugins](PLUGINS.md).

## Remote AI (optional)

The CLI can use any OpenAI-compatible chat-completions endpoint. The project and prompt are sent to that configured provider; leave the variables unset to use offline assistance:

```powershell
$env:LEGO_STUDIO_AI_BASE_URL = "https://api.example.com/v1"
$env:LEGO_STUDIO_AI_MODEL = "your-model"
$env:LEGO_STUDIO_AI_API_KEY = "your-key"
node cli/dist/cli.js ai assist "Create a sunset scene" --file=scene.lego
```

Do not put API keys in `.lego` files, source control, or shared shell scripts. Prefer the operating system's secret store to populate the environment for interactive use.

## CLI minifigures

The CLI can add bricks and create the same shared-core minifigure rig and looping walk cycle used by the Web editor:

```powershell
node cli/dist/cli.js brick add brick-2x4 --file=scene.lego --x=1 --z=-2 --color=#e53935
node cli/dist/cli.js character create --file=scene.lego --name="Builder"
node cli/dist/cli.js character list scene.lego --json
node cli/dist/cli.js animation render-preview scene.lego --frame=6 --json
```
