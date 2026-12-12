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
