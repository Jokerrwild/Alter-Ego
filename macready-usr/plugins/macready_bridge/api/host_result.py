from helpers.api import ApiHandler, Request, Response
from usr.plugins.macready_bridge.helpers.auth import check_bridge_token
from usr.plugins.macready_bridge.helpers.host_queue import complete_job


class MacReadyHostResult(ApiHandler):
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

        job_id = str(input.get("job_id", "")).strip()
        if not job_id:
            return Response('{"error": "job_id is required"}', status=400, mimetype="application/json")

        found = complete_job(
            job_id=job_id,
            ok=bool(input.get("ok", False)),
            exit_code=int(input.get("exit_code", -1)),
            stdout=str(input.get("stdout", "")),
            stderr=str(input.get("stderr", "")),
            error=str(input.get("error", "")),
        )
        if not found:
            return Response('{"error": "Job not found or expired"}', status=404, mimetype="application/json")
        return {"ok": True, "job_id": job_id}
