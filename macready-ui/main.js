const {
    app,
    BrowserWindow,
    systemPreferences,
    desktopCapturer,
    session,
    screen,
    Menu,
    Tray,
    ipcMain,
    globalShortcut,
    dialog
} = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

// MacReady identity. Giving the app its own name and userData folder
// (%APPDATA%\MacReady) keeps config.json, logs, and the single-instance
// lock separate from the original Desktop Audio Visualizer, so both apps
// can run side by side without overwriting each other's settings.
app.setName('MacReady');
app.setPath('userData', path.join(app.getPath('appData'), 'MacReady'));

const IS_SELFTEST = process.argv.includes('--selftest');

const gotTheLock = IS_SELFTEST ? true : app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
}

const DEFAULT_CONFIG = {
    x: null,
    y: null,
    size: 600,
    stacking: 'normal',
    lockPosition: false,
    skipTaskbar: true,
    autoStart: false,
    openAtLogin: false,
    audioDevice: 'system',
    transparency: 0.75,
    sensitivity: 1.0,
    smoothing: 0.25,
    colorPreset: 'neon-blue',
    colorPrimary: '#0d40f2',
    colorSecondary: '#0dd9f2',
    colorAccent: '#e01a05',
    hueShift: 0.0,
    glowIntensity: 1.0,
    colorCycleSpeed: 1.0,
    debugLogging: false,

    // --- MacReady backend links ---
    // Agent Zero container (macready-backend) and its macready_bridge plugin.
    backendUrl: 'http://127.0.0.1:5080',
    bridgeToken: '',            // only needed if MACREADY_BRIDGE_TOKEN is set on the backend (e.g. VPS)
    agentProfile: 'macready',   // voice-tuned MacReady persona in macready-usr/agents/macready/
    contextId: '',              // current Agent Zero conversation; '' starts a new one

    // Lemonade Server (OpenAI-compatible) for speech-to-text and text-to-speech.
    lemonadeUrl: 'http://127.0.0.1:13305/api/v1',
    sttModel: 'Whisper-Large-v3-Turbo',
    ttsModel: 'kokoro-v1',
    ttsVoice: 'am_michael.5+am_echo.5',

    // --- Always-listening controls ---
    startMuted: false,          // MacReady listens by default on launch
    muteHotkey: 'CommandOrControl+Alt+M',

    // --- Windows Host Bridge ---
    // Allows MacReady's windows_host tool to run PowerShell commands on Windows 11 Pro.
    hostBridgeEnabled: true,
    hostBridgeRequireConfirm: true
};

let win = null;
let tray = null;
let bottomInterval = null;
let moveTimeout = null;
let isConfiguring = false;
let config = { ...DEFAULT_CONFIG };

// Runtime microphone state. Not persisted on purpose: every launch starts
// listening (unless config.startMuted is true), matching the always-listening design.
let micMuted = false;
let registeredHotkey = null;
let hostPollTimer = null;
let hostPollBusy = false;

function getConfigPath() {
    return path.join(app.getPath('userData'), 'config.json');
}

function getLogPath() {
    return path.join(app.getPath('userData'), 'visualizer.log');
}

function loadConfig() {
    try {
        const cfgPath = getConfigPath();
        if (fs.existsSync(cfgPath)) {
            const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
            config = { ...DEFAULT_CONFIG, ...raw };
            if (!config.agentProfile) {
                config.agentProfile = DEFAULT_CONFIG.agentProfile;
            }
            if (!config.ttsVoice || config.ttsVoice === 'af_heart' || config.ttsVoice === 'am_michael+am_echo') {
                config.ttsVoice = DEFAULT_CONFIG.ttsVoice;
            }
        }
    } catch (e) {
        console.error('Failed to load config:', e);
    }
    if (process.argv.includes('--debug')) {
        config.debugLogging = true;
    }
}

function saveConfigToDisk() {
    try {
        fs.mkdirSync(app.getPath('userData'), { recursive: true });
        fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2));
    } catch (e) {
        console.error('Failed to save config:', e);
    }
}

function writeLog(level, msg) {
    if (!config.debugLogging) return;
    try {
        const timestamp = new Date().toISOString();
        fs.appendFileSync(getLogPath(), `[${timestamp}] [${level}] ${msg}\n`);
    } catch (e) {
        // Ignore logging errors
    }
}

function clampPositionToDisplays(x, y, size) {
    if (typeof x !== 'number' || typeof y !== 'number') {
        return { x: undefined, y: undefined };
    }
    const displays = screen.getAllDisplays();
    const visible = displays.some((d) => {
        const b = d.workArea;
        return x + size > b.x + 40 && x < b.x + b.width - 40 &&
               y + size > b.y + 40 && y < b.y + b.height - 40;
    });
    if (visible) return { x, y };
    const primary = screen.getPrimaryDisplay().workArea;
    return {
        x: Math.round(primary.x + (primary.width - size) / 2),
        y: Math.round(primary.y + (primary.height - size) / 2)
    };
}

function resolveSetBottomPath() {
    const localPath = path.join(__dirname, 'SetBottom.exe');
    if (fs.existsSync(localPath)) return localPath;
    if (process.resourcesPath) {
        const resPath = path.join(process.resourcesPath, 'SetBottom.exe');
        if (fs.existsSync(resPath)) return resPath;
    }
    return null;
}

function sendToBottomWin32() {
    if (!win || win.isDestroyed() || isConfiguring) return;
    const exePath = resolveSetBottomPath();
    if (!exePath) return;
    try {
        const hwndBuf = win.getNativeWindowHandle();
        const hwnd = hwndBuf.readBigUInt64LE(0).toString();
        execFile(exePath, [hwnd], (err) => {
            if (err) {
                writeLog('ERROR', `SetBottom.exe failed: ${err.message}`);
            }
        });
    } catch (e) {
        writeLog('ERROR', `Error reading native window handle: ${e.message}`);
    }
}

function applyWindowStacking(mode) {
    config.stacking = mode;
    if (bottomInterval) {
        clearInterval(bottomInterval);
        bottomInterval = null;
    }

    if (!win || win.isDestroyed()) {
        updateMenus();
        return;
    }

    if (isConfiguring) {
        // Temporarily keep window interactive while configuration menu is open
        win.setIgnoreMouseEvents(false);
        win.setAlwaysOnTop(mode === 'top', 'screen-saver');
        updateMenus();
        return;
    }

    if (mode === 'top') {
        win.setAlwaysOnTop(true, 'screen-saver');
        win.setIgnoreMouseEvents(false);
    } else if (mode === 'normal') {
        win.setAlwaysOnTop(false);
        win.setIgnoreMouseEvents(false);
    } else if (mode === 'bottom') {
        win.setAlwaysOnTop(false);
        win.setIgnoreMouseEvents(true, { forward: true });
        win.blur();
        sendToBottomWin32();
        bottomInterval = setInterval(sendToBottomWin32, 1500);
    }
    updateMenus();
}

function openConfigurationUI() {
    if (!win || win.isDestroyed()) return;
    isConfiguring = true;
    win.setIgnoreMouseEvents(false);
    if (config.stacking === 'bottom') {
        win.setAlwaysOnTop(false);
    }
    win.show();
    win.focus();
    win.webContents.send('open-settings');
}

// ---------------------------------------------------------------------------
// Always-listening microphone control (mute / unmute)
// ---------------------------------------------------------------------------
// The renderer owns the actual microphone stream (Section 3). The main process
// owns the *authoritative* mute state so the tray, the global hotkey, and the
// on-screen button all stay in sync, and so transcription requests are refused
// while muted even if the renderer misbehaves.

function sendToRenderer(channel, payload) {
    if (win && !win.isDestroyed()) {
        win.webContents.send(channel, payload);
    }
}

function updateTrayTooltip() {
    if (!tray) return;
    tray.setToolTip(micMuted ? 'MacReady — Muted' : 'MacReady — Listening');
}

function setMicMuted(muted, source = 'app') {
    micMuted = Boolean(muted);
    updateTrayTooltip();
    updateMenus();
    sendToRenderer('macready:mute-changed', { muted: micMuted, source });
    writeLog('INFO', `Microphone ${micMuted ? 'muted' : 'listening'} (via ${source})`);
    return micMuted;
}

function toggleMicMuted(source = 'app') {
    return setMicMuted(!micMuted, source);
}

function registerMuteHotkey() {
    if (registeredHotkey) {
        globalShortcut.unregister(registeredHotkey);
        registeredHotkey = null;
    }
    const accel = String(config.muteHotkey || '').trim();
    if (!accel) return;
    try {
        const ok = globalShortcut.register(accel, () => toggleMicMuted('hotkey'));
        if (ok) {
            registeredHotkey = accel;
            writeLog('INFO', `Mute hotkey registered: ${accel}`);
        } else {
            writeLog('WARN', `Mute hotkey ${accel} is already used by another app; use the tray or on-screen button instead.`);
        }
    } catch (e) {
        writeLog('ERROR', `Invalid mute hotkey "${accel}": ${e.message}`);
    }
}

// ---------------------------------------------------------------------------
// Backend links (Agent Zero macready_bridge + Lemonade Server)
// ---------------------------------------------------------------------------
// All network calls run here in the main process instead of the renderer.
// That keeps index.html's Content-Security-Policy strict (no remote origins)
// and avoids browser CORS rules, since Node's fetch is not subject to them.
// Every function returns a plain { ok, status, data | error } object and never
// throws, so IPC callers always get a predictable result.

function trimSlash(url) {
    return String(url || '').replace(/\/+$/, '');
}

function bridgeUrl(handler) {
    return `${trimSlash(config.backendUrl)}/api/plugins/macready_bridge/${handler}`;
}

function bridgeHeaders() {
    return config.bridgeToken ? { 'X-MacReady-Token': String(config.bridgeToken) } : {};
}

async function httpJson(url, { method = 'GET', body, headers = {}, timeoutMs = 15000 } = {}) {
    try {
        const res = await fetch(url, {
            method,
            headers: {
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                ...headers
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(timeoutMs)
        });
        const text = await res.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch (_e) {
            data = { raw: text };
        }
        if (!res.ok) {
            return { ok: false, status: res.status, data, error: (data && data.error) || `HTTP ${res.status}` };
        }
        return { ok: true, status: res.status, data };
    } catch (e) {
        return { ok: false, status: 0, data: null, error: e.name === 'TimeoutError' ? 'Request timed out' : e.message };
    }
}

async function bridgeHealth() {
    return httpJson(bridgeUrl('health'), { headers: bridgeHeaders(), timeoutMs: 5000 });
}

// Sends a message to MacReady. Returns immediately (async_mode) with the
// context_id; progress is then read with bridgeStatus().
async function bridgeChat(message, { persist = true, contextId } = {}) {
    const text = String(message || '').trim();
    if (!text) return { ok: false, status: 0, data: null, error: 'message is required' };

    let ctx = contextId !== undefined ? contextId : config.contextId;
    const send = () => httpJson(bridgeUrl('chat'), {
        method: 'POST',
        headers: bridgeHeaders(),
        body: {
            message: text,
            context_id: ctx || '',
            agent_profile: config.agentProfile || '',
            async_mode: true
        },
        timeoutMs: 20000
    });

    let result = await send();
    // The saved conversation may no longer exist (e.g. container rebuilt):
    // start a fresh one automatically instead of failing.
    if (!result.ok && result.status === 404 && ctx) {
        writeLog('WARN', `Context ${ctx} not found on backend; starting a new conversation.`);
        ctx = '';
        result = await send();
    }

    if (result.ok && result.data && result.data.context_id) {
        ctx = result.data.context_id;
        if (persist && ctx !== config.contextId) {
            config.contextId = ctx;
            saveConfigToDisk();
        }
    }
    return result;
}

async function bridgeStatus(logFrom = 0, { contextId } = {}) {
    const ctx = contextId !== undefined ? contextId : config.contextId;
    if (!ctx) {
        return { ok: true, status: 200, data: { context_id: '', state: 'idle', running: false, paused: false, log_length: 0, logs: [], latest_response: null } };
    }
    return httpJson(bridgeUrl('status'), {
        method: 'POST',
        headers: bridgeHeaders(),
        body: { context_id: ctx, log_from: Math.max(0, Number(logFrom) || 0) },
        timeoutMs: 10000
    });
}

const CONTROL_ACTIONS = new Set(['stop', 'pause', 'resume', 'nudge', 'reset']);

async function bridgeControl(action, { contextId } = {}) {
    const act = String(action || '').toLowerCase();
    if (!CONTROL_ACTIONS.has(act)) return { ok: false, status: 0, data: null, error: `Unsupported action: ${action}` };
    const ctx = contextId !== undefined ? contextId : config.contextId;
    if (!ctx) return { ok: true, status: 200, data: { ok: true, action: act, note: 'no active conversation' } };
    return httpJson(bridgeUrl('control'), {
        method: 'POST',
        headers: bridgeHeaders(),
        body: { context_id: ctx, action: act },
        timeoutMs: 10000
    });
}

function newConversation() {
    config.contextId = '';
    saveConfigToDisk();
    sendToRenderer('macready:conversation-reset', {});
    writeLog('INFO', 'Started a new conversation');
    return { ok: true, status: 200, data: { context_id: '' } };
}

// Interrupt MacReady: stop the agent on the backend and tell the renderer to
// stop any speech that is currently playing.
async function stopAgent(source = 'app') {
    sendToRenderer('macready:stop-requested', { source });
    return bridgeControl('stop');
}

// Speech-to-text via Lemonade Server (Whisper). Refused while muted.
async function transcribeAudio(audio, { mimeType = 'audio/wav', filename = 'speech.wav' } = {}) {
    if (micMuted) return { ok: false, status: 0, data: null, error: 'muted' };
    if (!audio || !audio.byteLength) return { ok: false, status: 0, data: null, error: 'no audio' };
    try {
        const form = new FormData();
        form.append('file', new Blob([Buffer.from(audio)], { type: mimeType }), filename);
        form.append('model', config.sttModel);
        const res = await fetch(`${trimSlash(config.lemonadeUrl)}/audio/transcriptions`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(60000)
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) return { ok: false, status: res.status, data, error: (data && data.error && (data.error.message || data.error)) || `HTTP ${res.status}` };
        return { ok: true, status: res.status, data: { text: String((data && data.text) || '').trim() } };
    } catch (e) {
        return { ok: false, status: 0, data: null, error: e.name === 'TimeoutError' ? 'Transcription timed out' : e.message };
    }
}

// Text-to-speech via Lemonade Server (Kokoro). Returns WAV bytes.
async function synthesizeSpeech(text, { voice } = {}) {
    const input = String(text || '').trim();
    if (!input) return { ok: false, status: 0, data: null, error: 'text is required' };
    try {
        const res = await fetch(`${trimSlash(config.lemonadeUrl)}/audio/speech`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: config.ttsModel,
                input,
                voice: voice || config.ttsVoice,
                response_format: 'wav'
            }),
            signal: AbortSignal.timeout(60000)
        });
        if (!res.ok) {
            const errText = await res.text().catch(() => '');
            return { ok: false, status: res.status, data: null, error: errText || `HTTP ${res.status}` };
        }
        const audio = new Uint8Array(await res.arrayBuffer());
        return { ok: true, status: res.status, data: { audio, mimeType: res.headers.get('content-type') || 'audio/wav' } };
    } catch (e) {
        return { ok: false, status: 0, data: null, error: e.name === 'TimeoutError' ? 'Speech synthesis timed out' : e.message };
    }
}

// ---------------------------------------------------------------------------
// Windows Host Bridge (executes approved PowerShell commands for Agent Zero)
// ---------------------------------------------------------------------------
function truncateHostOutput(text, maxChars = 12000) {
    const s = String(text || '');
    if (s.length <= maxChars) return s;
    return s.slice(0, maxChars) + `\n...[truncated ${s.length - maxChars} chars]`;
}

function runPowerShellCommand(command, timeoutSec = 60) {
    return new Promise((resolve) => {
        const encoded = Buffer.from(String(command || ''), 'utf16le').toString('base64');
        const timeoutMs = Math.max(5000, Math.min(300000, (Number(timeoutSec) || 60) * 1000));
        execFile(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
            { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024, windowsHide: true },
            (err, stdout, stderr) => {
                if (err) {
                    const exitCode = typeof err.code === 'number' ? err.code : -1;
                    resolve({
                        ok: false,
                        exit_code: exitCode,
                        stdout: truncateHostOutput(stdout),
                        stderr: truncateHostOutput(stderr),
                        error: err.killed ? `Timed out after ${timeoutSec}s` : (stderr || err.message)
                    });
                    return;
                }
                resolve({
                    ok: true,
                    exit_code: 0,
                    stdout: truncateHostOutput(stdout),
                    stderr: truncateHostOutput(stderr),
                    error: ''
                });
            }
        );
    });
}

async function pollHostBridgeOnce() {
    if (!config.hostBridgeEnabled || hostPollBusy) return;
    hostPollBusy = true;
    try {
        const poll = await httpJson(bridgeUrl('host_poll'), { headers: bridgeHeaders(), timeoutMs: 4000 });
        if (!poll.ok || !poll.data || !poll.data.job) return;

        const job = poll.data.job;
        writeLog('INFO', `Host Bridge job ${job.job_id}: ${job.reason || job.command}`);

        let approved = true;
        if (config.hostBridgeRequireConfirm) {
            const resp = await dialog.showMessageBox(win && !win.isDestroyed() ? win : null, {
                type: 'question',
                buttons: ['Allow', 'Deny'],
                defaultId: 1,
                cancelId: 1,
                noLink: true,
                title: 'MacReady — Windows Host Command',
                message: job.reason || 'MacReady wants to run a PowerShell command on Windows 11 Pro:',
                detail: job.command
            });
            approved = (resp.response === 0);
        }

        let outcome;
        if (!approved) {
            outcome = { ok: false, exit_code: -1, stdout: '', stderr: '', error: 'Denied by user' };
            writeLog('WARN', `Host Bridge job ${job.job_id} denied by user`);
        } else {
            outcome = await runPowerShellCommand(job.command, job.timeout_sec);
            writeLog('INFO', `Host Bridge job ${job.job_id} finished (exit=${outcome.exit_code})`);
        }

        await httpJson(bridgeUrl('host_result'), {
            method: 'POST',
            headers: bridgeHeaders(),
            body: { job_id: job.job_id, ...outcome },
            timeoutMs: 10000
        });
    } catch (e) {
        writeLog('ERROR', `Host Bridge poll error: ${e.message}`);
    } finally {
        hostPollBusy = false;
    }
}

function startHostBridgePolling() {
    if (hostPollTimer) {
        clearInterval(hostPollTimer);
        hostPollTimer = null;
    }
    if (config.hostBridgeEnabled && !IS_SELFTEST) {
        hostPollTimer = setInterval(pollHostBridgeOnce, 1000);
    }
}

function getMenuTemplate() {
    return [
        {
            label: 'Mute Microphone',
            type: 'checkbox',
            checked: micMuted,
            accelerator: registeredHotkey || undefined,
            registerAccelerator: false,
            click: (item) => setMicMuted(item.checked, 'menu')
        },
        {
            label: 'Stop MacReady',
            click: () => { stopAgent('menu'); }
        },
        {
            label: 'New Conversation',
            click: () => newConversation()
        },
        {
            label: 'Windows Host Bridge',
            type: 'checkbox',
            checked: Boolean(config.hostBridgeEnabled),
            click: (item) => {
                config.hostBridgeEnabled = item.checked;
                saveConfigToDisk();
                startHostBridgePolling();
                if (win) win.webContents.send('config-updated', config);
            }
        },
        { type: 'separator' },
        {
            label: 'Settings...',
            click: () => openConfigurationUI()
        },
        { type: 'separator' },
        {
            label: 'Window Stacking',
            submenu: [
                {
                    label: 'Always on Top',
                    type: 'radio',
                    checked: config.stacking === 'top',
                    click: () => {
                        applyWindowStacking('top');
                        saveConfigToDisk();
                        if (win) win.webContents.send('config-updated', config);
                    }
                },
                {
                    label: 'Normal',
                    type: 'radio',
                    checked: config.stacking === 'normal',
                    click: () => {
                        applyWindowStacking('normal');
                        saveConfigToDisk();
                        if (win) win.webContents.send('config-updated', config);
                    }
                },
                {
                    label: 'Always on Bottom (Desktop Mode)',
                    type: 'radio',
                    checked: config.stacking === 'bottom',
                    click: () => {
                        applyWindowStacking('bottom');
                        saveConfigToDisk();
                        if (win) win.webContents.send('config-updated', config);
                    }
                }
            ]
        },
        {
            label: 'Lock Position',
            type: 'checkbox',
            checked: Boolean(config.lockPosition),
            click: (item) => {
                config.lockPosition = item.checked;
                saveConfigToDisk();
                if (win) win.webContents.send('config-updated', config);
            }
        },
        {
            label: 'Hide from Taskbar',
            type: 'checkbox',
            checked: Boolean(config.skipTaskbar),
            click: (item) => {
                config.skipTaskbar = item.checked;
                if (win) win.setSkipTaskbar(config.skipTaskbar);
                saveConfigToDisk();
                if (win) win.webContents.send('config-updated', config);
            }
        },
        {
            label: 'Launch on Windows Startup',
            type: 'checkbox',
            checked: Boolean(config.openAtLogin),
            click: (item) => {
                config.openAtLogin = item.checked;
                app.setLoginItemSettings({ openAtLogin: config.openAtLogin });
                saveConfigToDisk();
                if (win) win.webContents.send('config-updated', config);
            }
        },
        { type: 'separator' },
        {
            label: 'Quit MacReady',
            click: () => app.quit()
        }
    ];
}

function updateMenus() {
    if (!tray) return;
    const contextMenu = Menu.buildFromTemplate(getMenuTemplate());
    tray.setContextMenu(contextMenu);
}

function createTray() {
    const iconPath = path.join(__dirname, 'tray.png');
    if (fs.existsSync(iconPath)) {
        tray = new Tray(iconPath);
        updateTrayTooltip();
        tray.on('double-click', () => openConfigurationUI());
        updateMenus();
    }
}

app.on('second-instance', () => {
    openConfigurationUI();
});

// ---------------------------------------------------------------------------
// Self-test (MacReady.bat --selftest)
// ---------------------------------------------------------------------------
// Exercises every backend link with the same functions the UI uses, prints a
// pass/fail report, saves it to %APPDATA%\MacReady\selftest.json, and exits.
// No window or tray is created and the saved conversation is not touched.
async function runSelfTest() {
    const results = [];
    const record = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

    const health = await bridgeHealth();
    record('backend health', health.ok && health.data && health.data.ok, health.ok ? health.data : health.error);

    const tts = await synthesizeSpeech('MacReady self test. Systems are online.');
    record('lemonade text-to-speech', tts.ok && tts.data.audio.byteLength > 1000,
        tts.ok ? `${tts.data.audio.byteLength} bytes (${tts.data.mimeType})` : tts.error);

    if (tts.ok) {
        micMuted = true;
        const blocked = await transcribeAudio(tts.data.audio);
        record('mute blocks transcription', !blocked.ok && blocked.error === 'muted', blocked.error || 'was NOT blocked');
        micMuted = false;
        const stt = await transcribeAudio(tts.data.audio);
        record('lemonade speech-to-text', stt.ok && /macready|self test|online/i.test(stt.data.text), stt.ok ? stt.data.text : stt.error);
    }

    const chat = await bridgeChat('This is an automated MacReady self test. Reply with the single word READY.', { persist: false, contextId: '' });
    record('backend chat', chat.ok && chat.data && chat.data.context_id, chat.ok ? chat.data : chat.error);

    if (chat.ok && chat.data && chat.data.context_id) {
        const ctx = chat.data.context_id;
        const first = await bridgeStatus(0, { contextId: ctx });
        const logFrom = first.ok ? first.data.log_length : 0;
        let reply = null;
        let lastState = '';
        const deadline = Date.now() + 180000;
        while (Date.now() < deadline) {
            await new Promise((r) => setTimeout(r, 2000));
            const s = await bridgeStatus(logFrom, { contextId: ctx });
            if (!s.ok) { lastState = s.error; break; }
            lastState = s.data.state;
            if (s.data.latest_response && !s.data.running) { reply = s.data.latest_response; break; }
        }
        record('backend reply via status polling', Boolean(reply), reply || `no reply (last state: ${lastState})`);
        const stop = await bridgeControl('stop', { contextId: ctx });
        record('backend control (stop)', stop.ok, stop.ok ? stop.data : stop.error);
    }

    const allOk = results.every((r) => r.ok);
    const report = { timestamp: new Date().toISOString(), allOk, backendUrl: config.backendUrl, lemonadeUrl: config.lemonadeUrl, results };
    try {
        fs.mkdirSync(app.getPath('userData'), { recursive: true });
        fs.writeFileSync(path.join(app.getPath('userData'), 'selftest.json'), JSON.stringify(report, null, 2));
    } catch (_e) {}
    for (const r of results) {
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  ->  ${typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail)}`);
    }
    console.log(allOk ? 'SELFTEST: ALL PASSED' : 'SELFTEST: FAILURES FOUND');
    return allOk;
}

app.on('ready', () => {
    loadConfig();

    if (IS_SELFTEST) {
        runSelfTest()
            .then((allOk) => app.exit(allOk ? 0 : 1))
            .catch((e) => { console.error('SELFTEST crashed:', e); app.exit(2); });
        return;
    }

    if (config.debugLogging) {
        try {
            fs.mkdirSync(app.getPath('userData'), { recursive: true });
            fs.writeFileSync(getLogPath(), '');
        } catch (e) {}
    }

    // Enable native Windows WASAPI loopback audio capture via getDisplayMedia
    session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
        desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
            callback({ video: sources[0], audio: 'loopback' });
        }).catch((err) => {
            writeLog('ERROR', `DisplayMediaRequestHandler failed: ${err.message}`);
            callback({});
        });
    });

    const size = Math.max(250, Math.min(1200, Number(config.size) || 600));
    const pos = clampPositionToDisplays(config.x, config.y, size);

    win = new BrowserWindow({
        width: size,
        height: size,
        x: pos.x,
        y: pos.y,
        frame: false,
        transparent: true,
        resizable: false,
        skipTaskbar: Boolean(config.skipTaskbar),
        alwaysOnTop: config.stacking === 'top',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    win.on('moved', () => {
        if (!win || win.isDestroyed()) return;
        clearTimeout(moveTimeout);
        moveTimeout = setTimeout(() => {
            if (!win || win.isDestroyed()) return;
            const [x, y] = win.getPosition();
            config.x = x;
            config.y = y;
            saveConfigToDisk();
        }, 300);
    });

    win.webContents.on('context-menu', () => {
        const menu = Menu.buildFromTemplate(getMenuTemplate());
        menu.popup(win);
    });

    win.once('ready-to-show', () => {
        win.show();
        applyWindowStacking(config.stacking);
    });

    win.loadFile('index.html');

    micMuted = Boolean(config.startMuted);
    createTray();
    registerMuteHotkey();
    updateMenus();
    startHostBridgePolling();
});

ipcMain.handle('get-initial-state', () => {
    let accentColor = '0078d7';
    try {
        accentColor = systemPreferences.getAccentColor();
    } catch (e) {}
    return { config, accentColor };
});

ipcMain.on('save-config', (_e, partial) => {
    const prevSkipTaskbar = config.skipTaskbar;
    const prevHotkey = config.muteHotkey;
    config = { ...config, ...partial };
    if (win && !win.isDestroyed() && config.skipTaskbar !== prevSkipTaskbar) {
        win.setSkipTaskbar(Boolean(config.skipTaskbar));
    }
    if (config.muteHotkey !== prevHotkey) {
        registerMuteHotkey();
    }
    saveConfigToDisk();
    startHostBridgePolling();
    updateMenus();
});

ipcMain.on('set-stacking', (_e, mode) => {
    applyWindowStacking(mode);
    saveConfigToDisk();
});

ipcMain.on('set-size', (_e, newSize) => {
    const size = Math.max(250, Math.min(1200, Number(newSize) || 600));
    config.size = size;
    if (win && !win.isDestroyed()) {
        const [cx, cy] = win.getPosition();
        const [cw, ch] = win.getSize();
        const nx = Math.round(cx + (cw - size) / 2);
        const ny = Math.round(cy + (ch - size) / 2);
        win.setBounds({ x: nx, y: ny, width: size, height: size });
        config.x = nx;
        config.y = ny;
    }
    saveConfigToDisk();
});

ipcMain.on('set-open-at-login', (_e, enabled) => {
    config.openAtLogin = Boolean(enabled);
    app.setLoginItemSettings({ openAtLogin: config.openAtLogin });
    saveConfigToDisk();
    updateMenus();
});

ipcMain.on('set-configuring', (_e, open) => {
    isConfiguring = Boolean(open);
    applyWindowStacking(config.stacking);
});

ipcMain.on('renderer-log', (_e, { level, message }) => {
    writeLog(level || 'LOG', message || '');
});

// --- MacReady IPC (exposed to the renderer as window.macreadyAPI) ---
ipcMain.handle('macready:get-state', () => ({
    muted: micMuted,
    hotkey: registeredHotkey,
    contextId: config.contextId,
    agentProfile: config.agentProfile,
    backendUrl: config.backendUrl,
    lemonadeUrl: config.lemonadeUrl
}));
ipcMain.handle('macready:set-muted', (_e, muted) => setMicMuted(muted, 'ui'));
ipcMain.handle('macready:toggle-muted', () => toggleMicMuted('ui'));
ipcMain.handle('macready:health', () => bridgeHealth());
ipcMain.handle('macready:chat', (_e, message) => bridgeChat(message));
ipcMain.handle('macready:status', (_e, logFrom) => bridgeStatus(logFrom));
ipcMain.handle('macready:control', (_e, action) => bridgeControl(action));
ipcMain.handle('macready:stop', () => stopAgent('ui'));
ipcMain.handle('macready:new-conversation', () => newConversation());
ipcMain.handle('macready:transcribe', (_e, audio, opts) => transcribeAudio(audio, opts || {}));
ipcMain.handle('macready:speak', (_e, text, opts) => synthesizeSpeech(text, opts || {}));

app.on('will-quit', () => {
    if (bottomInterval) {
        clearInterval(bottomInterval);
    }
    if (hostPollTimer) {
        clearInterval(hostPollTimer);
    }
    globalShortcut.unregisterAll();
});
