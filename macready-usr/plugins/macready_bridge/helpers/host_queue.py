import asyncio
import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Any


@dataclass
class HostJob:
    job_id: str
    command: str
    reason: str
    timeout_sec: int
    created_at: float
    loop: asyncio.AbstractEventLoop
    event: asyncio.Event
    status: str = "pending"  # pending | running | done
    result: dict[str, Any] = field(default_factory=dict)


_LOCK = threading.Lock()
_JOBS: dict[str, HostJob] = {}
_QUEUE: list[str] = []


def _cleanup_locked(now: float) -> None:
    expired = [
        jid for jid, job in _JOBS.items()
        if (now - job.created_at) > (job.timeout_sec + 120)
    ]
    for jid in expired:
        _JOBS.pop(jid, None)
        if jid in _QUEUE:
            _QUEUE.remove(jid)


def enqueue_job(command: str, reason: str, timeout_sec: int = 60) -> HostJob:
    loop = asyncio.get_running_loop()
    job = HostJob(
        job_id=uuid.uuid4().hex[:12],
        command=command,
        reason=reason,
        timeout_sec=max(5, min(300, int(timeout_sec or 60))),
        created_at=time.monotonic(),
        loop=loop,
        event=asyncio.Event(),
    )
    with _LOCK:
        _cleanup_locked(job.created_at)
        _JOBS[job.job_id] = job
        _QUEUE.append(job.job_id)
    return job


def claim_next_job() -> dict[str, Any] | None:
    now = time.monotonic()
    with _LOCK:
        _cleanup_locked(now)
        while _QUEUE:
            jid = _QUEUE.pop(0)
            job = _JOBS.get(jid)
            if job and job.status == "pending":
                job.status = "running"
                return {
                    "job_id": job.job_id,
                    "command": job.command,
                    "reason": job.reason,
                    "timeout_sec": job.timeout_sec,
                }
    return None


def complete_job(
    job_id: str,
    ok: bool,
    exit_code: int = -1,
    stdout: str = "",
    stderr: str = "",
    error: str = "",
) -> bool:
    with _LOCK:
        job = _JOBS.get(job_id)
        if not job:
            return False
        job.status = "done"
        job.result = {
            "ok": bool(ok),
            "exit_code": int(exit_code),
            "stdout": str(stdout or ""),
            "stderr": str(stderr or ""),
            "error": str(error or ""),
        }
        job.loop.call_soon_threadsafe(job.event.set)
        return True


def pop_job(job_id: str) -> HostJob | None:
    with _LOCK:
        if job_id in _QUEUE:
            _QUEUE.remove(job_id)
        return _JOBS.pop(job_id, None)
