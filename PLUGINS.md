# Plugins

The shared core currently exposes a restricted-process plugin loader. It is an API foundation, not a GUI marketplace or a built-in plugin installer.

## Manifest

Each plugin directory contains `manifest.json` and the declared JavaScript entry file:

```json
{
  "id": "vendor.plugin",
  "name": "Plugin Name",
  "version": "1.0.0",
  "apiVersion": "1",
  "permissions": ["scene.read"],
  "entry": "index.js",
  "trusted": false
}
```

The entry must be a simple filename in the plugin directory. The host checks the manifest, verifies requested permissions against host-granted permissions, and starts the plugin in a separate Node.js process. The worker exposes `context.permissions` and `context.registerCommand(name, handler)`. Registered commands are invoked through JSON messages; they do not receive project paths or host objects unless a host explicitly passes that data.

Use the shared core API to load a plugin:

```ts
const runtime = await loadPlugin(pluginDirectory, ['scene.read'])
const result = await runtime.commands.get('vendor.command')?.({ selection: ['brick-1'] })
await runtime.deactivate()
```

Handlers must accept JSON-compatible input and return JSON-compatible output. `deactivate()` should release plugin resources promptly.

## Restrictions and trust

Plugin execution requires Node.js 25 or newer. The worker has read access only to its plugin directory, no filesystem writes, no child process or worker-thread capability, no inherited application environment secrets, no network permission, a 128 MB V8 heap limit, and bounded request/response sizes and execution timeouts. The global `fetch` and `WebSocket` entry points are also disabled.

This is **not an OS-level sandbox**. Node's permission model is defense-in-depth and does not guarantee containment against runtime vulnerabilities or a deliberately hostile plugin. There is no separate per-OS broker, AppContainer, Linux namespace/seccomp profile, or macOS Seatbelt profile. Treat plugin code as executable code from its author; only install plugins you trust. See [Security](SECURITY.md).

The manifest `trusted` field is informational. A plugin permission declaration does not itself grant access: the host must explicitly provide each permission before startup.
