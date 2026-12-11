# Plugins, Tools, and Skills Overview

## Core Tools vs. Plugin Tools

- **Core Tools (`agent-zero/tools/`):** `ResponseTool`, `Delegation` (`call_subordinate`), `ParallelTool`, `SkillsTool`, `VisionLoad`, `DocumentQueryTool`, `Unknown`.
- **Bundled Plugins (`agent-zero/plugins/_*/`):** 48 system plugins (code execution, browser, desktop, memory, scheduler, search, text editor, email, Telegram, WhatsApp, etc.).
- **Custom Plugins (`agent-zero/usr/plugins/`):** User/community plugins live here and take priority over bundled plugins on ID conflict (`helpers/plugins.py` -> `get_plugin_roots()`).

## Plugin Anatomy

- `plugin.yaml` (`PluginMetadata`) — required manifest
- `default_config.yaml` — default settings
- `.toggle-1` / `.toggle-0` — enable/disable state
- Optional directories: `api/`, `tools/`, `prompts/`, `skills/`, `extensions/`, `webui/`, `agents/`
