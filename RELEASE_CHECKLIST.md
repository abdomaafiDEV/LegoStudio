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
- These are CI build results only. They do not establish GUI installation, hardware testing, complete CLI binary runtime testing on every target, or the end-to-end manual acceptance listed below. The release publication job was skipped because the manual acceptance and OS-plugin-isolation release gates remain unmet.

## Local Beta.3 Windows package build

- Date: 2026-12-12. Host: Windows 11 Pro x64, version 10.0.26300.
- `npm run build --workspace=lego-studio-desktop` completed successfully using desktop bundle version `0.1.0-3`, producing `LEGO Studio_0.1.0-3_x64_en-US.msi` (2.34 MiB, SHA-256 `3E84D5CBEBEA37AB165214274AA39AEA3FA62544A2651385D9946AB6F68A5327`) and `LEGO Studio_0.1.0-3_x64-setup.exe` (1.67 MiB, SHA-256 `C1AD02E6F15055F6DF28AD041D6CE429A2F3C966FF97CCC2BF442AC5854AA8C8`).
- Package generation is verified; installation and use of these exact Beta.3 packages are not. An attempt to launch the Beta.3 NSIS installer was interrupted by active user input and no install result was recorded.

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
