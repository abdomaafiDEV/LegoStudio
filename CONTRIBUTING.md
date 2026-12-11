# Contributing

## Development

```powershell
npm install
npm run build --workspace=@lego-studio/core
npm run test --workspace=@lego-studio/core
npm run test --workspace=lego-studio-web
npm run test --workspace=lego-studio-cli
npm run test --workspace=@lego-studio/mcp
```

Keep `.lego` changes backward compatible. Add migration coverage for every schema change. Do not execute or commit secrets, credentials, or proprietary assets. Pull requests must pass the GitHub Beta QA workflow.
