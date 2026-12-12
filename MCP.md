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
- `save_project`
- `remove_brick`
- `move_object`
- `set_material`
- `create_animation`
- `validate_animation`
- `ai_assist`
- `render_video`
- `create_character`
- `set_camera`
- `set_light`
- `add_keyframe`

Messages use MCP-style `initialize`, `tools/list`, `tools/call`, and `ping` methods.

`ai_assist` uses offline scene templates by default. To use the optional OpenAI-compatible provider, set `LEGO_STUDIO_AI_BASE_URL`, `LEGO_STUDIO_AI_MODEL`, and optionally `LEGO_STUDIO_AI_API_KEY` in the server process environment before launching it. The project and prompt are sent to that endpoint; credentials are not stored in `.lego` files. See [Security](SECURITY.md).
