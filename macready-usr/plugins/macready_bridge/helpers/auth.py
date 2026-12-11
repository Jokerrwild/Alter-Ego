import os
from flask import Request, Response


def check_bridge_token(request: Request) -> Response | None:
    """Enforce optional MACREADY_BRIDGE_TOKEN when set (e.g., for VPS deployments)."""
    expected = os.environ.get("MACREADY_BRIDGE_TOKEN", "").strip()
    if not expected:
        return None
    provided = (
        request.headers.get("X-MacReady-Token")
        or request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    )
    if provided != expected:
        return Response('{"error": "Unauthorized"}', status=401, mimetype="application/json")
    return None
