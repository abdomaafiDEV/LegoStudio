# Rendering

## Implemented

- Render preset model for 720p, 1080p, 1440p, 4K, Shorts, and square output
- CLI PPM frame sequence export
- Real FFmpeg H.264 MP4 encoding
- Optional synchronized AAC audio input
- Web/Desktop render settings

## CLI

```powershell
lego-studio render scene.lego --output=frames --frames=24 --json
lego-studio video scene.lego --output=scene.mp4 --frames=24 --json
lego-studio video scene.lego --output=scene.mp4 --frames=24 --audio=music.wav --json
```

FFmpeg 8 or newer must be available on `PATH`.
