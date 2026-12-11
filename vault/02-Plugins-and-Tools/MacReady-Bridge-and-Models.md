# MacReady Backend, Lemonade Models & `macready_bridge` Plugin

**Last Updated:** 2026-12-11 09:23:49 -05:00  
**Current Phase:** Section 2 Complete · Ready to Resume at Section 3 (`macready-ui/` Two-Way Voice Pipeline)

---

## 1. Portable Docker Backend (`docker-compose.yml`)

- **Container Name:** `macready-backend` (`macready-agent-zero:local`, built from `agent-zero/DockerfileLocal`)
- **Port:** `127.0.0.1:5080 -> 80/tcp` (isolated from existing test container on `5050`)
- **Persistent State:** `./macready-usr -> /a0/usr`
- **Host Bridge:** `extra_hosts: ["host.docker.internal:host-gateway"]`
- **Limits & Restart:** `nofile: 65535`, `restart: unless-stopped`
- **Useful Commands:**
  - Stop/Start: `docker compose -f a:\AI-Projects\Agent-Zero\docker-compose.yml stop|start`
  - Reload Python plugins after editing `macready-usr/`: `docker exec macready-backend supervisorctl restart run_ui`
  - Health check (use `curl.exe` on Windows PowerShell 5.1, not `Invoke-WebRequest`): `curl.exe -s http://127.0.0.1:5080/api/health`

---

## 2. Lemonade Server Model Configuration (`_model_config`)

- **Files:**
  - `macready-usr/plugins/_model_config/presets.yaml`
  - `macready-usr/plugins/_model_config/config.json` (`{"model_preset": "Default"}`)
- **Endpoint from Container:** `http://host.docker.internal:13305/api/v1` (provider `other`, `api_key: lemonade`, `a0_api_mode: chat`)
- **Presets Configured:**
  - **Default:** Chat = `Gemma-4-12B-it-GGUF`, Utility = `Gemma-4-12B-it-GGUF`, Embedding = `embeddinggemma-300m-GGUF`
  - **MacReady Fast:** Chat = `Gemma-4-E4B-it-GGUF`, Utility = `Gemma-4-E4B-it-GGUF`, Embedding = `embeddinggemma-300m-GGUF`
- **Critical Finding:** Lemonade Server defaults to `Max Models/Type = 1`. Setting `utility` to match `chat` prevents Lemonade from evicting and reloading the chat LLM during memory/utility calls, while keeping `llm`, `embedding`, `tts` (`kokoro-v1`), and `transcription` (`Whisper-Large-v3-Turbo`) resident simultaneously.

---

## 3. `macready_bridge` Plugin (`macready-usr/plugins/macready_bridge/`)

- **Manifest & Activation:** `plugin.yaml` (`always_enabled: true`, `version: 0.1.0`) + `.toggle-1`
- **Auth (`helpers/auth.py`):** Optional `MACREADY_BRIDGE_TOKEN` env var (via `X-MacReady-Token` or `Authorization: Bearer ...`) for future VPS deployment; passes automatically locally when unset.
- **Verified Endpoints (`/api/plugins/macready_bridge/<handler>`):**
  - `GET/POST /health` (`api/health.py`): returns `ok`, `plugin`, `version`, `active_contexts`.
  - `POST /chat` (`api/chat.py`): accepts `message`, `context_id`, `agent_profile`, `async_mode` (default `true`). Creates/reuses `AgentContext`, logs user message, dispatches `context.communicate(...)`.
  - `POST /status` (`api/status.py`): accepts `context_id`, `log_from`. Unpacks `context.log.output(start=log_from).items` (`LogOutput.items`), returning `state` (`idle` / `thinking` / `paused`), `running`, `paused`, `log_length`, `logs`, and `latest_response`.
  - `POST /control` (`api/control.py`): accepts `context_id`, `action` (`stop` | `pause` | `resume` | `nudge` | `reset`).

---

## 4. `macready-ui/` Status & Resume Point

- **Section 2 Complete (Electron Main Process & Preload IPC Bridge):**
  - **Identity & Launcher:** Updated `macready-ui/package.json` (`name: "macready-ui"`, `productName: "MacReady"`, `version: "0.1.0"`), `package-lock.json`, and created `macready-ui/MacReady.bat` (launches bundled Electron `43.1.1` directly without requiring host `node`/`npm`; supports `--debug` and `--selftest`).
  - **Isolated App State (`main.js`):** Calls `app.setName('MacReady')` and sets `userData` to `%APPDATA%\MacReady`, keeping `config.json`, `visualizer.log`, `selftest.json`, and the single-instance lock separate from `desktop-audio-visualizer`.
  - **Always-Listening Mute Control:** Main process owns authoritative `micMuted` state (default `startMuted: false`), synchronized across system tray menu (`Mute Microphone` checkbox + tooltip `MacReady — Listening` / `MacReady — Muted`), global hotkey (`CommandOrControl+Alt+M`), and renderer events (`macready:mute-changed`). Transcription requests are also hard-blocked in `main.js` while muted.
  - **Main-Process HTTP Proxies & Preload Bridge (`preload.js` -> `window.macreadyAPI`):**
    - Agent Zero `macready_bridge`: `health()`, `chat(message)` (auto-restarts on 404 stale context), `status(logFrom)`, `control(action)`, `stop()`, `newConversation()`.
    - Lemonade Server (`http://127.0.0.1:13305/api/v1`): `transcribe(audio, opts)` (`Whisper-Large-v3-Turbo` on NPU via `/audio/transcriptions`) and `speak(text, opts)` (`kokoro-v1` on CPU via `/audio/speech`, returns WAV `Uint8Array`).
    - All 4 Lemonade models (`Gemma-4-12B-it-GGUF` GPU, `embeddinggemma-300m-GGUF` GPU, `kokoro-v1` CPU, `Whisper-Large-v3-Turbo` NPU) verified resident simultaneously.
  - **Verified End-to-End:** `MacReady.bat --selftest` passed all 7 checks (`exit=0`): `backend health`, `lemonade text-to-speech`, `mute blocks transcription`, `lemonade speech-to-text`, `backend chat`, `backend reply via status polling` (`READY`), and `backend control (stop)`.
- **Next Sections (Proceed Step-by-Step with Report After Each):**
  - **Section 3:** Wire two-way voice pipeline in `index.html` (always-listening mic VAD -> Whisper STT -> Agent Zero -> Kokoro TTS -> WebGL sphere, pausing mic capture while speaking to prevent echo).
  - **Section 4:** Visual state machine (Idle / Listening / Thinking / Speaking) + collapsible HUD drawer with Mute, Stop, text input, and transcript.
  - **Section 5:** Create `macready-usr/agents/macready/` voice-tuned persona and run end-to-end verification.
