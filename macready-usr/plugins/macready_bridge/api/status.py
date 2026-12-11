from agent import AgentContext
from helpers.api import ApiHandler, Request, Response
from usr.plugins.macready_bridge.helpers.auth import check_bridge_token


class MacReadyStatus(ApiHandler):
    @classmethod
    def requires_auth(cls) -> bool:
        return False

    @classmethod
    def requires_csrf(cls) -> bool:
        return False

    async def process(self, input: dict, request: Request) -> dict | Response:
        auth_err = check_bridge_token(request)
        if auth_err:
            return auth_err

        context_id = str(input.get("context_id", "")).strip()
        if not context_id:
            return Response('{"error": "context_id is required"}', status=400, mimetype="application/json")

        context = AgentContext.get(context_id)
        if not context:
            return Response('{"error": "Context not found"}', status=404, mimetype="application/json")

        try:
            log_from = max(0, int(input.get("log_from", 0)))
        except (TypeError, ValueError):
            log_from = 0

        log_output = context.log.output(start=log_from)
        raw_logs = log_output.items if hasattr(log_output, "items") else list(log_output)
        items = []
        latest_response = None
        for entry in raw_logs:
            item = {
                "no": entry.get("no"),
                "type": entry.get("type", ""),
                "heading": entry.get("heading", ""),
                "content": entry.get("content", ""),
                "temp": bool(entry.get("temp", False)),
            }
            items.append(item)
            if item["type"] == "response" and not item["temp"] and item["content"]:
                latest_response = item["content"]

        is_running = bool(context.task and context.task.is_alive())
        if context.paused:
            state = "paused"
        elif is_running:
            state = "thinking"
        else:
            state = "idle"

        return {
            "context_id": context_id,
            "state": state,
            "running": is_running,
            "paused": bool(context.paused),
            "log_length": len(context.log.logs),
            "logs": items,
            "latest_response": latest_response,
        }
