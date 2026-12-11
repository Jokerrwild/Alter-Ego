const { contextBridge, ipcRenderer } = require('electron');

// Original visualizer API (kept unchanged so the existing sphere and settings UI keep working).
contextBridge.exposeInMainWorld('visualizerAPI', {
    getInitialState: () => ipcRenderer.invoke('get-initial-state'),
    saveConfig: (partial) => ipcRenderer.send('save-config', partial),
    setStacking: (mode) => ipcRenderer.send('set-stacking', mode),
    setSize: (size) => ipcRenderer.send('set-size', size),
    setOpenAtLogin: (enabled) => ipcRenderer.send('set-open-at-login', enabled),
    setConfiguring: (isOpen) => ipcRenderer.send('set-configuring', isOpen),
    log: (level, message) => ipcRenderer.send('renderer-log', { level, message }),
    onConfigUpdated: (cb) => ipcRenderer.on('config-updated', (_e, cfg) => cb(cfg)),
    onOpenSettings: (cb) => ipcRenderer.on('open-settings', () => cb())
});

// Subscribe helper: returns an unsubscribe function so the renderer can clean up listeners.
function subscribe(channel, cb) {
    const handler = (_e, payload) => cb(payload);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
}

// MacReady API. Every call is proxied through the main process (see main.js),
// which talks to Agent Zero (macready_bridge) and Lemonade Server. All calls
// resolve to { ok, status, data | error } and never reject.
contextBridge.exposeInMainWorld('macreadyAPI', {
    // State & always-listening microphone control
    getState: () => ipcRenderer.invoke('macready:get-state'),
    setMuted: (muted) => ipcRenderer.invoke('macready:set-muted', Boolean(muted)),
    toggleMuted: () => ipcRenderer.invoke('macready:toggle-muted'),
    onMuteChanged: (cb) => subscribe('macready:mute-changed', cb),

    // Agent Zero (macready_bridge plugin)
    health: () => ipcRenderer.invoke('macready:health'),
    chat: (message) => ipcRenderer.invoke('macready:chat', String(message || '')),
    status: (logFrom = 0) => ipcRenderer.invoke('macready:status', Number(logFrom) || 0),
    control: (action) => ipcRenderer.invoke('macready:control', String(action || '')),
    stop: () => ipcRenderer.invoke('macready:stop'),
    newConversation: () => ipcRenderer.invoke('macready:new-conversation'),
    onStopRequested: (cb) => subscribe('macready:stop-requested', cb),
    onConversationReset: (cb) => subscribe('macready:conversation-reset', cb),

    // Lemonade Server speech
    // audio: ArrayBuffer or Uint8Array (WAV recommended); opts: { mimeType, filename }
    transcribe: (audio, opts = {}) => ipcRenderer.invoke('macready:transcribe', audio, opts),
    // resolves to { ok, data: { audio: Uint8Array, mimeType } }
    speak: (text, opts = {}) => ipcRenderer.invoke('macready:speak', String(text || ''), opts)
});
