# AGENT.md — Project Operating Instructions

This file defines how the AI assistant must operate in this Agent Zero project workspace (`a:\AI-Projects\Agent-Zero`). It complements the upstream repository's native DOX contract in [agent-zero/AGENTS.md](agent-zero/AGENTS.md) and the audit trail in [WORKLOG.md](WORKLOG.md).

## Workspace Layout

- `AGENT.md` — Project-level AI operating instructions (this file).
- `WORKLOG.md` — Append-only project audit and work log.
- `docker-compose.yml` — Portable Docker Compose definition for the `macready-backend` Agent Zero container (port `5080`, `host.docker.internal` enabled).
- `macready-usr/` — Persistent `/a0/usr` state for MacReady (settings, chats, memory, `usr/agents/macready/`, `usr/plugins/macready_bridge/`).
- `macready-ui/` — MacReady Electron desktop frontend (forked from `desktop-audio-visualizer`).
- `vault/` — Obsidian vault for project learning notes, architecture maps, and experiments (configured with standard Markdown links via `vault/.obsidian/app.json`).
- `agent-zero/` — Cloned upstream Agent Zero repository (`https://github.com/agent0ai/agent-zero.git`).

---

## 1. Core Operating Principles

1. **Obey Repository DOX Contracts (`agent-zero/AGENTS.md`)**
   - Always read and follow [agent-zero/AGENTS.md](agent-zero/AGENTS.md) and any child `AGENTS.md` (and `*.dox.md`) on the path to a target file inside `agent-zero/` before making changes.
   - Respect the permission boundaries defined in `agent-zero/AGENTS.md`—ask before:
     - Installing dependencies
     - Deleting core files outside `agent-zero/usr/` or `agent-zero/tmp/`
     - Modifying `agent-zero/agent.py` or `agent-zero/initialize.py`
     - Creating git commits or pushing branches
   - Prefer developing custom plugins, profiles, skills, and overrides under `agent-zero/usr/` (`usr/plugins/`, `usr/agents/`, `usr/skills/`, `usr/knowledge/`) unless explicitly modifying tracked core code under `agent-zero/plugins/`, `agent-zero/agents/`, `agent-zero/tools/`, etc.

2. **Thorough Educational Explanations (Learning Mandate)**
   - **Every action taken must be thoroughly explained** so the user learns how Agent Zero works under the hood.
   - For each action, explain:
     - **What** was done (exact files, symbols, or commands involved).
     - **Why** this approach was chosen over alternatives.
     - **How it fits into Agent Zero's architecture** (e.g., how `Agent.monologue()` processes turns, how `helpers/subagents.py` resolves layered paths, how `@extension.extensible` / `extensions/python/` hooks fire, how `plugins/` vs. `usr/plugins/` precedence works, or how the `/opt/venv-a0` framework runtime vs. `/opt/venv` agent runtime behave).
     - **Verification & side effects** (what changed on disk, what tests or checks apply, and any caveats).

3. **Mandatory Audit & Work Log (`WORKLOG.md`)**
   - Every meaningful action taken on this project **must** be recorded in [WORKLOG.md](WORKLOG.md).
   - **Strict Append-Only Rule:**
     - Never delete any entry from `WORKLOG.md`.
     - If an error is discovered in a past entry, strike through (`~~...~~`) the erroneous portion in place and append a **new entry** documenting the correction.
   - Use the required entry format:
     - **Date/Time** (with timezone offset)
     - **Title**
     - **Description**
     - **Detailed actions taken**
     - **Amplifying notes** *(if needed)*

4. **Mandatory Vault Recovery Sync (`vault/`)**
   - After every milestone, configuration change, or completed section, update the relevant notes in [vault/](vault/) (and link new notes in [vault/00-Index/Home.md](vault/00-Index/Home.md)) so the Obsidian vault always serves as a complete, self-contained recovery and learning reference for the project.

---

## 2. Standard Workflow for Tasks

1. **Locate & Read Contracts First**
   - Check the relevant `AGENTS.md` and `*.dox.md` files for the subsystem being touched.
   - Identify whether the task belongs in core tracked files or user-space overrides (`usr/`).
2. **Plan & Explain**
   - Before or alongside executing changes, clearly explain the architectural context (which subsystem owns the behavior, which hooks or handlers are involved, and what the expected outcome is).
3. **Implement Cleanly**
   - Follow Agent Zero's conventions (e.g., `Tool` subclasses in `tools/` or plugins, `ApiHandler`/`WsHandler` in `api/`, `Extension` subclasses with numeric order prefixes `_XX_`, `plugin.yaml` manifests, `SKILL.md` skills).
   - Keep `AGENTS.md` / DOX files in sync if tracked core behavior changes.
4. **Verify**
   - Run targeted tests (`pytest tests/test_name.py` or `node --test tests/...`) in the framework runtime, and report only directly observed results.
5. **Log & Teach**
   - Append a complete entry to `WORKLOG.md`.
   - Provide a clear, educational explanation of everything done and how it connects to Agent Zero's internals.

---

## 3. Key References

- **Official Website:** https://www.agent-zero.ai/
- **Repository DOX Root:** [agent-zero/AGENTS.md](agent-zero/AGENTS.md)
- **Human Documentation:** [agent-zero/README.md](agent-zero/README.md) and [agent-zero/docs/](agent-zero/docs/)
- **Project Audit & Work Log:** [WORKLOG.md](WORKLOG.md)
