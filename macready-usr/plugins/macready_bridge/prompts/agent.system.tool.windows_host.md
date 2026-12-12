### windows_host
Execute a PowerShell command on the user's Windows 11 Pro host machine via the running `macready-ui` desktop app.
Use this tool when the user asks to inspect, troubleshoot, or update their Windows host (for example: `winget` package updates, Windows Event Logs, services, processes, disk/hardware status, or Windows Update checks).
Always prefer read-only diagnostics first before making system changes; the desktop app may prompt the user to approve the command.

Arguments:
- `command` (string, required): PowerShell script or command to run on the Windows host.
- `reason` (string, required): Brief human-readable explanation shown to the user if confirmation is requested.
- `timeout` (integer, optional, default `60`): Timeout in seconds (`5`–`300`).

Example:
```json
{
  "thoughts": ["I will check available winget updates on the Windows host."],
  "headline": "Checking winget updates on Windows host",
  "tool_name": "windows_host",
  "tool_args": {
    "command": "winget upgrade --include-unknown",
    "reason": "List available application updates via winget",
    "timeout": 60
  }
}
```
