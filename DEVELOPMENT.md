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

## Desktop

```powershell
npm run dev --workspace=lego-studio-desktop
npm run build --workspace=lego-studio-desktop
```

The Tauri app reuses `web/dist`. Installer generation is supported by Tauri targets but platform-specific output is only claimed after an actual build on that platform.
