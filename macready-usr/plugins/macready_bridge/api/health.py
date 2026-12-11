from agent import AgentContext
from helpers.api import ApiHandler, Request, Response
from usr.plugins.macready_bridge.helpers.auth import check_bridge_token


class MacReadyHealth(ApiHandler):
    @classmethod
    def get_methods(cls) -> list[str]:
        return ["GET", "POST"]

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
        return {
            "ok": True,
            "plugin": "macready_bridge",
            "version": "0.1.0",
            "active_contexts": len(AgentContext.all()),
        }
