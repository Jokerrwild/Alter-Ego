# Architectural Plan: MacReady (Agentic AI on Agent Zero)

**Status:** Locked & Ready for Implementation  
**Agent Name:** **MacReady**  
**Primary Host OS:** Windows 11 Pro  
**Frontend:** Electron Desktop App with Spherical Audio Visualizer  
**Backend:** Portable Docker Container (Agent Zero), deployable to Windows Docker Desktop, VPS, or any OS  
**Models:** Local LLMs via LM Studio or Ollama  
**Voice:** Speech-to-Text (STT) + Text-to-Speech (TTS)

---

## 1. High-Level System Architecture

```text
+-----------------------------------------------------------------------+
| Windows 11 Pro Host (or Portable Client Target)                       |
|                                                                       |
|  +---------------------------------+   +---------------------------+  |
|  | MacReady Electron Desktop App   |   | Local Model Servers       |  |
|  | - Spherical Audio Visualizer    |   | - LM Studio (OpenAI API)  |  |
|  |   (WebGL/Three.js + Web Audio)  |   | - Ollama (REST API)       |  |
|  | - Mic Capture -> STT            |   +-------------+-------------+  |
|  | - TTS Playback -> Sphere React  |                 ^                |
|  | - Chat / Status / Interrupt HUD |                 | host.docker.   |
|  +----------------+----------------+                 | internal       |
|                   | HTTP + Socket.IO (/ws)           |                |
+-------------------|----------------------------------|----------------+
                    v                                  |
+-----------------------------------------------------------------------+
| Portable Agent Zero Docker Container (Windows Docker / VPS / Linux)   |
|                                                                       |
|  +-----------------------------------------------------------------+  |
|  | Custom Plugin: usr/plugins/macready_bridge/                     |  |
|  | - Custom ApiHandler & WsHandler (Electron origin/auth bridge)   |  |
|  | - Voice turn lifecycle & audio/HUD event shaping                |  |
|  +-------------------------------+---------------------------------+  |
|                                  v                                    |
|  +-----------------------------------------------------------------+  |
|  | Agent Zero Core Runtime (helpers/ui_server.py, agent.py)        |  |
|  | - AgentContext & Agent.monologue() loop                         |  |
|  | - Profile: usr/agents/macready/ (persona, prompts, behavior)    |  |
|  | - models.py -> LiteLLMChatWrapper -> LM Studio / Ollama         |  |
|  +-------------------------------+---------------------------------+  |
|                                  v                                    |
|  +-----------------------------------------------------------------+  |
|  | Persistent /a0/usr State & Bundled Plugins                      |  |
|  | - _memory & usr/knowledge/ (continuous learning across chats)   |  |
|  | - _whisper_stt & _kokoro_tts (or client-side STT/TTS)           |  |
|  | - _scheduler, _browser, _desktop, _code_execution, _mcp         |  |
|  | - Optional: _a0_connector (a0 CLI on Windows 11 Pro host)       |  |
|  +-----------------------------------------------------------------+  |
+-----------------------------------------------------------------------+
```

---

## 2. Subsystem Breakdown

### A. Portable Docker Backend (`agent0ai/agent-zero`)
- **Container Portability:** Runs identically on Windows 11 Pro (Docker Desktop / WSL2), Linux, or a remote VPS. All state—settings, chats, memory, projects, custom profiles, and custom plugins—lives under `/a0/usr` (mounted via a named volume like `a0_usr` or a host directory).
- **Local Model Connectivity (`models.py`):**
  - `LiteLLMChatWrapper` and `LiteLLMEmbeddingWrapper` / `LocalSentenceTransformerWrapper` route Main, Utility, and Embedding calls.
  - From inside Docker on Windows 11 Pro, the container reaches LM Studio (default port `1234`) or Ollama (default port `11434`) via `http://host.docker.internal:<port>`.

### B. MacReady Electron Frontend & Spherical Audio Visualizer
- **Electron Architecture:**
  - **Main Process:** Manages the desktop window (frameless/HUD or standard window, tray icon, global hotkey), secure backend URL/API-key config, and optional audio/system permissions.
  - **Renderer Process:**
    - **Spherical Audio Visualizer:** WebGL / Three.js (or custom shader) 3D sphere reacting in real time to Web Audio API `AnalyserNode` frequency/amplitude data—pulsing/morphing for **Listening (mic)**, **Thinking (Agent Zero reasoning/tool steps)**, and **Speaking (TTS output)**.
    - **Real-Time Transport:** Connects to Agent Zero's Socket.IO `/ws` (`api/ws_webui.py`, `extensions/python/webui_ws_event/_10_state_sync.py`) for streaming tokens, reasoning, and tool activity, plus HTTP endpoints (`api/message_async.py`, `api/stop.py`, `api/pause.py`, `api/nudge.py`).

### C. Integration Plugin (`agent-zero/usr/plugins/macready_bridge/`)
- Built strictly in `usr/plugins/` so core `agent-zero/` remains untouched and portable across container updates.
- Provides Electron-friendly `ApiHandler` / `WsHandler` endpoints (handling origin/auth cleanly for `file://` or `app://` Electron origins) and unified voice-turn events.

### D. Voice Pipeline (STT & TTS)
- **Option 1 — Agent Zero Built-in Plugins (`_whisper_stt`, `_kokoro_tts`):** Runs STT/TTS inside the Agent Zero container (easy portability to VPS).
- **Option 2 — Host/Client-Side STT & TTS:** Runs Whisper/TTS locally on Windows 11 Pro (GPU-accelerated if available) and sends text to Agent Zero, feeding raw audio directly into Electron's `AnalyserNode` for zero-lag spherical visualization.
- **Hybrid:** Client captures audio + plays TTS stream (driving the sphere), while `_whisper_stt` / `_kokoro_tts` or a local Windows service handles synthesis/transcription.

### E. MacReady Identity, Memory & Continuous Growth
- **Agent Profile (`agent-zero/usr/agents/macready/`):** `agent.yaml` + prompt overrides (`agent.system.main.role.md`, `specifics.md`) layered via `helpers/subagents.py` (`get_paths()`).
- **Memory & Knowledge:** `_memory` plugin for long-term recall + `usr/knowledge/` for curated knowledge + `projects/` (`helpers/projects.py`) for isolated workspaces.
- **Optional Windows Host Bridge:** `a0` CLI (`_a0_connector`) on Windows 11 Pro if MacReady needs controlled access to Windows files, PowerShell, or the Windows browser.

---

## 3. Locked Decisions

1. **Docker Runtime:** Docker Desktop is already installed on Windows 11 Pro; Agent Zero will run in a portable Docker container with persistent `/a0/usr` storage.
2. **Voice Pipeline:** Uses **Whisper STT** and **Kokoro TTS** (leveraging Agent Zero's bundled `_whisper_stt` and `_kokoro_tts` plugins, with audio streamed to/from the Electron renderer).
3. **Frontend Location & Host Access:** Electron desktop app lives at `a:\AI-Projects\Agent-Zero\macready-ui\` natively on Windows 11 Pro (giving the frontend direct host access), paired with the `a0` CLI (`_a0_connector`) so the containerized Agent Zero backend can also perform approved Windows host actions.
4. **Local LLMs:** LM Studio / Ollama running on Windows 11 Pro, reached from Docker via `http://host.docker.internal:<port>`.

---

## 4. Phased Implementation Roadmap

- **Phase 1 — Portable Docker Backend & Local LLMs:** Launch the Agent Zero Docker container with persistent `usr/` volume, configure LM Studio/Ollama (`host.docker.internal`), and verify `_whisper_stt`, `_kokoro_tts`, and `_memory`.
- **Phase 2 — MacReady Persona & Windows Host Bridge:** Create `usr/agents/macready/` profile, configure `usr/knowledge/` (syncable with `vault/`), and connect `a0` CLI (`_a0_connector`) on Windows 11 Pro.
- **Phase 3 — `macready_bridge` Plugin:** Build `usr/plugins/macready_bridge/` with Electron-compatible `ApiHandler` / `WsHandler` endpoints for `/ws` streaming, STT/TTS audio routing, and interrupts.
- **Phase 4 — Electron App & Spherical Audio Visualizer:** Scaffold `macready-ui/` with Electron Main/Preload/Renderer, Three.js/WebGL spherical visualizer + Web Audio `AnalyserNode` (Listening / Thinking / Speaking states), mic capture, and TTS playback.
- **Phase 5 — End-to-End Verification & VPS Portability Check:** Test full voice + memory + host-action loop on Windows 11 Pro, and document portable deployment via Docker Compose.
