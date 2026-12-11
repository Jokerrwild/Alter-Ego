# Host Environment Analysis (Windows 11 Pro)

**Analyzed:** 2026-12-10 19:01:37 -05:00  
**Hostname / OS:** Microsoft Windows 11 Pro (Build 26300, 64-bit)

---

## 1. Hardware & Storage

- **CPU:** AMD Ryzen AI 9 HX 470 w/ Radeon 890M (12 cores / 24 threads, 2000 MHz base)
- **GPU:** AMD Radeon(TM) 890M Graphics (Driver `32.0.32029.2010`, VideoProcessor `0x150E`, 4 GB dedicated reported + shared unified memory)
- **RAM:** 71.65 GB total physical memory (48.48 GB free at check)
- **Key Volumes:**
  - `A:\` (`AI`, NTFS): 1,863.01 GB total / 1,016.74 GB free — houses `A:\AI-Projects\Agent-Zero`, `A:\AI-Workstation\`, and `A:\models\`
  - `B:\` (`APPS`, NTFS): 1,606.08 GB total / 744.18 GB free — houses `B:\Apps\LemonadeServer\` and `B:\Tools\uv\`
  - `C:\` (NTFS): 300.68 GB total / 190.51 GB free
  - `D:\` (`DATA`, NTFS): 953.75 GB total / 780.86 GB free

---

## 2. Docker Desktop & Existing Agent Zero Container

- **Docker Engine:** `29.10.1` (WSL2 `docker-desktop` v2, Linux x86_64, 16 CPUs, ~31.35 GB RAM allocated)
- **Existing `agent-zero` Container:**
  - Image: `agent0ai/agent-zero:latest` (`Exited (0)`)
  - Port mapping: `5050 -> 80/tcp`
  - Bind mount: `A:\AI-Workstation\Agent-Zero -> /a0/usr`
- **Other Active Containers:** `openwebui-extension-service` (`8090`), `openwebui-extension-mcp-gateway` (`8812`), `crosswatch` (`8787`), `tautulli` (`8181`)

---

## 3. Local AI Servers & Models

### Lemonade Server (`B:\Apps\LemonadeServer\bin\lemonade.exe`)
- **Version:** `2026.50.10`
- **Ports:** HTTP `13305`, WebSocket `9000` (note: port `9000` overlaps with Agent Zero's exposed `9000-9009` range if mapped)
- **Active Models:**
  - `Gemma-4-E4B-it-GGUF` (`llm`, `gpu`, `llamacpp`, ctx `32768`, `ready`, `unsloth/gemma-4-E4B-it-GGUF:Q4_K_M`)
  - `kokoro-v1` (`tts`, `cpu`, `kokoro`, `ready`, `mikkoph/kokoro-onnx` via `koko.exe` on `127.0.0.1:8001`)

### Ollama (`ollama 0.40.21`)
- **Port:** `11434` (`127.0.0.1` and `[::]`)
- **Notable Local Models:** `gemma4:26b`, `gemma4:12b`, `gemma4:latest`, `gemma4:e2b`, `embeddinggemma:latest`, `qwen3.5:9b`, `qwen3.5:4b`, `qwen2.5-coder:latest`, `devstral:latest`, `deepseek-r1:8b`, `gpt-oss:20b`, `dolphin-mixtral:latest`, `lfm3-omni:latest`, `ahmadwaqar/smolvlm2-agentic-gui:latest`, plus `*:cloud` tags.

### Other Host Services
- **OpenWebUI (local venv):** `127.0.0.1:8080` (`A:\AI-Workstation\OpenWebUI\.venv`)

---

## 4. Developer Runtimes & Gaps

- **Installed:** `git 2.56.1`, `uv 0.13.14` (`cpython-3.13.18`, `cpython-3.11.18`), `winget v1.30.320`
- **Not Found on Host PATH:** `node` / `npm` (required on Windows 11 Pro for building/running the `macready-ui/` Electron app in Phase 4) and standalone `python` (available via `uv`).
