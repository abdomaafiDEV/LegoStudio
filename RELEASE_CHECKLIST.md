# Beta.3 release acceptance checklist

This is a release-gate template, not a test report. Set a row to `PASS` only after a real run and record the date, host/OS version, artifact checksum, and evidence location.

## Installation matrix

| Target | Fresh install and startup | Edit/save/reopen | Render MP4 | Uninstall/reinstall |
|---|---|---|---|---|
| Windows x64 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Linux x64 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Linux ARM64 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| macOS Intel x64 | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| macOS Apple silicon | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

CI package builds and CLI smoke tests do not count as installation or GUI acceptance.

## Beta.3 native CI build evidence

- GitHub Actions run [48986458193](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/48986458193), commit `e17ddbff8f1cc68b48e27c08d34ed6e7c3036ee9`, completed successfully on 2026-12-12.
- The run passed quality checks and desktop package builds on Windows, Linux, Apple silicon macOS, and Intel macOS (`macos-15-intel`). Standalone CLI build jobs passed for Windows x64, Linux x64/ARM64, and macOS x64/ARM64.
- Follow-up runs [48987842540](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/48987842540) at `5a332159712f32d393daea9e8faafa2aad3b19ce` and [48988140220](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/48988140220) at `aa485ec2b4a947b3703dcda8455d229007cdb1a4` also completed successfully; all quality, desktop, and five CLI target jobs passed. The publish job was skipped in both runs because release gates were unset.
- Run [48993416947](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/48993416947) for commit `54d4804ed0e105ce1bf151d60da7cb6fc883e185` completed successfully. Quality, Windows/Linux/macOS desktop builds, Intel macOS desktop, and all five CLI target jobs passed; `publish-beta3` was skipped because release gates remain unset.
- Run [48994622749](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/48994622749) exposed an unhandled `EPIPE` while deactivating a timed-out plugin worker; its 22 core test assertions passed, but Vitest correctly failed the job due to the unhandled stream error. Commit `f6e197e` added worker-stdin error handling. The plugin test file then passed three consecutive runs, and `npm test` passed all 33 core, web, and CLI tests locally.
- In run [48998312734](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/48998312734) for `f6e197e8c6e8c308dc759c8c6dde2ccc0ab7c4e8`, the quality job, all four desktop targets (Windows, Linux, Apple-silicon macOS, Intel macOS), and all five CLI targets passed. The overall run succeeded; Beta.3 publication was skipped because its acceptance gates remain unmet.
- Run [49001649858](https://github.com/abdomaafiDEV/LegoStudio/actions/runs/49001649858) for commit `d877cb8af7f79f1bd51a212a83b779357426fb7f` completed successfully on 2026-12-12. Quality, Windows/Linux/Apple-silicon macOS/Intel macOS desktop builds, and all five standalone CLI targets passed. `publish-beta3` was skipped because manual acceptance and OS-level sandbox gates remain unmet.
- These are CI build results only. They do not establish GUI installation, hardware testing, complete CLI binary runtime testing on every target, or the end-to-end manual acceptance listed below. The release publication job was skipped because the manual acceptance and OS-plugin-isolation release gates remain unmet.

## Local Beta.3 Windows package build

- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300.
- `npm run build --workspace=lego-studio-desktop` completed successfully using desktop bundle version `0.1.0-3`, producing `LEGO Studio_0.1.0-3_x64_en-US.msi` (2.34 MiB, SHA-256 `69921DC976B9C0E4C4E7C1A2E5EB31E836700B2F38E35A39EE3867BFAF1937C5`) and `LEGO Studio_0.1.0-3_x64-setup.exe` (1.67 MiB, SHA-256 `6BB4E496C7145E74D82320D95961F47B5DCEDBE7C42745F69CF74943FF8A3196`). This rebuild includes the current viewport hit-target change. The optimized Rust build took 32m57s; package generation succeeded.
- An earlier NSIS build was installed successfully side-by-side at `%LOCALAPPDATA%\LEGO Studio Beta3 Validation`, and its `lego-studio.exe` launched to the editor workspace. No prior installation was removed or overwritten.
- Manual editing was attempted in that installed build, but clicking the viewport did not add a brick; the scene tree remained empty. The cause is not confirmed. Source inspection found that the raycaster included all scene objects, so the source now limits hits to the ground and brick objects; web tests (4 passed), lint, and production build pass after the change. This defensive change has not yet been verified in an updated installed package, and scene placement/save/reopen/render acceptance remains NOT VERIFIED.
- Package generation and launch of the earlier build are verified, but a successful GUI editing workflow and installation of the latest rebuilt package are not.

## Web viewport smoke test (not full acceptance)

- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300. Local Vite development server and Playwright browser.
- Started with an empty project and clicked the 3D viewport with the default Brick 2 × 4 selected. The scene tree displayed one brick; after the autosave delay, `lego-studio-autosave` contained a valid `lego` v1.2 project with one `Brick 2 × 4` at `[-2, 0.36, -3]`. Reloaded the editor at the same origin; the scene tree restored that brick from local autosave.
- This verifies Web viewport placement and browser-local autosave restoration for one brick after the hit-target change. It does not verify `.lego` download/import, native desktop reopen, minifigure animation, or full project compatibility.

## Web minifigure walk-cycle smoke test (not full acceptance)

- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300. Local Vite development server and Playwright browser.
- Clicked **Add minifigure with walk cycle** in the scene panel. The viewport rendered the minifigure beside the existing brick, and the scene hierarchy listed it. The saved `lego` v1.2 autosave contained one character with a nine-bone rig and one looping 120-frame clip with four limb-rotation tracks and 21 keyframes per track.
- Clicked **Play** and observed the timeline advance while the figure remained rendered and its limbs changed pose; paused playback and reloaded the page. The character and animation were restored from local autosave. Browser console showed no JavaScript errors; two `ERR_NETWORK_CHANGED` resource messages were recorded during an earlier rebuild/reload, not during the final playback check.
- `npm test` passed 23 core, 4 Web, and 7 CLI tests. `npm run build` completed for core, Web, and CLI; Web emitted the existing large-chunk advisory (827.06 kB minified). `npm run lint --workspace=lego-studio-web` passed.
- This verifies only the Web minifigure creation/playback/autosave path. It does not establish desktop playback, `.lego` file export/import, cross-interface project compatibility, or full end-to-end acceptance.

## CLI minifigure project smoke test (not full acceptance)

- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300.
- `npm test` passed after adding `brick add`, `character create`, and `character list`. The CLI test initializes a `.lego` project, places a library brick, creates a minifigure and looping walk cycle through the shared core, reads them back through CLI `inspect`, evaluates frame 6, lists the character, and validates the project. Non-finite brick coordinates are rejected with exit code 4.
- Verified result: one 2×4 brick; one nine-bone minifigure rig; one looping 120-frame animation with four tracks and 21 keyframes per track; frame-6 left-leg rotation evaluates to `[0.45, 0, 0]`. Project inspection preserved the brick, character, and clip data, and validation passed.
- The CLI video test now creates a minifigure, encodes a six-frame H.264/YUV420p MP4, verifies its stream and dimensions with `ffprobe`, and confirms via `ffmpeg -f framemd5` that the output contains distinct frames. This is a basic flat-color software preview; it does not verify a full-fidelity 3D render, Web/Desktop render parity, or manual playback in a media player.
- A separate 48-frame sample project/video was generated locally at `beta3-scene-preview.lego` and `beta3-scene-preview.mp4` in the session artifacts. `ffprobe` reported H.264, 1280×720, YUV420p, 48 frames, and 2.0 seconds; FFmpeg frame hashes found 47 distinct frames. The extracted first frame visibly contains the red brick and minifigure. MP4 SHA-256: `0981CCB20974BCA1429C27FA8BD242AFF6F6C9129D951EC29C53C654AF8185F4`. This is an inspected software animatic, not the required full-fidelity final render.
- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300. Opened the CLI-generated `beta3-scene-preview.lego` through the Web editor's **Open project** flow in a local Vite session. The imported scene showed its `Builder` character, looping `Walk` clip, and 2×4 brick; browser reported zero errors. This verifies CLI-to-Web project loading for this sample, not the full cross-platform acceptance matrix.
- Temporary PPM frames are now created in a unique OS temp directory and removed after FFmpeg returns; the CLI regression test verifies there are no newly leaked render temp directories after export.
- CLI persistence and shared-core animation evaluation passed; the sample was subsequently opened in the Web UI as recorded above. Desktop UI opening and platform-specific standalone binary execution remain unverified.

## Local development install observation (not a Beta.3 acceptance pass)

- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300.
- The locally built NSIS `0.1.0` installer reported successful installation, and the installed editor opened to its initial workspace. Installer SHA-256: `4E0CF48AEDF2880EA2A7DBBAE981B97A737D1BF4C3F36A5B020E422B22335315`. Installed executable SHA-256: `F77B43386B3BEEF596518DA4215964E793713CAD85BBF942B590E83CB814F459`.
- A separate MSI attempt remained at 0% with no status text; its target directory was absent afterward. This is a failed MSI install attempt, not a pass.
- These packages predate the desktop version alignment to `0.1.0-beta.3`, so this does not verify a Beta.3 artifact. Project editing, save/reopen, rendering, uninstall, and reinstall were not completed. Evidence is the installer/editor UI observations and file hashes recorded in the associated Copilot session; no screenshot file was retained.

## Functional acceptance

- [ ] Create, save, close, reopen, and continue a `.lego` project in Web.
- [ ] Build a scene with LEGO bricks and a minifigure.
- [ ] Add and play character keyframes.
- [ ] Configure camera, lights, and materials.
- [ ] Export a playable MP4 with FFmpeg and inspect it with a media probe/player.
- [ ] Verify configured remote AI, streaming/cancellation, and offline behavior without credentials.
- [ ] Connect an MCP client and exercise project and scene tools.
- [ ] Enforce OS-level plugin isolation on Windows, Linux, and macOS and verify filesystem, network, process, and resource restrictions with malicious plugins on each OS. Node-only restrictions do not pass this gate.
- [ ] Recover a project after an interrupted save and continue editing.
- [ ] Open the same saved project in Web, Desktop, and standalone CLI without data loss.
- [ ] Install, start, edit, render, uninstall, and clean-reinstall each package listed above.

For each completed item, retain the exact command or interaction steps, host and OS version, artifact SHA-256, result, and relevant logs/screenshots. Do not mark the release variables `BETA3_MANUAL_ACCEPTANCE_VERIFIED` or `BETA3_OS_SANDBOX_VERIFIED` true while any required row or functional item remains unverified.
