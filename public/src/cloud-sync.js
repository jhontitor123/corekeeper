import { normalizeFirebaseError } from './errors.js?v=qa-polish-1';

export function installCloudSync({ getCurrentUser, db, rtdb, appId, getSaveDocRef, doc, getDoc, setDoc, runTransaction, ref, set, remove, push, onValue, onDisconnect }) {
    const SAVE_DEBOUNCE_MS = 1200;
    const HEARTBEAT_MS = 6000;
    let townListenerAttached = false;
    let visibilityListenerAttached = false;
    let lastRtdbSync = 0;
    let heartbeatTimer = null;
    let isSaving = false;
    let saveDebounceTimer = null;
    let lastKnownCloudSavedAt = 0;
    let lastWrittenSavedAt = 0;
    let lastKnownCloudRev = 0;
    let lastWrittenRev = 0;
    let lastSaveUid = null;

    function syncUserTracking(uid) {
        if (lastSaveUid !== uid) {
            lastSaveUid = uid;
            lastKnownCloudSavedAt = 0;
            lastWrittenSavedAt = 0;
            lastKnownCloudRev = 0;
            lastWrittenRev = 0;
        }
    }

    function toSafeRev(val) {
        return (typeof val === 'number' && Number.isFinite(val) && val >= 0) ? Math.floor(val) : 0;
    }

    function toSafeSavedAt(val) {
        return (typeof val === 'number' && Number.isFinite(val) && val >= 0) ? val : 0;
    }

    function stopPresenceHeartbeat() {
        if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
        }
    }

    function startPresenceHeartbeat() {
        stopPresenceHeartbeat();
        heartbeatTimer = setInterval(() => {
            const user = getCurrentUser();
            const p = window.__GAME_BRIDGE__?.getPlayerState();
            if (!rtdb || !user || !p || p.scene !== "town") {
                stopPresenceHeartbeat();
                return;
            }
            window.syncMyTownPos(p.x, p.y, p.name, true, p.status);
        }, HEARTBEAT_MS);
    }

    function clampPos(val) {
        const n = Number(val);
        return Number.isFinite(n) ? Math.round(n) : 0;
    }

    function clampName(name) {
        return String(name || "Player").trim().slice(0, 16) || "Player";
    }

    function clampStatus(status) {
        const clean = String(status || "").trim().slice(0, 12).toLowerCase();
        if (clean === "ready") return "Ready";
        if (clean === "mining") return "Mining";
        if (clean === "afk") return "AFK";
        return "";
    }

    function wireTownChat() {
        if (window.__TOWN_CHAT__?.setBackend) {
            window.__TOWN_CHAT__.setBackend({ rtdb, ref, onValue, push, getCurrentUser });
        }
    }

    wireTownChat();

    // RTDB Town Presence
    window.initTownMultiplayer = function () {
        if (!rtdb || !getCurrentUser() || townListenerAttached) return;
        townListenerAttached = true;
        const townRef = ref(rtdb, "town");
        const myRef = ref(rtdb, `town/${getCurrentUser().uid}`);
        onDisconnect(myRef).remove();
        onValue(townRef, (snap) => window.__GAME_BRIDGE__?.updateTownOthers(snap.val() || {}, getCurrentUser().uid));
        wireTownChat();
        const p = window.__GAME_BRIDGE__?.getPlayerState();
        if (p && p.scene === "town") {
            window.syncMyTownPos(p.x, p.y, p.name, true);
            startPresenceHeartbeat();
            window.__TOWN_CHAT__?.start?.();
        }
    };

    window.syncMyTownPos = function (x, y, name, force = false, status) {
        const user = getCurrentUser();
        if (!rtdb || !user) return;
        const now = Date.now();
        if (!force && now - lastRtdbSync < 120) return;
        lastRtdbSync = now;
        const safeX = clampPos(x);
        const safeY = clampPos(y);
        const safeName = clampName(name);
        const p = window.__GAME_BRIDGE__?.getPlayerState();
        const safeStatus = clampStatus(status !== undefined ? status : p?.status);
        set(ref(rtdb, `town/${user.uid}`), {
            x: safeX, y: safeY,
            name: safeName, status: safeStatus, t: now
        }).catch(() => {});
        if (p && p.scene === "town" && !heartbeatTimer) startPresenceHeartbeat();
    };

    window.leaveTownPresence = function () {
        stopPresenceHeartbeat();
        const user = getCurrentUser();
        if (!rtdb || !user) return;
        remove(ref(rtdb, `town/${user.uid}`)).catch(() => {});
    };

    // Firestore Save & Load with versioning, conflict guard, monotonic rev, and debounce
    async function performSave(isAuto = false) {
        const user = getCurrentUser();
        if (isSaving || !user || !db) return false;
        const refDoc = getSaveDocRef(), bridge = window.__GAME_BRIDGE__;
        if (!refDoc || !bridge) return false;
        syncUserTracking(user.uid);
        isSaving = true;
        try {
            bridge.setSaveStatus(isAuto ? "Auto-saving..." : "Saving...");
            const now = Date.now();
            const payload = bridge.getSavePayload({ uid: user.uid, savedAt: now });
            payload.version = Number.isFinite(payload.version) ? payload.version : 2;
            payload.savedAt = Number.isFinite(payload.savedAt) ? Math.round(payload.savedAt) : now;
            payload.uid = user.uid;

            if (typeof runTransaction !== 'function') {
                throw new Error('runTransaction unavailable');
            }

            const knownSavedAtBaseline = Math.max(lastKnownCloudSavedAt, lastWrittenSavedAt);
            const knownRevBaseline = Math.max(lastKnownCloudRev, lastWrittenRev);

            // Atomic read-check-write: the transaction callback is pure (no outer state mutation),
            // so Firestore may safely retry it on contention.
            const txResult = await runTransaction(db, async (tx) => {
                const snap = await tx.get(refDoc);
                if (snap.exists()) {
                    const remote = snap.data() || {};
                    if (typeof remote.uid === 'string' && remote.uid.length > 0 && remote.uid !== user.uid) {
                        return { conflict: true, foreign: true, remote, remoteRev: 0, remoteSavedAt: 0 };
                    }
                    const remoteRev = toSafeRev(remote.rev);
                    const remoteSavedAt = toSafeSavedAt(remote.savedAt);
                    let conflict = false;
                    if (remoteRev > 0) {
                        // Rev-aware check: server moved ahead of what this tab knows and it was not our own last write.
                        conflict = remoteRev > knownRevBaseline && remoteRev !== lastWrittenRev;
                    } else {
                        // Legacy doc without rev: keep the original savedAt-based conflict check.
                        conflict = (remoteSavedAt > knownSavedAtBaseline && remoteSavedAt !== lastWrittenSavedAt)
                            || remoteSavedAt > payload.savedAt;
                    }
                    if (conflict) {
                        return { conflict: true, foreign: false, remote, remoteRev, remoteSavedAt };
                    }
                    const nextRev = remoteRev + 1;
                    tx.set(refDoc, { ...payload, rev: nextRev, uid: user.uid });
                    return { conflict: false, foreign: false, rev: nextRev, savedAt: payload.savedAt, remoteRev, remoteSavedAt };
                }
                tx.set(refDoc, { ...payload, rev: 1, uid: user.uid });
                return { conflict: false, foreign: false, rev: 1, savedAt: payload.savedAt, remoteRev: 0, remoteSavedAt: 0 };
            });

            if (txResult.foreign) {
                bridge.setSaveStatus("Save blocked");
                bridge.showToast("Cloud save milik akun lain. Penyimpanan dibatalkan.");
                return false;
            }

            if (txResult.conflict) {
                // Never overwrite server state: adopt the remote save and re-sync local state from it.
                lastKnownCloudRev = txResult.remoteRev;
                lastWrittenRev = txResult.remoteRev;
                lastKnownCloudSavedAt = txResult.remoteSavedAt;
                lastWrittenSavedAt = txResult.remoteSavedAt;
                if (bridge.applySavePayload(txResult.remote, { expectedUid: user.uid })) {
                    bridge.setSaveStatus("Cloud newer — loaded");
                    bridge.showToast("Cloud save lebih baru ditemukan. Data terbaru dimuat.");
                } else {
                    bridge.setSaveStatus("Cloud conflict");
                    bridge.showToast("Cloud save lebih baru ditemukan, tetapi gagal dimuat.");
                }
                return false;
            }

            lastKnownCloudRev = txResult.rev;
            lastWrittenRev = txResult.rev;
            lastKnownCloudSavedAt = txResult.savedAt;
            lastWrittenSavedAt = txResult.savedAt;
            bridge.setSaveStatus(`Auto-saved ${new Date(txResult.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
            return true;
        } catch (err) {
            console.error("Cloud save error:", err);
            const offline = (typeof navigator !== 'undefined' && navigator.onLine === false) || err?.code === 'unavailable';
            if (offline) {
                bridge.setSaveStatus("Offline - local only");
                if (!isAuto) bridge.showToast("Kamu sedang offline. Progres tetap di perangkat dan akan dicoba lagi saat online.");
            } else {
                bridge.setSaveStatus("Save failed");
                bridge.showToast(normalizeFirebaseError(err, "Gagal menyimpan progres ke cloud."));
            }
            return false;
        } finally {
            isSaving = false;
        }
    }

    window.saveGameToCloud = function (isAuto = false, options = {}) {
        const user = getCurrentUser();
        if (!user || !db) return Promise.resolve(false);
        const immediate = options?.immediate === true || isAuto === false;
        if (immediate) {
            if (saveDebounceTimer) {
                clearTimeout(saveDebounceTimer);
                saveDebounceTimer = null;
            }
            return performSave(isAuto);
        }
        if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
        return new Promise((resolve) => {
            saveDebounceTimer = setTimeout(() => {
                saveDebounceTimer = null;
                performSave(isAuto).then(resolve);
            }, SAVE_DEBOUNCE_MS);
        });
    };

    window.loadGameFromCloud = async function (isStartup = false) {
        const user = getCurrentUser();
        if (!user || !db) return false;
        const refDoc = getSaveDocRef(), bridge = window.__GAME_BRIDGE__;
        if (!refDoc || !bridge) return false;
        syncUserTracking(user.uid);
        try {
            const snap = await getDoc(refDoc);
            if (snap.exists()) {
                const data = snap.data() || {};
                const sa = toSafeSavedAt(data.savedAt);
                const rv = toSafeRev(data.rev);
                if (bridge.applySavePayload(data, { expectedUid: user.uid })) {
                    lastKnownCloudSavedAt = sa;
                    lastWrittenSavedAt = sa;
                    lastKnownCloudRev = rv;
                    lastWrittenRev = rv;
                    bridge.setSaveStatus(sa ? `Loaded ${new Date(sa).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Cloud: Loaded");
                    if (isStartup) bridge.showToast("Cloud save loaded!");
                    return true;
                }
                bridge.setSaveStatus("Cloud save rejected");
                bridge.showToast("Cloud save tidak valid atau milik akun lain. Data lokal dipertahankan.");
            }
        } catch (err) {
            console.error("Cloud load error:", err);
            bridge.setSaveStatus("Load failed");
            bridge.showToast(normalizeFirebaseError(err, "Gagal memuat data dari cloud."));
        }
        return false;
    };

    if (!visibilityListenerAttached && typeof document !== 'undefined' && document.addEventListener) {
        visibilityListenerAttached = true;
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "hidden") {
                window.saveGameToCloud(true, { immediate: true });
            }
        });
    }
}
