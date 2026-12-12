# Security

Report vulnerabilities privately to the repository maintainer. Do not open public issue reports for unresolved security vulnerabilities.

## Project files and AI

`.lego` data is parsed and validated as JSON; project files are not evaluated as code. Keep project files from untrusted sources out of application-controlled directories until inspected.

When remote AI is configured, LEGO Studio sends the current project and prompt to the configured endpoint. HTTPS is required except for localhost. API keys are read from `LEGO_STUDIO_AI_API_KEY` and are not written to projects or configuration files by LEGO Studio. Use a trusted endpoint and a system secret store to populate the environment.

## Plugin runtime

Plugins run in a separate Node.js process. On Node.js 25+, the worker is started with Node's permission model and only read access to its own plugin directory. Network APIs, filesystem writes, child processes, worker threads, inherited environment secrets, and native addons are not granted. The worker has a 128 MB V8 heap limit, bounded command input/output, command timeouts, and a startup timeout. Startup fails closed if the permission runtime cannot start.

**This is process-level defense-in-depth, not an OS-level sandbox or a complete security boundary.** Node's permission model is not designed to contain a determined attacker exploiting the runtime or a native dependency. The plugin can read every file in its own directory, and application commands intentionally expose their declared functionality. Do not install untrusted plugins or store secrets in plugin directories. The `trusted` manifest property is informational and does not change isolation.

Plugin permissions in a manifest are declarations; they do not grant operating-system capabilities. An application must explicitly grant each requested permission before starting the worker.

## MCP and local files

The MCP server is a local stdio process. Only connect trusted MCP clients and grant access to project paths you intend the client to modify. Project updates validate serialized data before writing, but the current server accepts caller-supplied paths and is not an OS filesystem sandbox.

## Scope and limits

- The plugin worker does not provide OS-enforced CPU scheduling, filesystem ACLs, AppContainer, Linux namespaces/seccomp, or macOS Seatbelt profiles.
- Rendering invokes the external FFmpeg executable; only process trusted projects and audio inputs.
- No remote AI provider credentials or real-provider calls are required for normal editor and CLI operation.
