import { normalizePickaxeDurability, normalizePickaxeTemper } from './mining/durability.js';
import { normalizeTrinkets, normalizeActiveBuffs, getActiveBuffMaxHpBonus } from './combat/trinkets.js';
import { normalizeDailyBounty } from './sync/dailyBounty.js';
import { normalizeSmelterState } from './crafting/smelter.js';
import { normalizeFoodBuff } from './combat/foodBuff.js';
import { normalizeStash } from './economy/lobbyDeposit.js';
import { normalizeCrownProgression, getCrownMaxHpBonus } from './progression/crown.js';
import { BOSS_CONFIG, BAR_KEYS, TRINKET_SLOT_COUNT } from './config/mechanics.js';

export function installBridge(runtime) {
    const ALLOWED_STATUS = { ready: 'Ready', mining: 'Mining', afk: 'AFK' };
    const BUFF_IDS = ['miningBoost', 'vitality'];
    const MAX_BUFF_DURATION_SEC = 600;
    const normalizeStatus = (val) => {
        const clean = String(val || '').trim().slice(0, 12).toLowerCase();
        return ALLOWED_STATUS[clean] || '';
    };

    function serializeBuffs(now) {
        const out = {};
        const src = runtime.buffs && typeof runtime.buffs === 'object' ? runtime.buffs : {};
        for (const id of BUFF_IDS) {
            const entry = src[id];
            if (!entry || typeof entry !== 'object') continue;
            const rem = Number(entry.remainingSec);
            if (!Number.isFinite(rem) || rem <= 0) continue;
            const clamped = Math.min(MAX_BUFF_DURATION_SEC, Math.round(rem));
            out[id] = { remainingSec: clamped, expiresAt: now + clamped * 1000 };
        }
        return out;
    }

    function deserializeBuffs(raw, now) {
        const out = {};
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
        for (const id of BUFF_IDS) {
            const entry = raw[id];
            if (!entry || typeof entry !== 'object') continue;
            let rem = 0;
            const exp = Number(entry.expiresAt);
            const rawRem = Number(entry.remainingSec);
            if (Number.isFinite(exp) && exp > 0) {
                rem = (exp - now) / 1000;
            } else if (Number.isFinite(rawRem) && rawRem > 0) {
                rem = rawRem;
            }
            if (Number.isFinite(rem) && rem > 0) {
                out[id] = { remainingSec: Math.min(MAX_BUFF_DURATION_SEC, rem) };
            }
        }
        return out;
    }

    window.__GAME_BRIDGE__ = {
        getSavePayload(meta = {}) {
            const savedAt = Number.isFinite(meta?.savedAt) ? Math.round(meta.savedAt) : Date.now();
            const uid = (typeof meta?.uid === 'string' && meta.uid) ? meta.uid : (runtime.mpState.uid || null);
            const baseMaxHp = Number.isFinite(runtime.player.baseMaxHp) && runtime.player.baseMaxHp > 0 ? runtime.player.baseMaxHp : 100;
            const safeTier = runtime.PICKAXES?.[runtime.player.pickaxeTier] ? runtime.player.pickaxeTier : 'wood';
            const normTrinkets = normalizeTrinkets(runtime.ownedTrinkets, runtime.equippedTrinkets);
            const crown = normalizeCrownProgression(runtime.crownRank, runtime.crownProgress);
            return {
                version: 2, savedAt, uid, inventory: { ...runtime.inventory },
                crownRank: crown.rank, crownProgress: crown.progress,
                player: {
                    x: Math.round(runtime.mpState.scene === 'mine' ? runtime.player.x : (runtime.mpState.mineBackupPos?.x ?? (runtime.MAP_W / 2) * runtime.TILE_SIZE)),
                    y: Math.round(runtime.mpState.scene === 'mine' ? runtime.player.y : (runtime.mpState.mineBackupPos?.y ?? (runtime.MAP_H / 2 + 2) * runtime.TILE_SIZE)),
                    hp: Math.round(runtime.player.hp), maxHp: Math.round(baseMaxHp), pickaxeTier: safeTier
                },
                buffs: serializeBuffs(savedAt),
                activeBuffs: normalizeActiveBuffs(runtime.activeBuffs, savedAt),
                pickaxeTemper: normalizePickaxeTemper(runtime.pickaxeTemper),
                pickaxeDurability: normalizePickaxeDurability(runtime.pickaxeDurability, runtime.pickaxeTemper),
                ownedTrinkets: normTrinkets.ownedTrinkets,
                equippedTrinkets: normTrinkets.equippedTrinkets,
                dailyBounty: normalizeDailyBounty(runtime.dailyBounty, savedAt),
                smelterState: normalizeSmelterState(runtime.smelterState, savedAt),
                stash: normalizeStash(runtime.stash),
                foodBuff: normalizeFoodBuff(runtime.foodBuff, savedAt),
                torches: runtime.torches.map(t => ({ x: Math.round(t.x), y: Math.round(t.y), phase: Number(t.phase.toFixed(2)) })),
                arenaCenter: { ...runtime.arenaCenter }, mapW: runtime.MAP_W, mapH: runtime.MAP_H,
                mapData: runtime.map.map(r => r.join('')).join(''),
                tileSeedData: JSON.stringify(runtime.tileSeed.map(r => r.map(v => Math.min(99, Math.floor(v * 100))))),
                boss: runtime.boss ? { alive: true, x: Math.round(runtime.boss.x), y: Math.round(runtime.boss.y), hp: Math.round(runtime.boss.hp), maxHp: runtime.boss.maxHp, nextSpawnHpPct: runtime.boss.nextSpawnHpPct } : { alive: false }
            };
        },
        applySavePayload(data, options = {}) {
            // Reject payloads tagged with a different account uid (legacy payloads without uid still load).
            const expectedUid = (options && typeof options.expectedUid === 'string' && options.expectedUid)
                ? options.expectedUid
                : (typeof runtime.mpState?.uid === 'string' ? runtime.mpState.uid : '');
            if (data && typeof data.uid === 'string' && data.uid.length > 0 && expectedUid && data.uid !== expectedUid) {
                console.warn('Rejected save payload: uid mismatch');
                return false;
            }
            if (!data || !data.mapData || data.mapData.length !== runtime.MAP_W * runtime.MAP_H) return false;
            try {
                runtime.map = []; runtime.tileHP = []; runtime.tileSeed = [];
                const parsedSeed = data.tileSeedData ? JSON.parse(data.tileSeedData) : null;
                for (let y = 0; y < runtime.MAP_H; y++) {
                    runtime.map[y] = []; runtime.tileHP[y] = []; runtime.tileSeed[y] = [];
                    for (let x = 0; x < runtime.MAP_W; x++) {
                        const t = parseInt(data.mapData[y * runtime.MAP_W + x], 10), safeT = Number.isNaN(t) ? runtime.TILE.DIRT : t;
                        runtime.map[y][x] = safeT; runtime.tileHP[y][x] = runtime.TILE_DATA[safeT] ? runtime.TILE_DATA[safeT].hp : 45;
                        runtime.tileSeed[y][x] = (parsedSeed && parsedSeed[y] && typeof parsedSeed[y][x] === 'number') ? parsedSeed[y][x] / 100 : Math.random();
                    }
                }
                const safeInvInt = (val, fallback = 0) => {
                    if (typeof val === 'boolean' || val === null || val === undefined || val === '' || Array.isArray(val)) return fallback;
                    const n = Number(val);
                    return (Number.isFinite(n) && n >= 0) ? Math.floor(n) : fallback;
                };
                if (data.inventory && typeof data.inventory === 'object' && !Array.isArray(data.inventory)) {
                    runtime.inventory.dirt = safeInvInt(data.inventory.dirt, 0);
                    runtime.inventory.stone = safeInvInt(data.inventory.stone, 0);
                    runtime.inventory.ore = safeInvInt(data.inventory.ore, 0);
                    runtime.inventory.gel = safeInvInt(data.inventory.gel, 0);
                    runtime.inventory.torches = safeInvInt(data.inventory.torches, 4);
                    runtime.inventory.crowns = safeInvInt(data.inventory.crowns, 0);
                    for (const bk of BAR_KEYS) {
                        runtime.inventory[bk] = safeInvInt(data.inventory[bk], 0);
                    }
                }
                const nowMs = Date.now();
                runtime.buffs = deserializeBuffs(data.buffs, nowMs);
                runtime.activeBuffs = normalizeActiveBuffs(data.activeBuffs, nowMs);
                const crown = normalizeCrownProgression(data.crownRank, data.crownProgress);
                runtime.crownRank = crown.rank;
                runtime.crownProgress = crown.progress;
                runtime.pickaxeTemper = normalizePickaxeTemper(data.pickaxeTemper);
                runtime.pickaxeDurability = normalizePickaxeDurability(data.pickaxeDurability, runtime.pickaxeTemper);
                const trinkets = normalizeTrinkets(data.ownedTrinkets, data.equippedTrinkets);
                runtime.ownedTrinkets = trinkets.ownedTrinkets;
                runtime.equippedTrinkets = trinkets.equippedTrinkets;
                runtime.dailyBounty = normalizeDailyBounty(data.dailyBounty, nowMs);
                runtime.smelterState = normalizeSmelterState(data.smelterState, nowMs);
                runtime.stash = normalizeStash(data.stash);
                runtime.foodBuff = normalizeFoodBuff(data.foodBuff, nowMs);
                const finiteOr = (val, fallback) => {
                    if (val === null || val === undefined || val === '') return fallback;
                    const n = Number(val);
                    return Number.isFinite(n) ? n : fallback;
                };
                if (data.player) {
                    const fallbackX = (runtime.MAP_W / 2 + 0.5) * runtime.TILE_SIZE;
                    const fallbackY = (runtime.MAP_H / 2 + 2.5) * runtime.TILE_SIZE;
                    const sx = finiteOr(data.player.x, fallbackX);
                    const sy = finiteOr(data.player.y, fallbackY);
                    runtime.mpState.mineBackupPos = { x: sx, y: sy };
                    if (runtime.mpState.scene === 'mine') { runtime.player.x = sx; runtime.player.y = sy; runtime.camera.x = runtime.player.x; runtime.camera.y = runtime.player.y; }
                    const baseMax = (Number.isFinite(data.player.maxHp) && data.player.maxHp > 0) ? Math.round(data.player.maxHp) : 100;
                    runtime.player.baseMaxHp = baseMax;
                    const vitalityBonus = (runtime.buffs.vitality?.remainingSec || 0) > 0 ? (runtime.BUFF_DEFS?.vitality?.maxHpBonus || 30) : 0;
                    const crownMaxHpBonus = getCrownMaxHpBonus(runtime);
                    const activeMaxHpBonus = getActiveBuffMaxHpBonus(runtime, nowMs);
                    runtime.player.maxHp = baseMax + vitalityBonus + crownMaxHpBonus + activeMaxHpBonus;
                    runtime.player.hp = Math.max(1, Math.min(runtime.player.maxHp, Number.isFinite(data.player.hp) ? data.player.hp : runtime.player.maxHp));
                    runtime.player.pickaxeTier = runtime.PICKAXES[data.player.pickaxeTier] ? data.player.pickaxeTier : 'wood';
                    runtime.player.knockVx = 0; runtime.player.knockVy = 0; runtime.player.iFrames = 0;
                } else if (runtime.syncBuffEffects) {
                    runtime.syncBuffEffects();
                }
                runtime.torches = Array.isArray(data.torches)
                    ? data.torches.filter(t => t && typeof t === 'object' && Number.isFinite(Number(t.x)) && Number.isFinite(Number(t.y)))
                        .map(t => ({ x: Math.round(Number(t.x)), y: Math.round(Number(t.y)), phase: Number.isFinite(Number(t.phase)) ? Number(t.phase) : 0 }))
                    : [];
                if (data.arenaCenter && typeof data.arenaCenter === 'object' && !Array.isArray(data.arenaCenter)) {
                    runtime.arenaCenter = {
                        x: finiteOr(data.arenaCenter.x, runtime.arenaCenter.x),
                        y: finiteOr(data.arenaCenter.y, runtime.arenaCenter.y)
                    };
                }
                runtime.particles = []; runtime.shockwaves = []; runtime.floatingDrops = []; runtime.slimes = [];
                const arenaFallbackX = (runtime.arenaCenter.x + 0.5) * runtime.TILE_SIZE;
                const arenaFallbackY = (runtime.arenaCenter.y + 0.5) * runtime.TILE_SIZE;
                const bossX = finiteOr(data.boss?.x, arenaFallbackX);
                const bossY = finiteOr(data.boss?.y, arenaFallbackY);
                const rawBossMaxHp = finiteOr(data.boss?.maxHp, BOSS_CONFIG.maxHp);
                const safeBossMaxHp = rawBossMaxHp > 0 ? rawBossMaxHp : BOSS_CONFIG.maxHp;
                const safeBossHp = Math.max(1, Math.min(safeBossMaxHp, finiteOr(data.boss?.hp, safeBossMaxHp)));
                const safeSpawnPct = Math.max(0, Math.min(BOSS_CONFIG.initialNextSpawnHpPct, finiteOr(data.boss?.nextSpawnHpPct, BOSS_CONFIG.initialNextSpawnHpPct)));
                runtime.boss = (data.boss && data.boss.alive) ? {
                    x: bossX, y: bossY,
                    homeX: arenaFallbackX, homeY: arenaFallbackY,
                    hp: safeBossHp,
                    maxHp: safeBossMaxHp,
                    nextSpawnHpPct: safeSpawnPct, radius: BOSS_CONFIG.radius,
                    state: 'hop', stateTimer: 2.2, targetX: bossX, targetY: bossY,
                    startX: bossX, startY: bossY,
                    jumpProgress: 0, jumpHeight: 0, bouncePhase: 0, flashTimer: 0, knockVx: 0, knockVy: 0,
                    activeMinionIds: [], shieldActive: false, shieldLocked: false, leashTimer: 0
                } : null;
                runtime.updateHUD(); return true;
            } catch (err) { console.error('Apply save error:', err); return false; }
        },
        showToast: runtime.showToast,
        enterTownFromAuth() {
            runtime.mainMenuEl.classList.add('hidden');
            runtime.switchScene('town');
        },
        setSaveStatus(text) { if (runtime.saveStatusEl) runtime.saveStatusEl.textContent = text; },
        updateTownOthers(data, myUid) {
            const now = Date.now();
            const staleAfterMs = 20000;
            let count = 0;
            const safeData = data || {};
            const activeIds = new Set();
            Object.keys(safeData).forEach(uid => {
                const p = safeData[uid];
                if (!p || typeof p.t !== 'number' || !Number.isFinite(p.t) || (now - p.t) > staleAfterMs) return;
                count++;
                activeIds.add(uid);
                if (uid === myUid) return;
                const safeX = Number.isFinite(Number(p.x)) ? Math.round(Number(p.x)) : 0;
                const safeY = Number.isFinite(Number(p.y)) ? Math.round(Number(p.y)) : 0;
                const safeName = String(p.name || 'Player').trim().slice(0, 16) || 'Player';
                const safeStatus = normalizeStatus(p.status);
                if (!runtime.mpState.others[uid]) runtime.mpState.others[uid] = { x: safeX, y: safeY, tx: safeX, ty: safeY, name: safeName, status: safeStatus, t: p.t };
                else {
                    runtime.mpState.others[uid].tx = safeX;
                    runtime.mpState.others[uid].ty = safeY;
                    runtime.mpState.others[uid].name = safeName;
                    runtime.mpState.others[uid].status = safeStatus;
                    runtime.mpState.others[uid].t = p.t;
                }
            });
            Object.keys(runtime.mpState.others).forEach(uid => {
                if (!activeIds.has(uid)) delete runtime.mpState.others[uid];
            });
            runtime.mpState.townOnlineCount = Math.max(1, count);
            if (runtime.mpState.scene === 'town') runtime.hudSceneBadge.textContent = `TOWN (Online: ${runtime.mpState.townOnlineCount})`;
        },
        getPlayerState() { return { x: runtime.player.x, y: runtime.player.y, name: runtime.mpState.name, scene: runtime.mpState.scene, status: normalizeStatus(runtime.mpState.status) }; },
        setPlayerName(newName) {
            const clean = String(newName || '').trim().slice(0, 16);
            if (!clean) return;
            runtime.mpState.name = clean;
            localStorage.setItem('ck_nickname', clean);
            if (runtime.mpState.scene === 'town' && window.syncMyTownPos) window.syncMyTownPos(runtime.player.x, runtime.player.y, clean, true);
        }
    };
}
