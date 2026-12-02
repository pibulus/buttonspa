// ===================================================================
// NON-VOICE ACTION MODE RENDERERS (Webhook, Log, Shortcut/Link)
// Shared by both hosted /b/[id] PWAs and downloaded standalone HTML.
// ===================================================================

import {
  ButtonActionConfig,
  sanitizeActionLinkUrl,
  sanitizeWebhookUrl,
} from "../../../types/customization.ts";

export interface ModeTemplateParts {
  extraCSS: string;
  initialStatus: string;
  bodyMarkup: string;
  script: string;
}

interface ModeContext {
  buttonId: string;
  appName: string;
  historyKey: string;
  action: ButtonActionConfig;
}

export function getActionModeTemplate(ctx: ModeContext): ModeTemplateParts {
  switch (ctx.action.mode) {
    case "webhook":
      return buildWebhookMode(ctx);
    case "log":
      return buildLogMode(ctx);
    case "link":
      return buildLinkMode(ctx);
    default:
      throw new Error(`Unsupported non-voice mode: ${ctx.action.mode}`);
  }
}

function buildWebhookMode(ctx: ModeContext): ModeTemplateParts {
  const safeUrl = sanitizeWebhookUrl(ctx.action.webhookUrl);
  const method = ctx.action.webhookMethod === "GET" ? "GET" : "POST";
  const wantsNote = ctx.action.webhookInput === "note";
  const needsAuth = Boolean(ctx.action.webhookNeedsAuth);
  const noCors = Boolean(ctx.action.webhookNoCors);
  const payload = ctx.action.webhookPayload || "";
  const tokenKey = `buttonspa-token-${ctx.historyKey}`;

  let hostHint = "No endpoint configured";
  if (safeUrl) {
    try {
      const parsed = new URL(safeUrl);
      hostHint = `${method} · ${parsed.host}${parsed.pathname}`.slice(0, 64);
    } catch {
      hostHint = method;
    }
  }

  const extraCSS = `
        .action-target-pill {
            margin-top: var(--space-2);
            display: inline-block;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            padding: 5px 12px;
            border: 2px solid rgba(17, 18, 21, 0.35);
            border-radius: 999px;
            background: rgba(255, 250, 242, 0.9);
            color: var(--ink-soft);
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 12px;
            font-weight: 700;
        }
        .action-input-wrap {
            width: 100%;
            margin-top: var(--space-3);
        }
        .action-input {
            width: 100%;
            min-height: 48px;
            padding: 12px 14px;
            border: 3px solid var(--ink);
            border-radius: 16px;
            background: #fffdf7;
            color: var(--ink);
            font: 700 15px/1.3 ui-sans-serif, system-ui, sans-serif;
            box-shadow: 4px 4px 0 rgba(17, 18, 21, 0.8);
        }
        .action-input:focus {
            outline: 4px solid rgba(244, 192, 213, 0.65);
        }
        .auth-card {
            width: 100%;
            margin-top: var(--space-3);
            padding: 14px;
            border: 3px solid var(--ink);
            border-radius: 18px;
            background: #fffaf2;
            box-shadow: 4px 4px 0 rgba(17, 18, 21, 0.82);
            text-align: left;
        }
        .auth-card-title {
            margin: 0 0 6px;
            font-size: 14px;
            font-weight: 900;
        }
        .auth-card-copy {
            margin: 0 0 10px;
            font-size: 12px;
            font-weight: 600;
            color: var(--ink-soft);
        }
        .auth-row {
            display: flex;
            gap: 8px;
        }
        .auth-input {
            flex: 1;
            min-width: 0;
            min-height: 44px;
            padding: 8px 12px;
            border: 2px solid var(--ink);
            border-radius: 12px;
            background: white;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 13px;
        }
        .auth-status-bar {
            width: 100%;
            margin-top: var(--space-2);
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            font-size: 12px;
            font-weight: 800;
            color: var(--ink-soft);
        }
        .auth-link-btn {
            border: 0;
            background: transparent;
            color: #be185d;
            font: inherit;
            font-weight: 900;
            text-decoration: underline;
            cursor: pointer;
            padding: 4px;
        }
  `;

  const bodyMarkup = `
        <div class="action-target-pill" title="${escapeHTML(safeUrl)}">${
    escapeHTML(hostHint)
  }</div>
        ${
    wantsNote
      ? `
        <div class="action-input-wrap">
            <input
                id="action-note"
                class="action-input"
                type="text"
                placeholder="Quick note to send with this tap..."
                aria-label="Quick note to send"
            />
        </div>
        `
      : ""
  }
        ${
    needsAuth
      ? `
        <div id="auth-setup" class="auth-card hidden">
            <p class="auth-card-title">Device Bearer Token</p>
            <p class="auth-card-copy">Saved only in this browser's localStorage — never put in the link.</p>
            <div class="auth-row">
                <input id="auth-token-input" class="auth-input" type="password" placeholder="Paste token..." aria-label="Bearer token" />
                <button type="button" class="secondary-action" style="flex:0 0 auto;min-height:44px;padding:8px 14px;" onclick="saveDeviceToken()">Save</button>
            </div>
        </div>
        <div id="auth-saved-bar" class="auth-status-bar hidden">
            <span>Token saved on this device</span>
            <button type="button" class="auth-link-btn" onclick="openTokenEditor()">Change</button>
            <button type="button" class="auth-link-btn" onclick="clearDeviceToken()">Clear</button>
        </div>
        `
      : ""
  }
        <div id="transcript" class="output-card hidden">
            <div class="output-header">
                <div>
                    <h3 id="output-title" class="output-title">Response</h3>
                    <p id="output-subtitle" class="output-subtitle">Last webhook result.</p>
                </div>
                <span id="output-state" class="output-pill">Sent</span>
            </div>
            <p id="output-error-text" class="output-error-text hidden" role="alert"></p>
            <textarea id="transcript-text" class="output-text" aria-label="Webhook response" readonly></textarea>
            <div id="output-actions" class="output-actions">
                <button type="button" onclick="copyWebhookOutput(this)" class="secondary-action">Copy</button>
            </div>
        </div>
        <section id="history-card" class="history-card hidden">
            <button type="button" id="history-toggle" class="history-toggle" onclick="toggleHistory()" aria-expanded="false">
                <span id="history-toggle-label">History</span>
                <span class="history-toggle-caret" aria-hidden="true">▾</span>
            </button>
            <div id="history-body" class="history-body">
                <div class="history-clear-row">
                    <button type="button" class="history-clear" onclick="clearHistory()">Clear all</button>
                </div>
                <ul id="history-list" class="history-list"></ul>
            </div>
        </section>
  `;

  const script = `
        const button = document.getElementById(${jsonForScript(ctx.buttonId)});
        const status = document.getElementById('status');
        const noteInput = document.getElementById('action-note');
        const transcriptDiv = document.getElementById('transcript');
        const transcriptText = document.getElementById('transcript-text');
        const outputErrorText = document.getElementById('output-error-text');
        const outputActions = document.getElementById('output-actions');
        const outputState = document.getElementById('output-state');
        const historyCard = document.getElementById('history-card');
        const historyToggleLabel = document.getElementById('history-toggle-label');
        const historyList = document.getElementById('history-list');

        const WEBHOOK_URL = ${jsonForScript(safeUrl)};
        const WEBHOOK_METHOD = ${jsonForScript(method)};
        const WEBHOOK_PAYLOAD = ${jsonForScript(payload)};
        const WEBHOOK_NEEDS_AUTH = ${needsAuth ? "true" : "false"};
        const WEBHOOK_NO_CORS = ${noCors ? "true" : "false"};
        const APP_LABEL = ${jsonForScript(ctx.appName)};
        const HISTORY_KEY = ${jsonForScript(ctx.historyKey)};
        const TOKEN_KEY = ${jsonForScript(tokenKey)};
        let isBusy = false;
        let lastOutputText = '';

        function handleMouseDown() {
            button.classList.add('button-pressed');
            button.classList.remove('button-released');
        }
        function handleMouseUp() {
            button.classList.remove('button-pressed');
            button.classList.add('button-released');
        }

        function getStoredToken() {
            try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
        }
        function syncAuthUI() {
            if (!WEBHOOK_NEEDS_AUTH) return;
            const setup = document.getElementById('auth-setup');
            const bar = document.getElementById('auth-saved-bar');
            const hasToken = Boolean(getStoredToken());
            if (setup) setup.classList.toggle('hidden', hasToken);
            if (bar) bar.classList.toggle('hidden', !hasToken);
        }
        function saveDeviceToken() {
            const input = document.getElementById('auth-token-input');
            const val = (input?.value || '').trim();
            if (!val) return;
            try { localStorage.setItem(TOKEN_KEY, val); } catch {}
            if (input) input.value = '';
            syncAuthUI();
            status.textContent = 'Token saved — tap button to fire';
        }
        function openTokenEditor() {
            const setup = document.getElementById('auth-setup');
            const bar = document.getElementById('auth-saved-bar');
            if (setup) setup.classList.remove('hidden');
            if (bar) bar.classList.add('hidden');
        }
        function clearDeviceToken() {
            try { localStorage.removeItem(TOKEN_KEY); } catch {}
            syncAuthUI();
            status.textContent = 'Token cleared';
        }

        function showResult(text, pill, isError) {
            lastOutputText = text;
            transcriptDiv.classList.remove('hidden');
            transcriptDiv.classList.toggle('is-error', Boolean(isError));
            outputState.textContent = pill;
            if (isError) {
                outputErrorText.textContent = text;
                outputErrorText.classList.remove('hidden');
                transcriptText.classList.add('hidden');
                outputActions.classList.add('hidden');
            } else {
                outputErrorText.classList.add('hidden');
                transcriptText.classList.remove('hidden');
                transcriptText.value = text;
                outputActions.classList.remove('hidden');
            }
        }

        function loadHistory() {
            try {
                const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
                return Array.isArray(parsed) ? parsed : [];
            } catch { return []; }
        }
        function saveHistory(entry) {
            try {
                const next = [entry, ...loadHistory()].slice(0, 40);
                localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
                renderHistory();
            } catch {}
        }
        function clearHistory() {
            try { localStorage.setItem(HISTORY_KEY, '[]'); } catch {}
            renderHistory();
        }
        function toggleHistory() {
            if (!historyCard) return;
            const open = historyCard.classList.toggle('is-open');
            const btn = document.getElementById('history-toggle');
            if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
        function renderHistory() {
            const items = loadHistory();
            if (!items.length) {
                historyCard.classList.add('hidden');
                historyList.innerHTML = '';
                return;
            }
            historyCard.classList.remove('hidden');
            historyToggleLabel.textContent = 'History (' + items.length + ')';
            historyList.innerHTML = '';
            items.forEach((item) => {
                const li = document.createElement('li');
                li.className = 'history-entry';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'history-entry-main';
                btn.onclick = () => showResult(item.detail || item.summary, item.status || 'Sent', Boolean(item.error));
                const t = document.createElement('p');
                t.className = 'history-entry-time';
                t.textContent = new Date(item.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' · ' + (item.status || 'Sent');
                const p = document.createElement('p');
                p.className = 'history-entry-preview';
                p.textContent = item.summary || '';
                btn.appendChild(t);
                btn.appendChild(p);
                li.appendChild(btn);
                historyList.appendChild(li);
            });
        }

        function copyWebhookOutput(trigger) {
            if (!lastOutputText) return;
            navigator.clipboard.writeText(lastOutputText).then(() => {
                const orig = trigger.textContent;
                trigger.textContent = 'Copied';
                setTimeout(() => { trigger.textContent = orig; }, 1500);
            }).catch(() => {});
        }

        async function handleButtonClick() {
            if (isBusy) return;
            if (!WEBHOOK_URL) {
                showResult('No webhook URL configured for this button.', 'Missing URL', true);
                return;
            }
            const token = getStoredToken();
            if (WEBHOOK_NEEDS_AUTH && !token) {
                openTokenEditor();
                status.textContent = 'Save your device Bearer token first';
                return;
            }

            isBusy = true;
            button.disabled = true;
            button.setAttribute('aria-busy', 'true');
            status.textContent = 'Firing webhook...';
            try { navigator.vibrate?.(20); } catch {}

            const note = (noteInput?.value || '').trim();
            const timestamp = new Date().toISOString();
            const interpolate = (tpl) => tpl
                .replaceAll('{{note}}', note)
                .replaceAll('{{timestamp}}', timestamp)
                .replaceAll('{{label}}', APP_LABEL);

            let targetUrl = WEBHOOK_URL;
            let body = undefined;
            const headers = {};
            if (WEBHOOK_NEEDS_AUTH && token && !WEBHOOK_NO_CORS) {
                headers['Authorization'] = 'Bearer ' + token;
            }

            if (WEBHOOK_METHOD === 'POST') {
                const filled = WEBHOOK_PAYLOAD.trim()
                    ? interpolate(WEBHOOK_PAYLOAD)
                    : JSON.stringify({ event: 'button_tap', label: APP_LABEL, ...(note ? { note } : {}), timestamp });
                body = filled;
                if (!WEBHOOK_NO_CORS) {
                    const trimmed = filled.trim();
                    const isJson = (trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'));
                    headers['Content-Type'] = isJson ? 'application/json' : 'text/plain; charset=utf-8';
                }
            } else if (note) {
                const u = new URL(WEBHOOK_URL);
                u.searchParams.set('note', note);
                targetUrl = u.toString();
            }

            try {
                const res = await fetch(targetUrl, {
                    method: WEBHOOK_METHOD,
                    headers: WEBHOOK_NO_CORS ? undefined : headers,
                    body,
                    mode: WEBHOOK_NO_CORS ? 'no-cors' : 'cors',
                });
                if (noteInput) noteInput.value = '';
                if (WEBHOOK_NO_CORS || res.type === 'opaque') {
                    const detail = 'Fired ' + WEBHOOK_METHOD + ' (no-cors)\\n' + targetUrl + '\\n' + timestamp;
                    status.textContent = 'Sent!';
                    showResult(detail, 'Sent', false);
                    saveHistory({ timestamp: Date.now(), status: 'Sent', summary: note || targetUrl, detail });
                } else {
                    const text = (await res.text()).slice(0, 2000);
                    const detail = 'HTTP ' + res.status + ' ' + res.statusText + '\\n' + (text || '(empty body)');
                    status.textContent = res.ok ? 'Webhook OK (' + res.status + ')' : 'Error ' + res.status;
                    showResult(detail, String(res.status), !res.ok);
                    saveHistory({ timestamp: Date.now(), status: String(res.status), summary: note || text || res.statusText, detail, error: !res.ok });
                }
                try { navigator.vibrate?.([15, 30, 15]); } catch {}
            } catch (err) {
                const msg = (err && err.message ? err.message : 'Request failed') + '\\n\\nIf this endpoint blocks browser CORS, recreate the button with "Fire & forget (skip CORS)" enabled.';
                status.textContent = 'Could not reach webhook';
                showResult(msg, 'Blocked', true);
                saveHistory({ timestamp: Date.now(), status: 'Error', summary: err?.message || 'Failed', detail: msg, error: true });
            } finally {
                isBusy = false;
                button.disabled = false;
                button.setAttribute('aria-busy', 'false');
            }
        }

        syncAuthUI();
        renderHistory();
  `;

  return {
    extraCSS,
    initialStatus: safeUrl ? "Tap to fire webhook" : "No webhook URL set",
    bodyMarkup,
    script,
  };
}

function buildLogMode(ctx: ModeContext): ModeTemplateParts {
  const unit = (ctx.action.logUnit || "tap").trim() || "tap";
  const withNote = Boolean(ctx.action.logWithNote);

  const extraCSS = `
        .counter-strip {
            width: 100%;
            margin-top: var(--space-4);
            padding: 16px;
            border: var(--card-border);
            border-radius: var(--card-radius);
            background: #fffaf2;
            box-shadow: var(--card-shadow);
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            text-align: center;
        }
        .counter-metric-val {
            font-size: 32px;
            font-weight: 900;
            line-height: 1;
            color: var(--ink);
        }
        .counter-metric-label {
            margin-top: 4px;
            font-size: 12px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: var(--ink-soft);
        }
        .action-input-wrap {
            width: 100%;
            margin-top: var(--space-3);
        }
        .action-input {
            width: 100%;
            min-height: 48px;
            padding: 12px 14px;
            border: 3px solid var(--ink);
            border-radius: 16px;
            background: #fffdf7;
            color: var(--ink);
            font: 700 15px/1.3 ui-sans-serif, system-ui, sans-serif;
            box-shadow: 4px 4px 0 rgba(17, 18, 21, 0.8);
        }
        .log-toolbar {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 12px;
        }
        .log-toolbar button {
            flex: 1 1 auto;
            min-height: 40px;
            padding: 8px 10px;
            border: 2px solid var(--ink);
            border-radius: 10px;
            background: white;
            color: var(--ink);
            font-size: 12px;
            font-weight: 900;
            cursor: pointer;
        }
        .log-toolbar .log-danger {
            color: #991b1b;
        }
  `;

  const bodyMarkup = `
        ${
    withNote
      ? `
        <div class="action-input-wrap">
            <input id="log-note-input" class="action-input" type="text" placeholder="Optional note before tapping..." aria-label="Optional log note" />
        </div>
        `
      : ""
  }
        <section class="counter-strip" aria-live="polite">
            <div>
                <div id="today-count" class="counter-metric-val">0</div>
                <div class="counter-metric-label">Today (${
    escapeHTML(unit)
  }s)</div>
            </div>
            <div>
                <div id="total-count" class="counter-metric-val">0</div>
                <div class="counter-metric-label">All time</div>
            </div>
        </section>
        <section id="history-card" class="history-card is-open hidden">
            <button type="button" id="history-toggle" class="history-toggle" onclick="toggleHistory()" aria-expanded="true">
                <span id="history-toggle-label">Log</span>
                <span class="history-toggle-caret" aria-hidden="true">▾</span>
            </button>
            <div id="history-body" class="history-body">
                <div class="log-toolbar">
                    <button type="button" onclick="undoLast()">Undo last</button>
                    <button type="button" onclick="copyLog(this)">Copy log</button>
                    <button type="button" onclick="exportCsv()">Export CSV</button>
                    <button type="button" class="log-danger" onclick="clearLog()">Clear</button>
                </div>
                <ul id="history-list" class="history-list"></ul>
            </div>
        </section>
  `;

  const script = `
        const button = document.getElementById(${jsonForScript(ctx.buttonId)});
        const status = document.getElementById('status');
        const noteInput = document.getElementById('log-note-input');
        const todayCountEl = document.getElementById('today-count');
        const totalCountEl = document.getElementById('total-count');
        const historyCard = document.getElementById('history-card');
        const historyToggleLabel = document.getElementById('history-toggle-label');
        const historyList = document.getElementById('history-list');

        const LOG_KEY = ${jsonForScript(ctx.historyKey)};
        const LOG_UNIT = ${jsonForScript(unit)};
        const APP_LABEL = ${jsonForScript(ctx.appName)};

        function handleMouseDown() {
            button.classList.add('button-pressed');
            button.classList.remove('button-released');
        }
        function handleMouseUp() {
            button.classList.remove('button-pressed');
            button.classList.add('button-released');
        }

        function loadEntries() {
            try {
                const parsed = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
                return Array.isArray(parsed) ? parsed : [];
            } catch { return []; }
        }
        function writeEntries(entries) {
            try { localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(0, 500))); } catch {}
        }

        function handleButtonClick() {
            const note = (noteInput?.value || '').trim();
            const entries = loadEntries();
            entries.unshift({
                id: 'l-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                timestamp: Date.now(),
                note,
            });
            writeEntries(entries);
            if (noteInput) noteInput.value = '';
            try { navigator.vibrate?.(25); } catch {}
            status.textContent = 'Logged ' + LOG_UNIT + ' at ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
            render();
        }

        function undoLast() {
            const entries = loadEntries();
            if (!entries.length) return;
            entries.shift();
            writeEntries(entries);
            status.textContent = 'Undid last tap';
            render();
        }
        function deleteEntry(id) {
            writeEntries(loadEntries().filter((e) => e.id !== id));
            render();
        }
        function clearLog() {
            writeEntries([]);
            status.textContent = 'Log cleared';
            render();
        }
        function toggleHistory() {
            const open = historyCard.classList.toggle('is-open');
            const btn = document.getElementById('history-toggle');
            if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }

        function copyLog(trigger) {
            const entries = loadEntries();
            const text = entries.map((e) =>
                new Date(e.timestamp).toLocaleString() + (e.note ? ' — ' + e.note : ' — ' + LOG_UNIT)
            ).join('\\n');
            if (!text) return;
            navigator.clipboard.writeText(text).then(() => {
                const orig = trigger.textContent;
                trigger.textContent = 'Copied!';
                setTimeout(() => { trigger.textContent = orig; }, 1500);
            }).catch(() => {});
        }

        function exportCsv() {
            const entries = loadEntries();
            if (!entries.length) return;
            const esc = (v) => '"' + String(v || '').replace(/"/g, '""') + '"';
            const rows = ['timestamp,local_time,unit,note'].concat(
                entries.map((e) => [
                    esc(new Date(e.timestamp).toISOString()),
                    esc(new Date(e.timestamp).toLocaleString()),
                    esc(LOG_UNIT),
                    esc(e.note || ''),
                ].join(','))
            );
            const blob = new Blob([rows.join('\\n')], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = APP_LABEL.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-log.csv';
            a.click();
            URL.revokeObjectURL(url);
        }

        function render() {
            const entries = loadEntries();
            const todayStr = new Date().toDateString();
            const todayCount = entries.filter((e) => new Date(e.timestamp).toDateString() === todayStr).length;
            todayCountEl.textContent = String(todayCount);
            totalCountEl.textContent = String(entries.length);

            if (!entries.length) {
                historyCard.classList.add('hidden');
                historyList.innerHTML = '';
                return;
            }
            historyCard.classList.remove('hidden');
            historyToggleLabel.textContent = 'Log (' + entries.length + ')';
            historyList.innerHTML = '';

            entries.slice(0, 60).forEach((entry) => {
                const li = document.createElement('li');
                li.className = 'history-entry';
                const row = document.createElement('div');
                row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;';
                const left = document.createElement('div');
                left.style.minWidth = '0';
                const time = document.createElement('p');
                time.className = 'history-entry-time';
                time.textContent = new Date(entry.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
                const label = document.createElement('p');
                label.className = 'history-entry-preview';
                label.textContent = entry.note || LOG_UNIT;
                left.appendChild(time);
                left.appendChild(label);

                const del = document.createElement('button');
                del.type = 'button';
                del.textContent = '×';
                del.setAttribute('aria-label', 'Delete entry');
                del.style.cssText = 'border:2px solid #111215;border-radius:8px;background:white;color:#991b1b;width:32px;height:32px;font-weight:900;cursor:pointer;flex-shrink:0;';
                del.onclick = () => deleteEntry(entry.id);

                row.appendChild(left);
                row.appendChild(del);
                li.appendChild(row);
                historyList.appendChild(li);
            });
        }

        render();
  `;

  return {
    extraCSS,
    initialStatus: `Tap to log 1 ${unit}`,
    bodyMarkup,
    script,
  };
}

function buildLinkMode(ctx: ModeContext): ModeTemplateParts {
  const safeUrl = sanitizeActionLinkUrl(ctx.action.linkUrl);
  const newTab = ctx.action.linkNewTab !== false;

  const extraCSS = `
        .link-target-pill {
            margin-top: var(--space-3);
            display: inline-block;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            padding: 6px 14px;
            border: 2px solid rgba(17, 18, 21, 0.35);
            border-radius: 999px;
            background: rgba(255, 250, 242, 0.92);
            color: var(--ink-soft);
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 12px;
            font-weight: 700;
        }
  `;

  const bodyMarkup = `
        <div class="link-target-pill" title="${escapeHTML(safeUrl)}">${
    escapeHTML(safeUrl || "No destination URL set")
  }</div>
  `;

  const script = `
        const button = document.getElementById(${jsonForScript(ctx.buttonId)});
        const status = document.getElementById('status');
        const TARGET_URL = ${jsonForScript(safeUrl)};
        const OPEN_NEW_TAB = ${newTab ? "true" : "false"};
        const SAFE_SCHEMES = ['https:', 'http:', 'shortcuts:', 'mailto:', 'tel:', 'sms:'];

        function handleMouseDown() {
            button.classList.add('button-pressed');
            button.classList.remove('button-released');
        }
        function handleMouseUp() {
            button.classList.remove('button-pressed');
            button.classList.add('button-released');
        }

        function handleButtonClick() {
            if (!TARGET_URL) {
                status.textContent = 'No link configured for this button';
                return;
            }
            let parsed;
            try { parsed = new URL(TARGET_URL); } catch {
                status.textContent = 'Invalid destination URL';
                return;
            }
            if (!SAFE_SCHEMES.includes(parsed.protocol)) {
                status.textContent = 'Blocked unsupported URL scheme';
                return;
            }
            try { navigator.vibrate?.(20); } catch {}
            status.textContent = 'Opening...';
            const isWeb = parsed.protocol === 'https:' || parsed.protocol === 'http:';
            if (isWeb && OPEN_NEW_TAB) {
                window.open(TARGET_URL, '_blank', 'noopener,noreferrer');
                setTimeout(() => { status.textContent = 'Tap to open'; }, 1200);
            } else {
                window.location.href = TARGET_URL;
            }
        }
  `;

  return {
    extraCSS,
    initialStatus: safeUrl ? "Tap to open" : "No destination URL set",
    bodyMarkup,
    script,
  };
}

function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003C")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
