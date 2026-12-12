# Changelog

## Unreleased — v0.1.0-beta.3 completion work

- Added a configurable OpenAI-compatible remote AI adapter with streaming, bounded retries, timeouts, cancellation, and validated project responses; offline assistance remains the default.
- Added process-isolated plugin execution with Node.js permission controls, restricted environment, resource limits, command timeouts, and malicious-plugin tests. This is not an OS-level sandbox.
- Added a Web editor action that creates a minifigure with a looping four-track walk cycle, renders it in the viewport, and persists the rig and keyframes in `.lego` autosave data.
- Added CLI `brick add`, `character create`, and `character list` operations using the shared project format, rig, and walk-cycle generators, with `.lego` persistence and animation preview coverage.
- Added animated minifigure rendering to the CLI's basic flat-color MP4 preview and verified generated H.264/YUV420p frames with FFmpeg/ffprobe. This remains a preview renderer, not full-fidelity 3D output.
- Added native-runner standalone CLI compilation, smoke-test, checksum, and beta.3 release workflow coverage for Windows x64, Linux x64/ARM64, and macOS x64/ARM64.
- Added macOS Intel desktop packaging and release automation gated on the full CI matrix.
- Publishing additionally requires the explicit `BETA3_MANUAL_ACCEPTANCE_VERIFIED=true` repository Actions variable after manual acceptance is actually complete.
- Full manual installer acceptance and OS-level plugin sandboxing remain unverified/incomplete.

## 0.1.0-beta.2

- Added provider-independent offline AI scene assistance and CLI workflow.
- Expanded MCP tools for projects, bricks, materials, animation, cameras, lights, characters, and FFmpeg video.
- Added permissioned plugin manifest/runtime test coverage.
- Added crash-safe recovery snapshots and duplicate-ID/project validation.
- Added cross-platform GitHub Actions build matrix for Windows, Linux, and macOS.
- Updated GitHub-ready documentation and beta status.
- Verified Windows, Linux, macOS, and quality jobs in GitHub Actions.

## 0.1.0-beta.1 — Phase 4

- Added `.lego` 1.2 animation, rig, character, sequence, and playback settings.
- Added deterministic shared animation evaluation and track/keyframe interpolation.
- Added real-time Web viewport animation for position, rotation, scale, and visibility.
- Added timeline keyframe creation, FPS controls, and playback normalization.
- Added LEGO minifigure hierarchical rig definitions and 12 animation presets.
- Added animation CLI commands and headless frame preview.

## 0.1.0-beta.1 — Phase 3

- Extended `.lego` to schema 1.1 with collections, materials, lights, cameras, environments, assets, and templates.
- Added backward migration for 1.0 projects.
- Added live Three.js environment, lighting, camera, PBR material, and scale updates.
- Added scene hierarchy search and object rename/numeric transform controls.
- Added reusable material presets and ten editable scene templates.
- Added scene validation engine and CLI scene/template commands.
- Added core migration, relationship, template, and CLI scene test coverage.

## 0.1.0-beta.1

- Added shared `@lego-studio/core` project engine.
- Added versioned scenes, materials, assets, and animation data to `.lego`.
- Preserved the Three.js brick editor workflow.
- Added browser import/export, autosave, responsive drag/drop, and native Tauri open/save integration.
- Added Tauri 2 desktop configuration and Windows/Linux/macOS bundle targets.
- Added executable `lego-studio` CLI commands and JSON output.
- Added shared-core, web, CLI, and cross-format compatibility tests.
