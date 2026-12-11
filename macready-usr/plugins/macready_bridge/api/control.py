from agent import AgentContext
from helpers.api import ApiHandler, Request, Response
from usr.plugins.macready_bridge.helpers.auth import check_bridge_token


class MacReadyControl(ApiHandler):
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
        action = str(input.get("action", "")).strip().lower()
        if not context_id or not action:
            return Response('{"error": "context_id and action are required"}', status=400, mimetype="application/json")

        context = AgentContext.get(context_id)
        if not context:
            return Response('{"error": "Context not found"}', status=404, mimetype="application/json")

        if action == "stop":
            context.kill_process()
        elif action == "pause":
            context.paused = True
        elif action == "resume":
            context.paused = False
        elif action == "nudge":
            context.nudge()
        elif action == "reset":
            context.reset()
        else:
            return Response('{"error": "Unsupported action"}', status=400, mimetype="application/json")

        return {
            "ok": True,
            "context_id": context_id,
            "action": action,
            "paused": bool(context.paused),
        }
