# Security

Report vulnerabilities privately to the repository maintainer. Do not open public issue reports for unresolved security vulnerabilities.

LEGO Studio validates `.lego` JSON before loading and does not execute project data as code. MCP tools operate on explicit file paths and validate project data. Plugins are permission-manifested and not loaded as trusted code without review. Secrets are not embedded in project files or source control.
