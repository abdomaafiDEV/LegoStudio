# Development

## Prerequisites

- Node.js 24 or newer
- npm 11 or newer
- Rust stable
- Windows: Visual Studio Build Tools with C++ workload and WebView2
- Linux/macOS: platform WebView and compiler prerequisites for Tauri 2

## Install

```powershell
npm install
npm run build --workspace=@lego-studio/core
```

## Web

```powershell
npm run web
```

Production build:

```powershell
npm run build --workspace=lego-studio-web
```

## CLI

```powershell
npm run build --workspace=lego-studio-cli
node cli/dist/cli.js init "My Project" --file=my-project.lego
node cli/dist/cli.js validate my-project.lego --json
npm link --workspace=lego-studio-cli
lego-studio doctor --json
```

### Standalone CLI build

Install [Bun](https://bun.sh/) and build the shared core first:

```powershell
npm run build --workspace=@lego-studio/core
New-Item -ItemType Directory -Force release-artifacts | Out-Null
bun build ./cli/src/cli.ts --compile --target=bun-windows-x64 --outfile=release-artifacts/lego-studio-windows-x64.exe
node ./cli/scripts/binary-smoke.mjs ./release-artifacts/lego-studio-windows-x64.exe
```

Use Bun targets `bun-linux-x64`, `bun-linux-arm64`, `bun-darwin-x64`, and `bun-darwin-arm64` on their respective native runners. CI smoke-tests each generated binary and emits a SHA-256 checksum beside it. The CLI includes the shared core and does not require Node.js at runtime.

## Optional remote AI

Set `LEGO_STUDIO_AI_BASE_URL` and `LEGO_STUDIO_AI_MODEL` to use an OpenAI-compatible provider. `LEGO_STUDIO_AI_API_KEY` is optional for local endpoints and read from the process environment only. `LEGO_STUDIO_AI_STREAM=true` enables streaming. Credentials are not persisted; use an OS secret store to populate environment variables.

## Plugins

See [PLUGINS.md](PLUGINS.md) for the plugin API and security limits. Plugin execution requires Node.js 25 or newer. It is process-isolated with Node permission controls, but it is not an OS-level sandbox.

## Desktop

```powershell
npm run dev --workspace=lego-studio-desktop
npm run build --workspace=lego-studio-desktop
```

The Tauri app reuses `web/dist`. Installer generation is supported by Tauri targets but platform-specific output is only claimed after an actual build on that platform.
Tauri's desktop bundle version uses the numeric prerelease form `0.1.0-3` for Beta.3 because Windows MSI metadata rejects textual prerelease labels; the root npm package and GitHub release continue to use `0.1.0-beta.3`.

## Beta.3 release gate

Pushing the `v0.1.0-beta.3` tag runs the complete CI matrix, including native desktop and CLI builds. CI release publication additionally requires the repository Actions variables `BETA3_MANUAL_ACCEPTANCE_VERIFIED=true` and `BETA3_OS_SANDBOX_VERIFIED=true`; set them only after the actual manual install/edit/render/reopen/uninstall checklist and tested per-OS plugin sandboxing have both been completed and recorded. The current Node worker is not an OS-level sandbox, so the latter gate must remain unset. A successful CI build is not evidence of physical-device or manual installation testing.
