import { normalizeFirebaseError } from './errors.js?v=qa-polish-1';

const MAX_VISIBLE = 30;
const MAX_TEXT = 120;
const MAX_NAME = 16;
const SEND_COOLDOWN_MS = 1500;
const ALLOWED_STATUS = { ready: 'Ready', mining: 'Mining', afk: 'AFK' };

export function installTownChat(runtime) {
    const panel = document.getElementById('town-chat-panel');
    const toggleBtn = document.getElementById('btn-town-chat-toggle');
    const bodyEl = document.getElementById('town-chat-body');
    const listEl = document.getElementById('town-chat-list');
    const formEl = document.getElementById('town-chat-form');
    const inputEl = document.getElementById('town-chat-input');
    const sendBtn = document.getElementById('btn-town-chat-send');
    const statusEl = document.getElementById('town-chat-status');
    const caretEl = document.getElementById('town-chat-caret');
    const closeBtn = document.getElementById('btn-town-chat-close');
    if (!panel || !toggleBtn || !bodyEl || !listEl || !formEl || !inputEl || !sendBtn || !statusEl) return;

    let backend = null;
    let unsubscribeFn = null;
    let messages = [];
    let isOpen = !window.matchMedia('(max-width: 640px)').matches;
    let isConnected = false;
    let lastSendAt = 0;
    let cooldownTimer = null;
    let hintTimer = null;

    const normalizeText = (val) => String(val || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
    const normalizeName = (val) => String(val || 'Player').trim().slice(0, MAX_NAME) || 'Player';
    const normalizeStatus = (val) => ALLOWED_STATUS[String(val || '').trim().toLowerCase()] || '';

    function showStatus(text, isError) {
        clearTimeout(hintTimer);
        statusEl.textContent = text;
        statusEl.className = 'town-chat-status ' + (isError ? 'is-offline' : 'is-online');
        if (isError) {
            hintTimer = setTimeout(renderStatus, 3500);
        }
    }

    function renderStatus() {
        clearTimeout(hintTimer);
        const hasUser = !!(backend && backend.getCurrentUser && backend.getCurrentUser());
        if (!backend || !backend.rtdb || !hasUser) {
            showStatus('Chat offline - sign in', true);
        } else if (!isConnected) {
            showStatus('Chat offline', true);
        } else {
            showStatus('Connected', false);
        }
    }

    function renderMessages() {
        const recent = messages.slice(-MAX_VISIBLE);
        if (recent.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'town-chat-empty';
            empty.textContent = 'No messages yet';
            listEl.replaceChildren(empty);
            return;
        }
        const nodes = recent.map(m => {
            const row = document.createElement('div');
            row.className = 'town-chat-row';
            const tag = normalizeStatus(m.status);
            if (tag) {
                const badge = document.createElement('span');
                badge.className = 'town-chat-tag town-chat-tag-' + tag.toLowerCase();
                badge.textContent = tag;
                row.appendChild(badge);
            }
            const name = document.createElement('span');
            name.className = 'town-chat-name';
            name.textContent = m.name;
            row.appendChild(name);
            const sep = document.createElement('span');
            sep.className = 'town-chat-sep';
            sep.textContent = ': ';
            row.appendChild(sep);
            const body = document.createElement('span');
            body.className = 'town-chat-text';
            body.textContent = m.text;
            row.appendChild(body);
            return row;
        });
        listEl.replaceChildren(...nodes);
        listEl.scrollTop = listEl.scrollHeight;
    }

    function updateCooldown() {
        const remaining = SEND_COOLDOWN_MS - (Date.now() - lastSendAt);
        if (remaining > 0) {
            sendBtn.disabled = true;
            clearTimeout(cooldownTimer);
            cooldownTimer = setTimeout(updateCooldown, remaining);
        } else {
            sendBtn.disabled = false;
            cooldownTimer = null;
        }
    }

    function applyOpenState() {
        bodyEl.classList.toggle('hidden', !isOpen);
        if (closeBtn) closeBtn.classList.toggle('hidden', !isOpen);
        toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        if (caretEl) caretEl.textContent = isOpen ? 'v' : '>';
    }

    function setOpen(next) {
        isOpen = !!next;
        applyOpenState();
    }

    function setScene(scene) {
        const inTown = scene === 'town';
        panel.classList.toggle('hidden', !inTown);
        if (!inTown) {
            inputEl.blur();
            if (scene === 'mine') setOpen(false);
            stop();
        } else {
            applyOpenState();
            if (backend && backend.rtdb && backend.getCurrentUser && backend.getCurrentUser()) {
                start();
            } else {
                renderStatus();
            }
        }
    }

    function stop() {
        if (typeof unsubscribeFn === 'function') {
            unsubscribeFn();
            unsubscribeFn = null;
        }
        isConnected = false;
    }

    function start() {
        stop();
        if (!backend || !backend.rtdb || !backend.ref || !backend.onValue || !backend.getCurrentUser || !backend.getCurrentUser()) {
            renderStatus();
            return;
        }
        try {
            const chatRef = backend.ref(backend.rtdb, 'townChat');
            unsubscribeFn = backend.onValue(chatRef, (snap) => {
                const raw = snap.val() || {};
                const next = [];
                Object.keys(raw).forEach(key => {
                    const item = raw[key];
                    if (!item || typeof item !== 'object') return;
                    const t = Number(item.t);
                    if (!Number.isFinite(t)) return;
                    const text = normalizeText(item.text);
                    if (!text) return;
                    next.push({
                        t,
                        uid: String(item.uid || ''),
                        name: normalizeName(item.name),
                        status: normalizeStatus(item.status),
                        text
                    });
                });
                next.sort((a, b) => a.t - b.t);
                messages = next.slice(-MAX_VISIBLE);
                isConnected = true;
                renderMessages();
                renderStatus();
            }, (err) => {
                isConnected = false;
                showStatus(normalizeFirebaseError(err, 'Chat sedang offline.'), true);
            });
        } catch (err) {
            console.error('Town chat listen error:', err);
            isConnected = false;
            showStatus(normalizeFirebaseError(err, 'Chat sedang offline.'), true);
        }
    }

    async function send() {
        const text = normalizeText(inputEl.value);
        if (!text) return;
        const user = backend && backend.getCurrentUser ? backend.getCurrentUser() : null;
        if (!user || !backend || !backend.rtdb || !backend.push) {
            showStatus('Chat offline - sign in to send', true);
            return;
        }
        const now = Date.now();
        if (now - lastSendAt < SEND_COOLDOWN_MS) {
            const wait = Math.max(1, Math.ceil((SEND_COOLDOWN_MS - (now - lastSendAt)) / 1000));
            showStatus('Wait ' + wait + 's before sending', true);
            return;
        }
        lastSendAt = now;
        updateCooldown();
        const payload = {
            uid: user.uid,
            name: normalizeName(runtime.mpState.name),
            status: normalizeStatus(runtime.mpState.status),
            text,
            t: now
        };
        inputEl.value = '';
        try {
            await backend.push(backend.ref(backend.rtdb, 'townChat'), payload);
            isConnected = true;
            renderStatus();
        } catch (err) {
            console.error('Town chat send error:', err);
            if (!inputEl.value) inputEl.value = text;
            isConnected = false;
            const friendly = normalizeFirebaseError(err, 'Pesan gagal terkirim.');
            showStatus(friendly, true);
            if (runtime.showToast) runtime.showToast(friendly);
        }
    }

    toggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setOpen(!isOpen);
    });
    if (closeBtn) closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
    });
    formEl.addEventListener('submit', (e) => {
        e.preventDefault();
        e.stopPropagation();
        send();
    });
    inputEl.addEventListener('focus', () => {
        Object.keys(runtime.keys).forEach(k => { runtime.keys[k] = false; });
    });
    inputEl.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
            e.preventDefault();
            send();
        } else if (e.key === 'Escape') {
            inputEl.blur();
        }
    });
    inputEl.addEventListener('keyup', (e) => {
        e.stopPropagation();
    });

    window.addEventListener('offline', () => {
        isConnected = false;
        renderStatus();
    });
    window.addEventListener('online', () => {
        if (runtime.mpState.scene === 'town') start();
    });

    applyOpenState();
    renderMessages();
    renderStatus();
    setScene(runtime.mpState.scene);

    window.__TOWN_CHAT__ = {
        setBackend(next) {
            backend = next || null;
            renderStatus();
        },
        start,
        stop,
        setScene,
        setOpen,
        isOpen() { return isOpen; },
        getMessages() { return messages.slice(); }
    };
}
