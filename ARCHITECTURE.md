# Architecture

```mermaid
flowchart LR
  Core["@lego-studio/core\nproject format • validation • operations • history"] --> Web["React + Three.js Web"]
  Core --> Desktop["Tauri 2 Desktop\nnative dialogs + filesystem"]
  Core --> CLI["lego-studio CLI\nheadless JSON and automation"]
  Web --> Project[".lego JSON project"]
  Desktop --> Project
  CLI --> Project
```

- `core/` is the portable project engine and owns versioned `.lego` serialization.
- `web/` is the browser editor and the renderer for both Web and Desktop.
- `desktop/` is a Tauri 2 shell around the Web editor, with native dialogs and filesystem commands.
- `cli/` is a headless executable using the exact same core validation and serialization.
