import { firebaseConfig, NICK_COOLDOWN_MS } from './config.js';
import { installCloudSync } from './cloud-sync.js?v=save-sync-hardening-1';
import { normalizeFirebaseError } from './errors.js?v=qa-polish-1';
import { configureServerActions } from './sync/serverActions.js';
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
    getAuth, signInAnonymously, signInWithEmailAndPassword,
    createUserWithEmailAndPassword, EmailAuthProvider,
    linkWithCredential, signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, runTransaction } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js";
import { getDatabase, ref, set, remove, push, onValue, onDisconnect } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";



const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const rtdb = getDatabase(app);
const auth = getAuth(app);
const functions = getFunctions(app);
// Callables are optional until deployed; the action wrapper falls back on network/not-found errors.
configureServerActions({
    getCurrentUser: () => currentUser,
    callServer: (name, payload) => httpsCallable(functions, name)(payload)
});
const appId = typeof __app_id !== "undefined" ? __app_id : "core-keeper-save";

let currentUser = null;
let lastNickChangeAt = 0;
let autoSaveInterval = null;
let authMode = "login";

// UI Refs
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const authDisplayName = document.getElementById("auth-display-name");
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const authError = document.getElementById("auth-error");
const btnAuthSubmit = document.getElementById("btn-auth-submit");

const settingsModal = document.getElementById("settings-modal");
const btnSettingsToggle = document.getElementById("btn-settings-toggle");
const btnSettingsClose = document.getElementById("btn-settings-close");
const accountTypeLabel = document.getElementById("account-type-label");
const accountEmailLabel = document.getElementById("account-email-label");

const settingsNickname = document.getElementById("settings-nickname");
const btnSaveNickname = document.getElementById("btn-save-nickname");
const nickCooldownLabel = document.getElementById("nick-cooldown-label");
const nickStatusMsg = document.getElementById("nick-status-msg");

const bindSection = document.getElementById("bind-section");
const bindEmail = document.getElementById("bind-email");
const bindPassword = document.getElementById("bind-password");
const bindError = document.getElementById("bind-error");
const btnBindSubmit = document.getElementById("btn-bind-submit");
const btnLogout = document.getElementById("btn-logout");

function setAuthMode(mode) {
    authMode = mode;
    authError.classList.add("hidden");
    if (mode === "login") {
        tabLogin.className = "py-1.5 rounded-md text-xs font-bold bg-amber-600 text-stone-950 transition";
        tabRegister.className = "py-1.5 rounded-md text-xs font-bold text-amber-200/70 hover:text-amber-100 transition";
        btnAuthSubmit.textContent = "LOGIN & PLAY";
        authDisplayName.classList.add("hidden");
    } else {
        tabRegister.className = "py-1.5 rounded-md text-xs font-bold bg-amber-600 text-stone-950 transition";
        tabLogin.className = "py-1.5 rounded-md text-xs font-bold text-amber-200/70 hover:text-amber-100 transition";
        btnAuthSubmit.textContent = "REGISTER & PLAY";
        authDisplayName.classList.remove("hidden");
    }
}

function localNickKey() {
    return currentUser ? "ck_nick_ts_" + currentUser.uid : "";
}

function getProfileMetaRef() {
    if (!db || !currentUser) return null;
    return doc(db, "artifacts", appId, "users", currentUser.uid, "profile", "meta");
}

function getSaveDocRef() {
    if (!db || !currentUser) return null;
    return doc(db, "artifacts", appId, "users", currentUser.uid, "saves", "main");
}

function refreshAccountUI() {
    if (!currentUser) {
        accountTypeLabel.textContent = "Status: Guest (Offline)";
        accountTypeLabel.className = "font-bold text-amber-300";
        accountEmailLabel.textContent = "Data berisiko hilang jika tidak di-bind";
        bindSection.classList.remove("hidden");
        return;
    }
    const isGuest = currentUser.isAnonymous;
    accountTypeLabel.textContent = isGuest ? "Status: Guest (Belum Terikat)" : "Status: Akun Terdaftar";
    accountTypeLabel.className = isGuest ? "font-bold text-amber-300" : "font-bold text-emerald-300";
    accountEmailLabel.textContent = isGuest ? "Data berisiko hilang jika tidak di-bind" : (currentUser.email || "Terhubung");
    bindSection.classList.toggle("hidden", !isGuest);
}

function refreshNickCooldownUI() {
    if (!nickCooldownLabel || !settingsNickname || !btnSaveNickname) return;
    const isGuest = !currentUser || currentUser.isAnonymous;
    if (isGuest) {
        nickCooldownLabel.textContent = "Guest: bebas";
        nickCooldownLabel.className = "text-[10px] text-amber-300 font-semibold";
        settingsNickname.disabled = false;
        btnSaveNickname.disabled = false;
        btnSaveNickname.classList.remove("opacity-50", "cursor-not-allowed");
        return;
    }
    const remaining = NICK_COOLDOWN_MS - (Date.now() - lastNickChangeAt);
    if (lastNickChangeAt > 0 && remaining > 0) {
        const days = Math.ceil(remaining / (24 * 60 * 60 * 1000));
        const nextDate = new Date(lastNickChangeAt + NICK_COOLDOWN_MS).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
        nickCooldownLabel.textContent = `Limit: ${days} hari lagi`;
        nickCooldownLabel.className = "text-[10px] text-rose-300 font-semibold";
        settingsNickname.disabled = true;
        btnSaveNickname.disabled = true;
        btnSaveNickname.classList.add("opacity-50", "cursor-not-allowed");
        nickStatusMsg.textContent = `Bisa ganti nama lagi mulai ${nextDate}.`;
        nickStatusMsg.className = "text-[11px] font-semibold text-rose-300 leading-snug";
        nickStatusMsg.classList.remove("hidden");
    } else {
        nickCooldownLabel.textContent = "Limit: 1x / 30 hari";
        nickCooldownLabel.className = "text-[10px] text-emerald-300 font-semibold";
        settingsNickname.disabled = false;
        btnSaveNickname.disabled = false;
        btnSaveNickname.classList.remove("opacity-50", "cursor-not-allowed");
    }
}

async function loadNickMeta() {
    if (!currentUser) return;
    const localTs = Number(localStorage.getItem(localNickKey()) || 0);
    lastNickChangeAt = Math.max(lastNickChangeAt, localTs);
    const refMeta = getProfileMetaRef();
    if (!refMeta) return;
    try {
        const snap = await getDoc(refMeta);
        if (snap.exists()) {
            const d = snap.data() || {};
            if (typeof d.lastNickChangeAt === "number") {
                lastNickChangeAt = Math.max(lastNickChangeAt, d.lastNickChangeAt);
                localStorage.setItem(localNickKey(), String(lastNickChangeAt));
            }
            if (d.nickname && !localStorage.getItem("ck_nickname")) {
                window.__GAME_BRIDGE__?.setPlayerName(d.nickname);
            }
        }
    } catch (e) {}
}

async function startSessionAfterAuth() {
    refreshAccountUI();
    await loadNickMeta();
    refreshNickCooldownUI();
    window.__GAME_BRIDGE__?.setSaveStatus("Cloud: Ready");
    await window.loadGameFromCloud(true);
    window.initTownMultiplayer();
    if (autoSaveInterval) clearInterval(autoSaveInterval);
    autoSaveInterval = setInterval(() => window.saveGameToCloud(true), 15000);
}

// Exposed to main script for Play as Guest
window.loginAsGuestAndStart = async function () {
    try {
        if (!currentUser) {
            const cred = await signInAnonymously(auth);
            currentUser = cred.user;
        }
        await startSessionAfterAuth();
    } catch (err) {
        console.warn("Guest login failed:", err);
        window.__GAME_BRIDGE__?.setSaveStatus("Cloud: Error");
        window.__GAME_BRIDGE__?.showToast(normalizeFirebaseError(err, "Login Guest gagal. Coba lagi sebentar."));
    }
};

// Tab & Modal Listeners
tabLogin.addEventListener("click", () => setAuthMode("login"));
tabRegister.addEventListener("click", () => setAuthMode("register"));

btnSettingsToggle.addEventListener("click", async () => {
    nickStatusMsg.classList.add("hidden");
    bindError.classList.add("hidden");
    refreshAccountUI();
    const ps = window.__GAME_BRIDGE__?.getPlayerState();
    if (ps?.name) settingsNickname.value = ps.name;
    await loadNickMeta();
    refreshNickCooldownUI();
    settingsModal.classList.remove("hidden");
});

btnSettingsClose.addEventListener("click", () => settingsModal.classList.add("hidden"));

// Email Login / Register Submit
btnAuthSubmit.addEventListener("click", async () => {
    const email = authEmail.value.trim();
    const pass = authPassword.value;
    const regName = authDisplayName.value.trim().slice(0, 16);
    authError.classList.add("hidden");
    if (!email || pass.length < 6) {
        authError.textContent = "Masukkan email valid & password min 6 karakter.";
        authError.classList.remove("hidden");
        return;
    }
    if (authMode === "register" && regName.length < 2) {
        authError.textContent = "Nama minimal 2 karakter (tanpa spasi saja).";
        authError.classList.remove("hidden");
        return;
    }
    try {
        btnAuthSubmit.disabled = true;
        btnAuthSubmit.textContent = "LOADING...";
        const cred = authMode === "login"
            ? await signInWithEmailAndPassword(auth, email, pass)
            : await createUserWithEmailAndPassword(auth, email, pass);
        currentUser = cred.user;
        if (authMode === "register" && regName) {
            window.__GAME_BRIDGE__?.setPlayerName(regName);
            const refMeta = getProfileMetaRef();
            if (refMeta) {
                try { await setDoc(refMeta, { nickname: regName }, { merge: true }); } catch (e) {}
            }
        }
        window.__GAME_BRIDGE__?.enterTownFromAuth();
        await startSessionAfterAuth();
    } catch (err) {
        authError.textContent =
            err.code === "auth/email-already-in-use" ? "Email sudah terdaftar."
            : err.code === "auth/invalid-credential" ? "Email atau password salah."
            : err.code === "auth/invalid-email" ? "Format email tidak valid."
            : err.code === "auth/operation-not-allowed" ? "Aktifkan Email/Password di Firebase Console."
            : normalizeFirebaseError(err, "Gagal login/register.");
        authError.classList.remove("hidden");
    } finally {
        btnAuthSubmit.disabled = false;
        btnAuthSubmit.textContent = authMode === "login" ? "LOGIN & PLAY" : "REGISTER & PLAY";
    }
});

// Save Nickname / Display Name (In-Game, 30-day limit for Registered Accounts)
btnSaveNickname.addEventListener("click", async () => {
    const clean = settingsNickname.value.trim().slice(0, 16);
    nickStatusMsg.classList.add("hidden");
    if (clean.length < 2) {
        nickStatusMsg.textContent = "Nama minimal 2 karakter (tidak boleh kosong/spasi saja).";
        nickStatusMsg.className = "text-[11px] font-semibold text-rose-400 leading-snug";
        nickStatusMsg.classList.remove("hidden");
        return;
    }
    await loadNickMeta();
    const isRegistered = !!(currentUser && !currentUser.isAnonymous);
    const remaining = NICK_COOLDOWN_MS - (Date.now() - lastNickChangeAt);
    if (isRegistered && lastNickChangeAt > 0 && remaining > 0) {
        refreshNickCooldownUI();
        return;
    }
    const prevName = window.__GAME_BRIDGE__?.getPlayerState()?.name || "";
    window.__GAME_BRIDGE__?.setPlayerName(clean);
    try {
        if (isRegistered) {
            lastNickChangeAt = Date.now();
            localStorage.setItem(localNickKey(), String(lastNickChangeAt));
            const refMeta = getProfileMetaRef();
            if (refMeta) await setDoc(refMeta, { nickname: clean, lastNickChangeAt }, { merge: true });
        }
        refreshNickCooldownUI();
        nickStatusMsg.textContent = isRegistered
            ? "Nama tersimpan! Cooldown 30 hari aktif."
            : "Nama Guest diperbarui.";
        nickStatusMsg.className = "text-[11px] font-semibold text-emerald-300 leading-snug";
        nickStatusMsg.classList.remove("hidden");
        window.__GAME_BRIDGE__?.showToast("Nama berhasil diperbarui!");
    } catch (e) {
        if (prevName) window.__GAME_BRIDGE__?.setPlayerName(prevName);
        const msg = normalizeFirebaseError(e, "Gagal menyimpan nama. Coba lagi.");
        nickStatusMsg.textContent = msg;
        nickStatusMsg.className = "text-[11px] font-semibold text-rose-400 leading-snug";
        nickStatusMsg.classList.remove("hidden");
        window.__GAME_BRIDGE__?.showToast(msg);
    }
});

// Bind Guest Account to Email/Password
btnBindSubmit.addEventListener("click", async () => {
    if (!currentUser || !currentUser.isAnonymous) return;
    const email = bindEmail.value.trim();
    const pass = bindPassword.value;
    bindError.classList.add("hidden");
    if (!email || pass.length < 6) {
        bindError.textContent = "Masukkan email valid & password min 6 karakter.";
        bindError.classList.remove("hidden");
        return;
    }
    try {
        btnBindSubmit.disabled = true;
        btnBindSubmit.textContent = "BINDING...";
        const credential = EmailAuthProvider.credential(email, pass);
        const result = await linkWithCredential(currentUser, credential);
        currentUser = result.user;
        refreshAccountUI();
        refreshNickCooldownUI();
        await window.saveGameToCloud(false);
        window.__GAME_BRIDGE__?.showToast("Berhasil bind akun! Data kamu sekarang aman.");
    } catch (err) {
        bindError.textContent =
            err.code === "auth/email-already-in-use" ? "Email sudah dipakai akun lain."
            : err.code === "auth/credential-already-in-use" ? "Akun email ini sudah terdaftar."
            : err.code === "auth/invalid-email" ? "Format email tidak valid."
            : normalizeFirebaseError(err, "Gagal bind akun.");
        bindError.classList.remove("hidden");
    } finally {
        btnBindSubmit.disabled = false;
        btnBindSubmit.textContent = "BIND ACCOUNT";
    }
});

// Logout
btnLogout.addEventListener("click", async () => {
    try {
        if (autoSaveInterval) clearInterval(autoSaveInterval);
        window.__TOWN_CHAT__?.stop?.();
        window.leaveTownPresence();
        await signOut(auth);
    } catch (e) {}
    location.reload();
});

installCloudSync({ getCurrentUser: () => currentUser, db, rtdb, appId, getSaveDocRef, doc, getDoc, setDoc, runTransaction, ref, set, remove, push, onValue, onDisconnect });
