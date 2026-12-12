# MacReady Backend, Lemonade Models & `macready_bridge` Plugin

**Last Updated:** 2026-12-11 20:06:00 -05:00  
**Current Phase:** Sections 1–5 Complete · `a0` CLI (`v2.16`) & Native Windows Host Bridge (`windows_host`) Ready

---

## 1. Portable Docker Backend (`docker-compose.yml`)

- **Container Name:** `macready-backend` (`macready-agent-zero:local`, built from `agent-zero/DockerfileLocal`)
- **Port:** `127.0.0.1:5080 -> 80/tcp` (isolated from existing test container on `5050`)
- **Persistent State:** `./macready-usr -> /a0/usr`
- **Host Bridge:** `extra_hosts: ["host.docker.internal:host-gateway"]`
- **Limits & Restart:** `nofile: 65535`, `restart: unless-stopped`
- **Docker MCP Gateway Sidecar (`macready-mcp-gateway`):**
  - Image: `docker/mcp-gateway:v2` on internal Compose network (`http://macready-mcp-gateway:8811/mcp`, `--transport=streaming --profile=ai_coding --allow-unauthenticated --long-lived`).
  - Mounts `/var/run/docker.sock` and `${USERPROFILE:-~}/.docker/mcp:/root/.docker/mcp`.
  - Connected in `macready-usr/settings.json` (`mcp_servers.docker_mcp`, `type: "streamable-http"`, `init_timeout: 30`); verified `connected: True`, `13` tools discovered across `ai_coding` (`context7`, `sequentialthinking`, `duckduckgo`, `filesystem`, `desktop-commander`, `markdownify`).
- **Kokoro TTS Voice (`macready-ui/`):**
  - Default set to **`am_michael.5+am_echo.5`** (50/50 weighted blend for Lemonade Server's `koko.exe`; verified `maxF=0.574` crystal-clear Whisper round-trip). Note: unweighted `am_michael+am_echo` sums vectors without normalizing (`maxF=12.963`, garbled), and comma-separated `am_michael,am_echo` is Agent Zero's in-container `_kokoro_tts` syntax (returns `HTTP 500` on Lemonade `koko.exe`). Settings dropdown also offers `am_michael`, `am_echo`, and `af_heart`.
- **Useful Commands:**
  - Stop/Start: `docker compose -f a:\AI-Projects\Agent-Zero\docker-compose.yml stop|start`
  - Reload Python plugins after editing `macready-usr/`: `docker exec macready-backend supervisorctl restart run_ui`
  - Health check (use `curl.exe` on Windows PowerShell 5.1, not `Invoke-WebRequest`): `curl.exe -s http://127.0.0.1:5080/api/health`

---

## 2. Lemonade Server Model Configuration (`_model_config`)

- **Files:**
  - `macready-usr/plugins/_model_config/presets.yaml`
  - `macready-usr/plugins/_model_config/config.json` (`{"model_preset": "MacReady Fast"}`)
- **Endpoint from Container:** `http://host.docker.internal:13305/api/v1` (provider `other`, `api_key: lemonade`, `a0_api_mode: chat`)
- **Presets Configured:**
  - **MacReady Fast (Active):** Chat = `google` / `gemini-3.5-flash-lite` (cloud, 256k ctx, vision), Utility = `other` / `Bonsai-8B-gguf` (local Lemonade GPU, 1.08 GB — zero LLM swapping!), Embedding = `huggingface` / `sentence-transformers/all-MiniLM-L6-v2` (local in-container). Verified live: `7.71s` cold turn end-to-end.
  - **Default (100% Local):** Chat = `Gemma-4-12B-it-GGUF`, Utility = `Gemma-4-12B-it-GGUF`, Embedding = `huggingface` / `sentence-transformers/all-MiniLM-L6-v2` (local in-container).
- **Critical Findings:**
  1. Lemonade Server defaults to `Max Models/Type = 1`. Setting `utility` to match `chat` prevents Lemonade from evicting and reloading the chat LLM during memory/utility calls.
  2. Lemonade's `llama-server` enforces a 512-token physical batch size on `embeddinggemma-300m-GGUF`, causing `HTTP 500` during automatic memory recall once chat history exceeds 512 tokens (`memory_recall_history_len: 10000`). Switching the embedding slot to Agent Zero's built-in local `huggingface` / `sentence-transformers/all-MiniLM-L6-v2` (`LocalSentenceTransformerWrapper`) auto-truncates long recall queries, automatically re-indexes existing FAISS memories, and frees Lemonade's GPU embedding slot.

---

## 3. `macready_bridge` Plugin (`macready-usr/plugins/macready_bridge/`)

- **Manifest & Activation:** `plugin.yaml` (`always_enabled: true`, `version: 0.1.0`) + `.toggle-1`
- **Auth (`helpers/auth.py`):** Optional `MACREADY_BRIDGE_TOKEN` env var (via `X-MacReady-Token` or `Authorization: Bearer ...`) for future VPS deployment; passes automatically locally when unset.
- **Verified Endpoints (`/api/plugins/macready_bridge/<handler>`):**
  - `GET/POST /health` (`api/health.py`): returns `ok`, `plugin`, `version`, `active_contexts`.
  - `POST /chat` (`api/chat.py`): accepts `message`, `context_id`, `agent_profile`, `async_mode` (default `true`). Creates/reuses `AgentContext`, logs user message, dispatches `context.communicate(...)`.
  - `POST /status` (`api/status.py`): accepts `context_id`, `log_from`. Unpacks `context.log.output(start=log_from).items` (`LogOutput.items`), returning `state` (`idle` / `thinking` / `paused`), `running`, `paused`, `log_length`, `logs`, and `latest_response`.
  - `POST /control` (`api/control.py`): accepts `context_id`, `action` (`stop` | `pause` | `resume` | `nudge` | `reset`).
  - `GET/POST /host_poll` (`api/host_poll.py`) & `POST /host_result` (`api/host_result.py`): job queue (`helpers/host_queue.py`) for the `windows_host` tool (`tools/windows_host.py`, `prompts/agent.system.tool.windows_host.md`).
- **Windows 11 Pro Host Access (2 Paths):**
  1. **Official `a0` CLI (`v2.16`):** Installed at `C:\Users\Aldrik\.local\bin\a0.exe`. Connect with `a0 --host http://127.0.0.1:5080` (`F3` host files, `F4` host shell).
  2. **Native `macready-ui` Windows Host Bridge:** `macready-ui/main.js` polls `/host_poll` every `1000ms`, pops up a native **Allow / Deny** confirmation dialog (`hostBridgeRequireConfirm: true`), executes approved PowerShell via `powershell.exe -EncodedCommand`, and posts output to `/host_result` (toggleable in Tray & Settings).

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
- **Section 3 Complete (Two-Way Always-Listening Voice Pipeline):**
  - **Voice Engine (`macready-ui/voice-pipeline.js`):** Implements `MacReadyVoicePipeline` plus UMD-exported pure helpers (`computeRms`, `encodeWav16k`, `stripMarkdownForSpeech`, `isNoiseTranscript`).
  - **Always-Listening VAD:** Captures mono mic audio (`echoCancellation`, `noiseSuppression`, `autoGainControl`) with a ~400ms pre-speech ring buffer so opening syllables are never clipped; triggers on RMS ≥ `0.018`, ends after `1200ms` silence (or `20s` max), downsamples to 16 kHz 16-bit PCM WAV, and transcribes via `window.macreadyAPI.transcribe` (`Whisper-Large-v3-Turbo`).
  - **Echo-Proof Audio Routing:** Mic feeds the shared `AnalyserNode` through `micAnalyserGain` (gated `1.0` only during `listening`/`hearing`, `0.0` during `muted`/`thinking`/`speaking`). Kokoro TTS playback (`AudioBufferSourceNode`) connects in parallel to `analyser` (visuals) and `audioCtx.destination` (speakers), while `analyser` is never connected to speakers.
  - **On-Screen Voice Bar (`macready-ui/index.html`):** Added floating `#voice-bar` with live status dot/label, **Mute / Unmute** button synced with tray and `Ctrl+Alt+M`, and **Stop** button (shown while thinking/speaking/transcribing) to interrupt MacReady immediately. Auto-starts always-listening on launch.
  - **Verified:** Syntax-checked `index.html` inline script and `voice-pipeline.js`, and passed all 5 automated Node unit tests (`computeRms`, `encodeWav16k`, `stripMarkdownForSpeech`, `isNoiseTranscript`, `MacReadyVoicePipeline` state transitions; `exit=0`).
- **Section 4 Complete (Visual State Machine & Collapsible HUD Drawer):**
  - **Live Log Streaming (`voice-pipeline.js`):** Added `onLogs` callback to `MacReadyVoicePipeline` so incremental Agent Zero tool/thinking log entries stream into the HUD during polling.
  - **WebGL Visual State Machine (`index.html`):** Added `getVisualTargets()` + `lerpVec3()` smooth shader uniform interpolation across all states:
    - `listening`: User's configured theme palette
    - `hearing`: Cyan-boosted glow (`1.25x`) reacting to mic input
    - `transcribing` / `thinking`: Warm amber/violet palette (`1.18x` glow, `1.45x` cycle speed) with a synthetic rhythmic breathing pulse (`Math.sin`/`Math.cos`) so the sphere animates while Agent Zero reasons
    - `speaking`: User theme + electric-blue accent (`1.30x` glow) reacting to Kokoro TTS audio
    - `muted`: Dimmed slate + red accent (`0.55x` glow, `0.35x` cycle speed) for unmistakable at-a-glance mute status
  - **Collapsible Translucent HUD Drawer (`index.html`):** Toggled via `HUD` button in `#voice-bar` or `Ctrl+H` (`Esc` closes); calls `api.setConfiguring(true)` while open so clicks work even in "Always on Bottom" desktop mode. Includes scrollable live transcript & tool-step feed, text composer (`Enter` to send, works even while muted), and quick **Nudge** / **New** / **Close** buttons.
  - **Verified:** Passed all 4 automated checks (`exit=0`): `index.html` syntax, all HUD & voice-bar DOM IDs, visual state helpers, and live `onLogs` streaming during `sendTextTurn` polling.
- **Section 5 Complete (MacReady Voice-Tuned Agent Profile & E2E Verification):**
  - **Custom Agent Profile (`macready-usr/agents/macready/`):**
    - `agent.yaml` (`title: MacReady`)
    - `prompts/agent.system.main.role.md` — Jarvis-style autonomous AI identity leveraging Agent Zero tools and persistent memory.
    - `prompts/agent.system.main.specifics.md` — Voice-first delivery rules (1–3 concise spoken sentences by default, no raw Markdown tables or read-aloud URLs/code blocks).
  - **Wired into Frontend (`macready-ui/main.js`):** Set `DEFAULT_CONFIG.agentProfile = 'macready'` (with fallback migration for existing `%APPDATA%\MacReady\config.json`).
  - **Verified End-to-End:** Confirmed `helpers.subagents.get_available_agents_dict(None)` discovers `macready` (`title: MacReady`), and `MacReady.bat --selftest` passed all 7 live checks (`exit=0`) using the `macready` profile.
- **How to Launch MacReady:**
  - Run `a:\AI-Projects\Agent-Zero\macready-ui\MacReady.bat` (or `--debug` for logs).
  - Speak naturally anytime, press **Mute** (or `Ctrl+Alt+M` / tray menu) to mute/unmute, press **HUD** (or `Ctrl+H`) to expand the text/transcript drawer, and press **Stop** to interrupt mid-turn or mid-speech.
- **Optional Next Upgrades (When Ready):**
  - Commit & push Sections 3–5 to `https://github.com/Jokerrwild/Alter-Ego.git`.
  - Install `a0` CLI (`_a0_connector`) on Windows 11 Pro for controlled backend host file/PowerShell access.
  - Switch `_model_config` to `MacReady Fast` (`Gemma-4-E4B-it-GGUF`) if faster voice turn latency is desired over `Gemma-4-12B-it-GGUF`.
