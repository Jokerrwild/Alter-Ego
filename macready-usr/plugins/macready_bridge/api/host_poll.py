from helpers.api import ApiHandler, Request, Response
from usr.plugins.macready_bridge.helpers.auth import check_bridge_token
from usr.plugins.macready_bridge.helpers.host_queue import claim_next_job


class MacReadyHostPoll(ApiHandler):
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
        job = claim_next_job()
        return {"ok": True, "job": job}
