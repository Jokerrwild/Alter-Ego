import asyncio
from helpers.tool import Tool, Response
from usr.plugins.macready_bridge.helpers.host_queue import enqueue_job, pop_job


class WindowsHost(Tool):
    """Execute an approved PowerShell command on the Windows 11 Pro host via macready-ui."""

    async def execute(self, command: str = "", reason: str = "", timeout: int = 60, **kwargs) -> Response:
        cmd = str(command or "").strip()
        if not cmd:
            return Response(message="Error: 'command' argument is required.", break_loop=False)

        why = str(reason or "").strip() or "Windows host diagnostics / task"
        try:
            timeout_sec = max(5, min(300, int(timeout or 60)))
        except (TypeError, ValueError):
            timeout_sec = 60

        await self.set_progress(f"Waiting for Windows host: {why}")
        job = enqueue_job(command=cmd, reason=why, timeout_sec=timeout_sec)

        try:
            await asyncio.wait_for(job.event.wait(), timeout=timeout_sec + 15)
        except asyncio.TimeoutError:
            pop_job(job.job_id)
            return Response(
                message=(
                    "Windows host bridge timed out waiting for macready-ui. "
                    "Ensure MacReady.bat is running on the Windows host with Windows Host Bridge enabled."
                ),
                break_loop=False,
            )

        await self.agent.handle_intervention()
        res = job.result or {}
        pop_job(job.job_id)

        if not res.get("ok"):
            err = res.get("error") or res.get("stderr") or "Command failed or was denied."
            return Response(
                message=f"Windows host command failed (exit={res.get('exit_code', -1)}): {err}",
                break_loop=False,
            )

        out = (res.get("stdout") or "").strip()
        err = (res.get("stderr") or "").strip()
        parts = [f"Windows host exit code: {res.get('exit_code', 0)}"]
        if out:
            parts.append(f"STDOUT:\n{out}")
        if err:
            parts.append(f"STDERR:\n{err}")
        if not out and not err:
            parts.append("(no output)")
        return Response(message="\n\n".join(parts), break_loop=False)
