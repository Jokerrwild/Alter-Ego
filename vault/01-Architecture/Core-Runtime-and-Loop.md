# Core Runtime and Message Loop

## High-Level Flow

1. **Entry & Initialization (`run_ui.py`, `initialize.py`, `preload.py`, `prepare.py`)**
   - `run_ui.py` runs migrations, builds the ASGI app (`helpers/ui_server.py`: Flask + `/mcp` + `/a2a` + Socket.IO `/ws`), starts Uvicorn, and runs `init_a0()`.
   - `preload.py` warms local `sentence-transformers` embeddings off the event loop.

2. **Contexts & Agents (`agent.py`)**
   - `AgentContext` manages conversation state, `DeferredTask` execution, and `Log`.
   - `Agent.monologue()` runs the outer/inner message loop:
     - `prepare_prompt()` assembles system prompt, history, protocol, and extras.
     - `call_chat_model_turn()` routes to OpenAI Responses API (`TransportMode.RESPONSES`) or Chat Completions via `models.py` (`LiteLLMChatWrapper`).
     - `process_llm_result_tools()` / `process_tools()` dispatches MCP tools or `helpers.tool.Tool` subclasses.
     - Only `ResponseTool` (`tools/response.py`) sets `break_loop=True` to end the turn.

3. **Layering & Extensions (`helpers/subagents.py`, `helpers/extension.py`)**
   - `get_paths()` resolves prompts, tools, extensions, and skills in priority order:
     1. Project-scoped profile (`usr/projects/<project>/.a0proj/agents/<profile>/`)
     2. Project root (`usr/projects/<project>/.a0proj/`)
     3. User profile (`usr/agents/<profile>/`)
     4. Enabled plugin profile (`plugins/<p>/agents/<profile>/`, `usr/plugins/...`)
     5. Core profile (`agents/<profile>/`)
     6. User global (`usr/`)
     7. Enabled plugins (`usr/plugins/`, `plugins/`)
     8. Core root (`prompts/`, `tools/`, `extensions/`, `skills/`)
   - `extensions/python/` provides 31 hook points plus `@extensible` `_functions/` start/end hooks, ordered by numeric prefix (`_05_`, `_10_`, etc.).
