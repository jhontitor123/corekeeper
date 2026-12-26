import { BOSS_CONFIG } from './config/mechanics.js';

export const BGM_TRACKS = Object.freeze({
    town: 'assets/town.mp3',
    mining: 'assets/mining.mp3',
    boss_king_slime: 'assets/boss_king_slime.mp3'
});

export const DEFAULT_BGM_VOLUME = 0.30;
export const CROSSFADE_MS = 1750;
export const BOSS_ENGAGE_RADIUS_TILES = 12;

export const BGM_STORAGE_KEYS = Object.freeze({
    volume: 'ck_bgm_volume',
    muted: 'ck_bgm_muted'
});

const TRACK_KEYS = Object.freeze(Object.keys(BGM_TRACKS));

function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
}

function defaultStorage() {
    try {
        return typeof localStorage !== 'undefined' ? localStorage : null;
    } catch (e) {
        return null;
    }
}

function loadStoredVolume(storage) {
    if (!storage || typeof storage.getItem !== 'function') return DEFAULT_BGM_VOLUME;
    try {
        const raw = storage.getItem(BGM_STORAGE_KEYS.volume);
        if (raw === null || raw === '') return DEFAULT_BGM_VOLUME;
        const parsed = Number(raw);
        return Number.isFinite(parsed) ? clamp(parsed, 0, 1) : DEFAULT_BGM_VOLUME;
    } catch (e) {
        return DEFAULT_BGM_VOLUME;
    }
}

function loadStoredMuted(storage) {
    if (!storage || typeof storage.getItem !== 'function') return false;
    try {
        return storage.getItem(BGM_STORAGE_KEYS.muted) === '1';
    } catch (e) {
        return false;
    }
}

function saveStoredVolume(storage, vol) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try { storage.setItem(BGM_STORAGE_KEYS.volume, String(clamp(vol, 0, 1))); } catch (e) {}
}

function saveStoredMuted(storage, muted) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try { storage.setItem(BGM_STORAGE_KEYS.muted, muted ? '1' : '0'); } catch (e) {}
}

/**
 * Pure resolver mapping game runtime state to desired BGM track key.
 * Returns 'town' | 'mining' | 'boss_king_slime' | null.
 */
export function resolveDesiredBgmTrack(state) {
    const scene = state?.mpState?.scene;
    if (scene === 'town') return 'town';
    if (scene !== 'mine') return null;

    const boss = state?.boss;
    if (boss && Number.isFinite(boss.hp) && boss.hp > 0) {
        const tileSize = Number.isFinite(state?.TILE_SIZE) && state.TILE_SIZE > 0 ? state.TILE_SIZE : 40;
        const player = state?.player;
        const hasCoords = (
            player && Number.isFinite(player.x) && Number.isFinite(player.y) &&
            Number.isFinite(boss.x) && Number.isFinite(boss.y)
        );
        const distTiles = hasCoords
            ? Math.hypot(boss.x - player.x, boss.y - player.y) / tileSize
            : NaN;

        const damaged = Number.isFinite(boss.maxHp) && boss.maxHp > 0 && boss.hp < boss.maxHp;
        const hasMinions = Array.isArray(boss.activeMinionIds) && boss.activeMinionIds.length > 0;
        const shielded = Boolean(boss.shieldActive || boss.shieldLocked || hasMinions);
        const explicitAggro = Boolean(boss.aggroed || boss.engaged);
        const leashRadius = Number.isFinite(BOSS_CONFIG?.leashRadiusTiles) ? BOSS_CONFIG.leashRadiusTiles : 16;

        // If player died/respawned far outside the arena leash radius, drop back to mining BGM.
        if (hasCoords && distTiles > leashRadius && !explicitAggro) {
            return 'mining';
        }
        if (explicitAggro || shielded || damaged || (hasCoords && distTiles <= BOSS_ENGAGE_RADIUS_TILES)) {
            return 'boss_king_slime';
        }
    }

    return 'mining';
}

function defaultCreateAudio(src) {
    if (typeof Audio === 'undefined') return null;
    const el = new Audio(src);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    return el;
}

/**
 * Modular looping BGM controller with timestamp-based crossfading,
 * browser autoplay unlock, safe promise rejection handling, and localStorage prefs.
 */
export function createBgmManager(options = {}) {
    const storage = options.storage !== undefined ? options.storage : defaultStorage();
    const createAudio = options.createAudio || defaultCreateAudio;
    const crossfadeMs = clamp(options.crossfadeMs ?? CROSSFADE_MS, 100, 10000);
    const nowFn = options.now || (() => Date.now());
    const target = options.gestureTarget !== undefined
        ? options.gestureTarget
        : (typeof document !== 'undefined' ? document : null);
    const autoTick = options.autoTick !== undefined ? Boolean(options.autoTick) : (typeof window !== 'undefined');

    let masterMuted = Boolean(options.initialMasterMuted);
    let bgmMuted = options.initialBgmMuted !== undefined ? Boolean(options.initialBgmMuted) : loadStoredMuted(storage);
    let bgmVolume = options.initialVolume !== undefined ? clamp(options.initialVolume, 0, 1) : loadStoredVolume(storage);

    let unlocked = Boolean(options.initialUnlocked);
    let disposed = false;
    let activeTrack = null;
    let pendingPlayRetry = false;
    const playInFlight = new Set();
    let fadeStartMs = 0;
    let fadeActive = false;
    let fadeStartVolumes = {};
    let tickTimer = null;
    let lastPlayError = null;
    let gestureAttached = false;

    const audioMap = new Map();

    function getEffectiveVolume() {
        if (masterMuted || bgmMuted || bgmVolume <= 0) return 0;
        return clamp(bgmVolume, 0, 1);
    }

    function ensureAudio(trackKey) {
        if (!BGM_TRACKS[trackKey]) return null;
        let el = audioMap.get(trackKey);
        if (el) return el;
        el = createAudio(BGM_TRACKS[trackKey], trackKey);
        if (!el) return null;
        el.loop = true;
        try { if ('preload' in el) el.preload = 'auto'; } catch (e) {}
        el.volume = 0;
        audioMap.set(trackKey, el);
        return el;
    }

    function safePause(el) {
        if (!el) return;
        try {
            if (typeof el.pause === 'function') el.pause();
        } catch (e) {}
    }

    function safePlay(trackKey) {
        const el = ensureAudio(trackKey);
        if (!el || typeof el.play !== 'function' || playInFlight.has(trackKey)) return;
        try {
            const result = el.play();
            if (result && typeof result.then === 'function') {
                playInFlight.add(trackKey);
                result.then(() => {
                    playInFlight.delete(trackKey);
                    pendingPlayRetry = false;
                    lastPlayError = null;
                }).catch((err) => {
                    playInFlight.delete(trackKey);
                    lastPlayError = err || new Error('BGM play rejected');
                    pendingPlayRetry = true;
                });
            }
        } catch (err) {
            playInFlight.delete(trackKey);
            lastPlayError = err || new Error('BGM play threw');
            pendingPlayRetry = true;
        }
    }

    function stopTicker() {
        if (tickTimer !== null) {
            clearInterval(tickTimer);
            tickTimer = null;
        }
    }

    function startTicker() {
        if (!autoTick || tickTimer !== null || disposed) return;
        tickTimer = setInterval(() => {
            if (disposed || !fadeActive) {
                stopTicker();
                return;
            }
            stepFade(nowFn());
        }, 32);
    }

    function stepFade(nowMs = nowFn()) {
        if (disposed) return;
        const targetVol = getEffectiveVolume();
        if (!fadeActive) {
            // Keep active volume synced if not fading.
            if (activeTrack) {
                const activeEl = audioMap.get(activeTrack);
                if (activeEl) activeEl.volume = targetVol;
            }
            return;
        }

        const elapsed = Math.max(0, nowMs - fadeStartMs);
        const progress = clamp(elapsed / crossfadeMs, 0, 1);

        for (const [key, el] of audioMap.entries()) {
            const startVol = Number.isFinite(fadeStartVolumes[key]) ? fadeStartVolumes[key] : 0;
            if (key === activeTrack && activeTrack !== null) {
                el.volume = clamp(startVol + (targetVol - startVol) * progress, 0, 1);
            } else {
                const nextVol = clamp(startVol * (1 - progress), 0, 1);
                el.volume = nextVol;
                if (progress >= 1 || nextVol <= 0.0005) {
                    el.volume = 0;
                    safePause(el);
                }
            }
        }

        if (progress >= 1) {
            fadeActive = false;
            if (activeTrack && targetVol <= 0) {
                const activeEl = audioMap.get(activeTrack);
                if (activeEl) {
                    activeEl.volume = 0;
                    safePause(activeEl);
                }
            }
            stopTicker();
        }
    }

    function transitionTo(nextTrack, nowMs = nowFn()) {
        if (disposed) return;
        const normalized = nextTrack && BGM_TRACKS[nextTrack] ? nextTrack : null;
        if (normalized === activeTrack) {
            // Retry play safely if previously blocked and now unlocked.
            if (activeTrack && unlocked && pendingPlayRetry && getEffectiveVolume() > 0) {
                safePlay(activeTrack);
            }
            return;
        }

        // Snapshot current volumes so rapid flips redirect smoothly with no jumps.
        fadeStartVolumes = {};
        for (const key of TRACK_KEYS) {
            const el = audioMap.get(key);
            fadeStartVolumes[key] = el ? clamp(el.volume, 0, 1) : 0;
        }

        activeTrack = normalized;
        fadeStartMs = nowMs;
        fadeActive = true;

        if (activeTrack) {
            const incoming = ensureAudio(activeTrack);
            if (incoming) {
                if (!(activeTrack in fadeStartVolumes)) fadeStartVolumes[activeTrack] = clamp(incoming.volume, 0, 1);
                if (getEffectiveVolume() > 0) {
                    if (unlocked || !target) {
                        safePlay(activeTrack);
                    } else {
                        pendingPlayRetry = true;
                    }
                }
            }
        }

        startTicker();
    }

    function detachGestureListeners() {
        if (!gestureAttached || !target || typeof target.removeEventListener !== 'function') return;
        target.removeEventListener('click', handleUserGesture);
        target.removeEventListener('touchstart', handleUserGesture);
        target.removeEventListener('keydown', handleUserGesture);
        gestureAttached = false;
    }

    function handleUserGesture() {
        if (disposed) return;
        unlocked = true;
        detachGestureListeners();
        if (activeTrack && getEffectiveVolume() > 0) {
            safePlay(activeTrack);
        }
    }

    function attachGestureListeners() {
        if (unlocked || gestureAttached || !target || typeof target.addEventListener !== 'function') return;
        target.addEventListener('click', handleUserGesture, { once: false, passive: true });
        target.addEventListener('touchstart', handleUserGesture, { once: false, passive: true });
        target.addEventListener('keydown', handleUserGesture, { once: false, passive: true });
        gestureAttached = true;
    }

    function applyVolumeImmediate() {
        const eff = getEffectiveVolume();
        if (eff <= 0) {
            fadeActive = false;
            stopTicker();
            for (const el of audioMap.values()) {
                el.volume = 0;
                safePause(el);
            }
            return;
        }
        if (activeTrack) {
            const activeEl = ensureAudio(activeTrack);
            if (activeEl) {
                if (!fadeActive) activeEl.volume = eff;
                if (unlocked || !target) safePlay(activeTrack);
                else pendingPlayRetry = true;
            }
        }
    }

    function setMuted(nextMuted) {
        masterMuted = Boolean(nextMuted);
        applyVolumeImmediate();
        return masterMuted;
    }

    function setBgmMuted(nextMuted) {
        bgmMuted = Boolean(nextMuted);
        saveStoredMuted(storage, bgmMuted);
        applyVolumeImmediate();
        return bgmMuted;
    }

    function setBgmVolume(nextVolume) {
        bgmVolume = clamp(nextVolume, 0, 1);
        saveStoredVolume(storage, bgmVolume);
        applyVolumeImmediate();
        return bgmVolume;
    }

    function update(state, nowMs = nowFn()) {
        if (disposed) return activeTrack;
        const desired = resolveDesiredBgmTrack(state);
        if (desired !== activeTrack) {
            transitionTo(desired, nowMs);
        } else {
            if (fadeActive) stepFade(nowMs);
            if (activeTrack && unlocked && pendingPlayRetry && getEffectiveVolume() > 0) {
                safePlay(activeTrack);
            }
        }
        return activeTrack;
    }

    function getBgmState() {
        const tracks = {};
        for (const key of TRACK_KEYS) {
            const el = audioMap.get(key);
            tracks[key] = el
                ? { src: BGM_TRACKS[key], loop: Boolean(el.loop), volume: clamp(el.volume, 0, 1), paused: Boolean(el.paused) }
                : { src: BGM_TRACKS[key], loop: true, volume: 0, paused: true };
        }
        return {
            activeTrack,
            masterMuted,
            bgmMuted,
            volume: bgmVolume,
            effectiveVolume: getEffectiveVolume(),
            crossfadeMs,
            fading: fadeActive,
            unlocked,
            pendingPlayRetry,
            hasError: Boolean(lastPlayError),
            tracks
        };
    }

    function dispose() {
        disposed = true;
        fadeActive = false;
        stopTicker();
        detachGestureListeners();
        for (const el of audioMap.values()) {
            el.volume = 0;
            safePause(el);
        }
        audioMap.clear();
    }

    attachGestureListeners();

    return {
        resolveDesiredBgmTrack,
        setMuted,
        setBgmMuted,
        setBgmVolume,
        unlock: handleUserGesture,
        update,
        stepFade,
        getBgmState,
        dispose
    };
}

export function installBgm(runtime) {
    if (!runtime || runtime.BGM) return runtime?.BGM || null;
    const manager = createBgmManager({
        initialMasterMuted: Boolean(runtime.SFX?.muted)
    });
    runtime.BGM = manager;
    runtime.updateBgm = () => manager.update(runtime);
    return manager;
}
