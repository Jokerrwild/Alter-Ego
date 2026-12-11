# Agent Zero — Project Work Log

This document serves as the chronological, **append-only** audit and work log of all actions taken for the Agent Zero project.

## Audit Policy

- **Append-only:** Entries are added chronologically and must **never** be deleted.
- **Corrections:** If an error is discovered in an existing entry, strike through (`~~...~~`) the erroneous text in place and append a **new entry** documenting the correction.

## Entry Format

Each entry follows this structure:
- **Date/Time**
- **Title**
- **Description**
- **Detailed actions taken**
- **Amplifying notes** *(if needed)*

---

## 2026-12-10 18:27:49 -05:00

- **Title:** Clone Agent Zero Repository into Project Workspace
- **Description:** Cloned the official `agent0ai/agent-zero` repository into the local workspace folder `a:\AI-Projects\Agent-Zero`.
- **Detailed actions taken:**
  1. Verified that `a:\AI-Projects\Agent-Zero` was empty.
  2. Executed `git clone https://github.com/agent0ai/agent-zero.git .` directly into the workspace root (3,368 files checked out).
  3. Checked repository status with `git status -sb`.
- **Amplifying notes:** `git status` reported a `dubious ownership` warning on `A:/AI-Projects/Agent-Zero` due to Windows directory ownership SID mismatch. If `git` commands are blocked locally, run `git config --global --add safe.directory A:/AI-Projects/Agent-Zero`.

---

## 2026-12-10 18:29:03 -05:00

- **Title:** Full Codebase & Architecture Review
- **Description:** Performed a comprehensive review of the Agent Zero codebase, documentation, and DOX contracts across all subsystems.
- **Detailed actions taken:**
  1. Read `README.md` and `AGENTS.md` to establish project overview, setup options, and repository-wide engineering contracts.
  2. Reviewed core runtime modules: `agent.py`, `initialize.py`, `models.py`, `run_ui.py`, `preload.py`, and `prepare.py`.
  3. Reviewed agent capabilities and lifecycle subsystems across `tools/`, `extensions/`, `helpers/`, `prompts/`, `agents/`, `skills/`, and `knowledge/`.
  4. Reviewed HTTP/Socket.IO APIs (`api/`), Alpine.js frontend (`webui/`), bundled vs. user plugin architecture (`plugins/` vs. `usr/plugins/`), Docker deployment (`docker/`, `DockerfileLocal`), and the `pytest`/Node.js test suite (`pytest.ini`, `conftest.py`, `tests/`).
- **Amplifying notes:** Noted that `https://www.agent-zero.ai/` is the official Agent Zero website reference alongside the local repository.

---

## 2026-12-10 18:33:55 -05:00

- **Title:** Initialize Project Work Log
- **Description:** Created `WORKLOG.md` at the project root to track all project actions using the standardized entry format.
- **Detailed actions taken:**
  1. Created `a:\AI-Projects\Agent-Zero\WORKLOG.md` with the defined entry template (`Date/Time`, `Title`, `Description`, `Detailed actions taken`, `Amplifying notes`).
  2. Backfilled entries for the initial repository clone and full codebase review from this session.
- **Amplifying notes:** None.

---

## 2026-12-10 18:34:44 -05:00

- **Title:** Establish Append-Only Audit Policy for Work Log
- **Description:** Codified the immutable, append-only audit rules governing `WORKLOG.md`.
- **Detailed actions taken:**
  1. Added the **Audit Policy** section to `WORKLOG.md` specifying that entries are strictly append-only and never deleted.
  2. Documented the correction procedure: strike through (`~~...~~`) erroneous text in place and append a new entry with the correction.
- **Amplifying notes:** `WORKLOG.md` serves as the project's formal audit trail for all actions taken.

---

## 2026-12-10 18:36:06 -05:00

- **Title:** Create Project Operating Instructions (`AGENT.md`)
- **Description:** Created `AGENT.md` in the project root to define detailed operating procedures, DOX compliance, audit logging rules, and the requirement to thoroughly explain every action for learning Agent Zero.
- **Detailed actions taken:**
  1. Created `a:\AI-Projects\Agent-Zero\AGENT.md` as a dedicated instruction file (distinct from Agent Zero's native `AGENTS.md` DOX root).
  2. Documented core operating principles: obeying `AGENTS.md` DOX contracts and permissions, preferring `usr/` for custom extensions/plugins, maintaining `WORKLOG.md` as a strict append-only audit log, and providing thorough architectural explanations for every action.
  3. Documented the standard 5-step task workflow (Locate & Read Contracts -> Plan & Explain -> Implement Cleanly -> Verify -> Log & Teach).
- **Amplifying notes:** Both `AGENT.md` and `WORKLOG.md` are local project governance files; keep in mind they sit alongside upstream tracked files in `a:\AI-Projects\Agent-Zero` if pulling future upstream updates.

---

## 2026-12-10 18:37:07 -05:00

- **Title:** Separate Upstream Repository into `agent-zero/` Subfolder
- **Description:** Reorganized `a:\AI-Projects\Agent-Zero` so project-created governance files remain at the root while the cloned upstream Agent Zero repository lives in its own dedicated `agent-zero/` directory.
- **Detailed actions taken:**
  1. Created `a:\AI-Projects\Agent-Zero\agent-zero\`.
  2. Moved all upstream repository files and hidden directories (including `.git`, `.github`, `.gitignore`, `AGENTS.md`, `agent.py`, etc.) into `a:\AI-Projects\Agent-Zero\agent-zero\`, leaving only `AGENT.md`, `WORKLOG.md`, and `agent-zero\` at the workspace root.
  3. Verified `.git`, `AGENTS.md`, and `agent.py` exist inside `a:\AI-Projects\Agent-Zero\agent-zero\`.
  4. Updated `AGENT.md` with a **Workspace Layout** section and updated all repository-relative paths to point into `agent-zero/`.
- **Amplifying notes:** Separating `AGENT.md` and `WORKLOG.md` from `agent-zero/` keeps the upstream git working tree completely clean so `git pull`, `git status`, and upstream updates will not conflict with project governance files. Note that if `git` reports `dubious ownership` inside the moved folder, use `git config --global --add safe.directory A:/AI-Projects/Agent-Zero/agent-zero`.

---

## 2026-12-10 18:40:20 -05:00

- **Title:** Create Obsidian Vault for Project Notes
- **Description:** Created the `vault/` Obsidian vault at the project root with starter folders, initial Agent Zero architecture/plugin notes, and portable Markdown link settings, and updated `AGENT.md`.
- **Detailed actions taken:**
  1. Created `a:\AI-Projects\Agent-Zero\vault\.obsidian\app.json` with `"useMarkdownLinks": true` and `"attachmentFolderPath": "99-Attachments"`.
  2. Created starter structure and notes: `00-Index/Home.md`, `01-Architecture/Core-Runtime-and-Loop.md`, `02-Plugins-and-Tools/Overview.md`, `03-Experiments/README.md`, and `04-References/Official-Links.md`.
  3. Updated `AGENT.md` **Workspace Layout** to document `vault/`.
- **Amplifying notes:** Open `a:\AI-Projects\Agent-Zero\vault` in Obsidian via **Open folder as vault**. Standard Markdown links are enabled so notes stay portable outside Obsidian.

---

## 2026-12-10 18:50:46 -05:00

- **Title:** ~~Draft Mac-Ready Jarvis Architectural Plan~~
- **Description:** ~~Created an initial architectural plan in the Obsidian vault for building a Mac-ready Jarvis agentic AI using Agent Zero as the backend, along with clarifying questions to refine the design.~~
- **Detailed actions taken:**
  1. ~~Created `a:\AI-Projects\Agent-Zero\vault\01-Architecture\Jarvis-Mac-Ready-Architecture-Plan.md` covering the backend runtime, `usr/plugins/jarvis_bridge/` integration layer, `/ws` + HTTP transport, `a0` CLI macOS host bridge, `usr/agents/jarvis/` profile, memory/knowledge growth, and proactive scheduling.~~
  2. Formulated 6 targeted refinement questions covering frontend form factor, backend hosting, voice pipeline, LLM strategy, macOS host access scope, and proactive channels.
- **Amplifying notes:** Plan is marked as Draft pending the user's answers to the refinement questions.

---

## 2026-12-10 18:56:56 -05:00

- **Title:** Correct Agent Name (MacReady) & Update Architectural Plan for Windows 11 Pro + Electron
- **Description:** Corrected the prior draft where "Mac-Ready" was misinterpreted as macOS. **MacReady** is the name of the Jarvis-style agentic AI, running primarily on Windows 11 Pro with an Electron desktop frontend (spherical audio visualizer), portable Docker backend, LM Studio / Ollama local models, and STT/TTS voice pipeline.
- **Detailed actions taken:**
  1. Struck through the macOS-related error in the `2026-12-10 18:50:46 -05:00` work log entry per the append-only audit policy.
  2. Created `a:\AI-Projects\Agent-Zero\vault\01-Architecture\MacReady-Architecture-Plan.md` with the corrected architecture (`macready_bridge` plugin, `usr/agents/macready/`, Electron + WebGL/Web Audio spherical visualizer, Docker + `host.docker.internal` for LM Studio/Ollama, STT/TTS).
  3. Linked `MacReady-Architecture-Plan.md` in `vault/00-Index/Home.md` and removed the superseded `Jarvis-Mac-Ready-Architecture-Plan.md` draft.
- **Amplifying notes:** Pending final answers on Docker Desktop readiness, STT/TTS host vs. container placement, Electron folder location, and Windows `a0` CLI host access scope.

---

## 2026-12-10 18:58:45 -05:00

- **Title:** Lock MacReady Architectural Decisions & Phased Roadmap
- **Description:** Finalized the architectural plan in `MacReady-Architecture-Plan.md` with all user decisions locked in and a 5-phase implementation roadmap defined.
- **Detailed actions taken:**
  1. Updated `a:\AI-Projects\Agent-Zero\vault\01-Architecture\MacReady-Architecture-Plan.md` status to **Locked & Ready for Implementation**.
  2. Recorded locked stack: Windows 11 Pro Docker Desktop backend, Whisper STT + Kokoro TTS, Electron app at `macready-ui/` with host machine access + `a0` CLI (`_a0_connector`) backend host bridge, and LM Studio / Ollama local models.
  3. Added the 5-phase implementation roadmap (Backend & Local LLMs -> Persona & Host Bridge -> `macready_bridge` Plugin -> Electron Spherical Visualizer -> E2E & Portability Verification).
- **Amplifying notes:** Ready to begin Phase 1 upon user confirmation.

---

## 2026-12-10 19:01:37 -05:00

- **Title:** Exhaustive Host Machine System Analysis (Windows 11 Pro)
- **Description:** Performed a full hardware, Docker/WSL2, local AI server (Lemonade Server & Ollama), port, and developer-runtime analysis of the Windows 11 Pro host and documented it in `vault/04-References/Host-Environment-Analysis.md`.
- **Detailed actions taken:**
  1. Inspected OS, CPU, RAM, GPU, and storage volumes (`Windows 11 Pro Build 26300`, `AMD Ryzen AI 9 HX 470 w/ Radeon 890M`, `71.65 GB RAM`, `1.01 TB` free on `A:\`).
  2. Inspected Docker Desktop (`29.10.1`, WSL2 v2, 16 CPUs, ~31.35 GB RAM) and discovered an existing `agent-zero` container (`agent0ai/agent-zero:latest`, `Exited (0)`, port `5050->80`, `/a0/usr` bound to `A:\AI-Workstation\Agent-Zero`).
  3. Inspected Lemonade Server (`2026.50.10` on port `13305`, WS `9000`) serving `Gemma-4-E4B-it-GGUF` (GPU) and `kokoro-v1` TTS (`koko.exe` on `127.0.0.1:8001`).
  4. Inspected Ollama (`0.40.21` on port `11434`) and cataloged 46 available models (including `gemma4:*`, `embeddinggemma`, `qwen3.5:*`, `qwen2.5-coder`, `devstral`, `gpt-oss:20b`).
  5. Checked developer runtimes (`git 2.56.1`, `uv 0.13.14` with Python 3.13/3.11, `winget v1.30.320`) and identified that `node`/`npm` is not yet installed on the host for the Electron frontend.
- **Amplifying notes:** Key architectural insight: Lemonade Server is already running `kokoro-v1` TTS (`127.0.0.1:8001`) and `Gemma-4-E4B-it-GGUF` (`13305`) on the host, and `agent-zero` already has a prior container/bind mount at `A:\AI-Workstation\Agent-Zero` on port `5050` that we should decide whether to reuse or keep separate.

---

## 2026-12-10 19:04:42 -05:00

- **Title:** Build Fresh `macready-backend` Docker Container & Lock Lemonade Server
- **Description:** Created `docker-compose.yml` for an isolated `macready-backend` container (port `5080`, `./macready-usr:/a0/usr`), verified Lemonade Server's OpenAI-compatible `/api/v1/models` endpoint, and built/started the container from `agent-zero/DockerfileLocal`.
- **Detailed actions taken:**
  1. Verified Lemonade Server (`http://127.0.0.1:13305/api/v1/models`) has downloaded models for all roles: `Gemma-4-12B-it-GGUF` / `Gemma-4-E4B-it-GGUF` (chat/vision/tool-calling), `LFM2.5-1.2B-Instruct-GGUF` / `Qwen3-4B-Instruct-2507-NPU` (utility), `embeddinggemma-300m-GGUF` (embeddings), `Whisper-Large-v3-Turbo` (STT), and `kokoro-v1` (TTS).
  2. Created `a:\AI-Projects\Agent-Zero\docker-compose.yml` (`macready-backend` on `127.0.0.1:5080:80`, `./macready-usr:/a0/usr`, `host.docker.internal:host-gateway`, `nofile=65535`) and updated `AGENT.md` Workspace Layout.
  3. Built `macready-agent-zero:local` from `agent-zero/DockerfileLocal` and started `macready-backend`.
  4. Verified container-to-host Lemonade connectivity (`Lemonade HTTP=200` from inside `macready-backend`).
- **Amplifying notes:** Keeps `macready-backend` completely isolated from the existing `agent-zero` test container (`5050`, `A:\AI-Workstation\Agent-Zero`).

---

## 2026-12-10 19:18:14 -05:00

- **Title:** Review `desktop-audio-visualizer` for MacReady Frontend Reuse
- **Description:** Reviewed `A:\AI-Projects\desktop-audio-visualizer` and confirmed it is an Electron (`^43.1.1`) WebGL spherical audio visualizer that can serve directly as the foundation for `macready-ui/`.
- **Detailed actions taken:**
  1. Inspected `package.json`, `main.js`, `preload.js`, and `index.html` in `A:\AI-Projects\desktop-audio-visualizer`.
  2. Verified it already implements a transparent, frameless WebGL spherical shader (`canvas.getContext('webgl', { alpha: true })`), Web Audio `AnalyserNode` pipeline, system tray (`tray.png`), Windows stacking (`SetBottom.exe`), and `config.json` persistence.
  3. Identified required adaptations for MacReady: switch primary audio input/output from system loopback to mic capture (STT) + Kokoro TTS playback, map Agent Zero `/ws` states (Idle / Listening / Thinking / Speaking) to sphere shader uniforms, add a toggleable HUD/chat drawer, and update CSP/IPC for `127.0.0.1:5080` and `127.0.0.1:13305`.
- **Amplifying notes:** Recommends copying/forking into `a:\AI-Projects\Agent-Zero\macready-ui\` rather than modifying `A:\AI-Projects\desktop-audio-visualizer` in place.

---

## 2026-12-10 19:21:26 -05:00

- **Title:** Verify `macready-backend` & Configure Lemonade Server Models
- **Description:** Verified `macready-backend` HTTP health on `127.0.0.1:5080`, tested live LiteLLM completion against Lemonade Server (`host.docker.internal:13305/api/v1`), and configured `_model_config` presets in `macready-usr/` for Lemonade Server.
- **Detailed actions taken:**
  1. Verified `curl.exe -s -i http://127.0.0.1:5080/api/health` returned `HTTP/1.1 200 OK`.
  2. Verified `litellm.completion` from inside `macready-backend` to `openai/Gemma-4-E4B-it-GGUF` at `http://host.docker.internal:13305/api/v1` returned `OK`.
  3. Created `a:\AI-Projects\Agent-Zero\macready-usr\plugins\_model_config\presets.yaml` and `config.json` with two presets:
     - `Default`: Chat `Gemma-4-12B-it-GGUF` (32k ctx, vision, tool-calling), Utility `LFM2.5-1.2B-Instruct-GGUF`, Embedding `embeddinggemma-300m-GGUF`.
     - `MacReady Fast`: Chat `Gemma-4-E4B-it-GGUF`, Utility `LFM2.5-1.2B-Instruct-GGUF`, Embedding `embeddinggemma-300m-GGUF`.
  4. Verified `plugins._model_config.helpers.model_config.get_config()` inside `macready-backend` resolved all three model slots to Lemonade Server and restarted `run_ui` via `supervisorctl`.
- **Amplifying notes:** Phase 1 is complete; ready to discuss `macready-ui/` frontend integration.

---

## 2026-12-10 19:27:13 -05:00

- **Title:** Copy `desktop-audio-visualizer` Base Files into `macready-ui/`
- **Description:** Copied the necessary core files and `node_modules` (Electron `43.1.1`) from `A:\AI-Projects\desktop-audio-visualizer` into `a:\AI-Projects\Agent-Zero\macready-ui\` as the starting base for MacReady's frontend, leaving the original folder untouched.
- **Detailed actions taken:**
  1. Created `a:\AI-Projects\Agent-Zero\macready-ui\`.
  2. Copied `package.json`, `package-lock.json`, `main.js`, `preload.js`, `index.html`, `tray.png`, `SetBottom.exe`, `SetBottom.cs`, and `node_modules/` from `A:\AI-Projects\desktop-audio-visualizer`.
  3. Updated `AGENT.md` Workspace Layout to include `macready-ui/`.
- **Amplifying notes:** Excluded `dist/`, log files, `volume.json`, and Windhawk/build scripts. No code modifications made yet; awaiting user instruction for the next step.

---

## 2026-12-10 19:29:03 -05:00

- **Title:** Section 1 Complete — Build & Verify `macready_bridge` Plugin & Optimize Lemonade Presets
- **Description:** Built and verified the user-space `macready_bridge` plugin inside `macready-usr/plugins/macready_bridge/` with four endpoints (`health`, `chat`, `status`, `control`), and tuned `presets.yaml` to eliminate LLM swapping on Lemonade Server.
- **Detailed actions taken:**
  1. Created `macready-usr/plugins/macready_bridge/plugin.yaml`, `.toggle-1`, `helpers/auth.py` (optional `MACREADY_BRIDGE_TOKEN` check for VPS portability), and four `ApiHandler` modules: `api/health.py`, `api/chat.py`, `api/status.py`, and `api/control.py`.
  2. Fixed `api/status.py` to unpack `context.log.output(start=log_from).items` (`LogOutput.items`).
  3. Updated `macready-usr/plugins/_model_config/presets.yaml` so `utility` matches `chat` (`Gemma-4-12B-it-GGUF` in `Default`, `Gemma-4-E4B-it-GGUF` in `MacReady Fast`), preventing Lemonade Server (`Max Models/Type = 1`) from evicting and reloading LLMs on memory/utility calls.
  4. Restarted `run_ui` and verified all 4 endpoints live against `http://127.0.0.1:5080/api/plugins/macready_bridge/{health,chat,status,control}`.
- **Amplifying notes:** Stopping here for Section 1 report; awaiting user approval to begin Section 2 (Electron Main & IPC Bridge).

---

## 2026-12-10 19:43:09 -05:00

- **Title:** Sync Obsidian Vault for Recovery & Codify Vault Sync Rule in `AGENT.md`
- **Description:** Brought the Obsidian `vault/` fully up to date with all Phase 1 and Section 1 architecture, configuration, endpoints, and resume instructions, and added a mandatory Vault Recovery Sync rule to `AGENT.md`.
- **Detailed actions taken:**
  1. Created `a:\AI-Projects\Agent-Zero\vault\02-Plugins-and-Tools\MacReady-Bridge-and-Models.md` documenting `docker-compose.yml`, Lemonade Server `presets.yaml` (`Max Models/Type = 1` finding), all 4 `macready_bridge` endpoints, `macready-ui/` fork status, and the exact Section 2–5 resume plan.
  2. Updated `a:\AI-Projects\Agent-Zero\vault\00-Index\Home.md` to link `MacReady-Bridge-and-Models.md` and `Host-Environment-Analysis.md`.
  3. Added Section 4 (**Mandatory Vault Recovery Sync**) to `AGENT.md` so every future milestone is automatically captured in `vault/`.
- **Amplifying notes:** Both `vault/` and `WORKLOG.md` are now fully synchronized for clean recovery when resuming.

---

## 2026-12-11 09:23:49 -05:00

- **Title:** Section 2 Complete — Electron Main Process, Mute/Hotkey Controls & Preload IPC Bridge
- **Description:** Ported `macready-ui/`'s Electron main process, preload bridge, package metadata, and launcher to MacReady, and verified every Agent Zero and Lemonade Server link end-to-end via `--selftest`.
- **Detailed actions taken:**
  1. Verified Lemonade Server's OpenAI-compatible speech endpoints live: `POST /api/v1/audio/speech` (`kokoro-v1` on CPU, returned 331,244-byte WAV) and `POST /api/v1/audio/transcriptions` (`Whisper-Large-v3-Turbo` on NPU, round-tripped the WAV accurately), with all 4 model types (`llm`, `embedding`, `tts`, `transcription`) resident simultaneously.
  2. Updated `macready-ui/package.json` and `package-lock.json` to `macready-ui` v0.1.0 (`productName: "MacReady"`) and created `macready-ui/MacReady.bat` (supports normal launch, `--debug`, and `--selftest` using the bundled Electron `43.1.1` binary).
  3. Updated `macready-ui/main.js` with isolated `%APPDATA%\MacReady` `userData` path, authoritative always-listening `micMuted` state (`startMuted: false`), tray menu controls (`Mute Microphone`, `Stop MacReady`, `New Conversation`), global hotkey (`CommandOrControl+Alt+M`), main-process HTTP proxies for `macready_bridge` and Lemonade Server, IPC handlers, and `--selftest` runner.
  4. Updated `macready-ui/preload.js` to preserve `window.visualizerAPI` and expose `window.macreadyAPI` (`getState`, `setMuted`, `toggleMuted`, `onMuteChanged`, `health`, `chat`, `status`, `control`, `stop`, `newConversation`, `onStopRequested`, `onConversationReset`, `transcribe`, `speak`).
  5. Syntax-checked `main.js` and `preload.js` (`exit=0` under Electron Node `24.18.0`) and ran `--selftest`: all 7 live checks passed (`exit=0`).
  6. Updated `vault/02-Plugins-and-Tools/MacReady-Bridge-and-Models.md` with Section 2 details for recovery.
- **Amplifying notes:** Stopping here for Section 2 report; awaiting user approval to begin Section 3 (Two-Way Voice Pipeline in `index.html`).

---

## 2026-12-11 09:32:30 -05:00

- **Title:** Initialize Project Git Repo & Push to `Alter-Ego.git`
- **Description:** Initialized a dedicated Git repository at `a:\AI-Projects\Agent-Zero`, added `.gitignore` to exclude upstream `agent-zero/`, `node_modules/`, and runtime secrets/state, and force-pushed a clean initial commit to `https://github.com/Jokerrwild/Alter-Ego.git` (emptying prior contents on `main`).
- **Detailed actions taken:**
  1. Verified `https://github.com/Jokerrwild/Alter-Ego.git` had a single branch (`refs/heads/main`).
  2. Created root `.gitignore` excluding `agent-zero/`, `macready-ui/node_modules/`, `macready-usr/.env`, runtime data directories, `__pycache__/`, and volatile Obsidian workspace files while tracking `AGENT.md`, `WORKLOG.md`, `docker-compose.yml`, `vault/`, `macready-ui/` source files, and `macready-usr/plugins/{macready_bridge,_model_config}/`.
  3. Initialized Git on branch `main`, added `origin` (`https://github.com/Jokerrwild/Alter-Ego.git`), verified staged files, committed, and force-pushed to `origin/main`.
- **Amplifying notes:** Upstream `agent-zero/` remains untouched on its own `agent0ai/agent-zero` remote.
