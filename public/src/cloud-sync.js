export function installCloudSync({ getCurrentUser, db, rtdb, appId, getSaveDocRef, doc, getDoc, setDoc, ref, set, remove, onValue, onDisconnect }) {
    let townListenerAttached = false;
    let lastRtdbSync = 0;
    let isSaving = false;
    // RTDB Town Presence
    window.initTownMultiplayer = function () {
        if (!rtdb || !getCurrentUser() || townListenerAttached) return;
        townListenerAttached = true;
        const townRef = ref(rtdb, "town");
        const myRef = ref(rtdb, `town/${getCurrentUser().uid}`);
        onDisconnect(myRef).remove();
        onValue(townRef, (snap) => window.__GAME_BRIDGE__?.updateTownOthers(snap.val() || {}, getCurrentUser().uid));
        const p = window.__GAME_BRIDGE__?.getPlayerState();
        if (p && p.scene === "town") window.syncMyTownPos(p.x, p.y, p.name, true);
    };

    window.syncMyTownPos = function (x, y, name, force = false) {
        if (!rtdb || !getCurrentUser()) return;
        const now = Date.now();
        if (!force && now - lastRtdbSync < 120) return;
        lastRtdbSync = now;
        set(ref(rtdb, `town/${getCurrentUser().uid}`), {
            x: Math.round(x), y: Math.round(y),
            name: String(name || "Player").slice(0, 16), t: now
        }).catch(() => {});
    };

    window.leaveTownPresence = function () {
        if (!rtdb || !getCurrentUser()) return;
        remove(ref(rtdb, `town/${getCurrentUser().uid}`)).catch(() => {});
    };

    // Firestore Save & Load
    window.saveGameToCloud = async function (isAuto = false) {
        if (isSaving || !getCurrentUser() || !db) return;
        const refDoc = getSaveDocRef(), bridge = window.__GAME_BRIDGE__;
        if (!refDoc || !bridge) return;
        isSaving = true;
        try {
            bridge.setSaveStatus(isAuto ? "Auto-saving..." : "Saving...");
            const payload = bridge.getSavePayload();
            await setDoc(refDoc, payload);
            bridge.setSaveStatus(`Auto-saved ${new Date(payload.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
        } catch (err) {
            console.error("Cloud save error:", err);
            bridge.setSaveStatus("Save failed");
        } finally { isSaving = false; }
    };

    window.loadGameFromCloud = async function (isStartup = false) {
        if (!getCurrentUser() || !db) return false;
        const refDoc = getSaveDocRef(), bridge = window.__GAME_BRIDGE__;
        if (!refDoc || !bridge) return false;
        try {
            const snap = await getDoc(refDoc);
            if (snap.exists() && bridge.applySavePayload(snap.data())) {
                const sa = snap.data().savedAt;
                bridge.setSaveStatus(sa ? `Loaded ${new Date(sa).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Cloud: Loaded");
                if (isStartup) bridge.showToast("Cloud save loaded!");
                return true;
            }
        } catch (err) {
            console.error("Cloud load error:", err);
            bridge.setSaveStatus("Load failed");
        }
        return false;
    };
}
