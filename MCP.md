# MCP Server

LEGO Studio includes a JSON-RPC 2.0 MCP-compatible stdio server.

```powershell
npm run build --workspace=@lego-studio/mcp
node mcp/dist/server.js
```

## Tools

- `create_project`
- `open_project`
- `inspect_scene`
- `add_brick`
- `validate_scene`

Messages use MCP-style `initialize`, `tools/list`, `tools/call`, and `ping` methods.
