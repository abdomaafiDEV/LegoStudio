# LEGO Studio User Guide

## Web and Desktop

1. Select a brick in the asset library.
2. Use the place tool and click the grid to add bricks.
3. Use the select tool to edit objects.
4. Use Object, Material, Light, Camera, Environment, and Render inspector tabs.
5. Add position keyframes with the diamond control in the timeline.
6. Save a `.lego` project through the download/save control.

## CLI

```powershell
lego-studio init "My Scene" --file=my-scene.lego
lego-studio scene validate my-scene.lego --json
lego-studio ai assist "Create a sunset medieval village" --file=my-scene.lego --json
lego-studio animation render-preview my-scene.lego --frame=24 --json
lego-studio video my-scene.lego --output=my-video.mp4 --frames=120 --json
```

FFmpeg must be available on `PATH` for MP4 export.

## MCP

Run `node mcp/dist/server.js` and use JSON-RPC `initialize`, `tools/list`, and `tools/call` over stdin/stdout.
