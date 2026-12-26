import {
    TRINKET_SLOT_COUNT,
    TRINKET_DEFS,
    ACTIVE_BUFF_DEFS,
    ROYAL_OFFERING_DEFS,
    MAX_ACTIVE_BUFF_DURATION_MS,
    MAX_TOTAL_DAMAGE_REDUCTION,
    BLACKSMITH_STATION,
    canUseBlacksmith,
    BUFF_STATION,
    canUseBuffStation,
    hasResources,
    spendResources
} from '../config/mechanics.js?v=crown-buffs-2';
import { isTxLocked, runEconomyTx } from '../sync/txGuard.js';
import { grantCrownProgress } from '../progression/crown.js';

export function normalizeTrinkets(rawOwned, rawEquipped) {
    const ownedTrinkets = {};
    if (rawOwned && typeof rawOwned === 'object' && !Array.isArray(rawOwned)) {
        for (const id of Object.keys(TRINKET_DEFS)) {
            if (rawOwned[id]) ownedTrinkets[id] = true;
        }
    }

    const equippedTrinkets = Array(TRINKET_SLOT_COUNT).fill(null);
    if (Array.isArray(rawEquipped)) {
        const seen = new Set();
        let slot = 0;
        for (let i = 0; i < rawEquipped.length && slot < TRINKET_SLOT_COUNT; i++) {
            const id = rawEquipped[i];
            if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(TRINKET_DEFS, id) && ownedTrinkets[id] && !seen.has(id)) {
                equippedTrinkets[slot++] = id;
                seen.add(id);
            }
        }
    }
    return { ownedTrinkets, equippedTrinkets };
}

function applyEquipTrinket(state, trinketId, slotIndex = -1) {
    const norm = normalizeTrinkets(state.ownedTrinkets, state.equippedTrinkets);
    state.ownedTrinkets = norm.ownedTrinkets;
    state.equippedTrinkets = norm.equippedTrinkets;

    if (!TRINKET_DEFS[trinketId] || !state.ownedTrinkets[trinketId]) {
        return { ok: false, reason: 'not_owned' };
    }
    const existingIdx = state.equippedTrinkets.indexOf(trinketId);
    if (existingIdx !== -1) {
        return { ok: true, slotIndex: existingIdx, alreadyEquipped: true };
    }
    let targetSlot = slotIndex;
    if (!Number.isInteger(targetSlot) || targetSlot < 0 || targetSlot >= TRINKET_SLOT_COUNT) {
        targetSlot = state.equippedTrinkets.indexOf(null);
        if (targetSlot === -1) targetSlot = 0;
    }
    state.equippedTrinkets[targetSlot] = trinketId;
    return { ok: true, slotIndex: targetSlot, equippedTrinkets: [...state.equippedTrinkets] };
}

export function equipTrinket(state, trinketId, slotIndex = -1, opts = undefined) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (typeof opts?.commitSave === 'function') {
        return runEconomyTx(state, (s) => applyEquipTrinket(s, trinketId, slotIndex), opts);
    }
    if (isTxLocked()) return { ok: false, reason: 'busy' };
    return applyEquipTrinket(state, trinketId, slotIndex);
}

function applyUnequipTrinket(state, slotIndex) {
    const norm = normalizeTrinkets(state.ownedTrinkets, state.equippedTrinkets);
    state.ownedTrinkets = norm.ownedTrinkets;
    state.equippedTrinkets = norm.equippedTrinkets;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= TRINKET_SLOT_COUNT) {
        return { ok: false, reason: 'invalid_slot' };
    }
    state.equippedTrinkets[slotIndex] = null;
    return { ok: true, equippedTrinkets: [...state.equippedTrinkets] };
}

export function unequipTrinket(state, slotIndex, opts = undefined) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (typeof opts?.commitSave === 'function') {
        return runEconomyTx(state, (s) => applyUnequipTrinket(s, slotIndex), opts);
    }
    if (isTxLocked()) return { ok: false, reason: 'busy' };
    return applyUnequipTrinket(state, slotIndex);
}

export function isTrinketEquipped(equippedTrinkets, trinketId) {
    return Array.isArray(equippedTrinkets) && equippedTrinkets.includes(trinketId);
}

export function getTrinketMiningSpeedBonus(equippedTrinkets) {
    if (!Array.isArray(equippedTrinkets)) return 0;
    let bonus = 0;
    for (const id of equippedTrinkets) {
        const def = id ? TRINKET_DEFS[id] : null;
        if (def?.miningSpeedBonus) bonus += def.miningSpeedBonus;
    }
    return bonus;
}

export function getTrinketDamageReduction(equippedTrinkets) {
    if (!Array.isArray(equippedTrinkets)) return 0;
    let total = 0;
    const seen = new Set();
    for (const id of equippedTrinkets) {
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const def = TRINKET_DEFS[id];
        if (Number.isFinite(def?.slimeDamageReduction) && def.slimeDamageReduction > 0) {
            total += def.slimeDamageReduction;
        }
    }
    return Math.min(MAX_TOTAL_DAMAGE_REDUCTION, total);
}

/**
 * Timestamp-based activeBuffs normalization & expiry pruning (immune to stale/corrupt saves).
 */
export function normalizeActiveBuffs(raw, nowMs = Date.now()) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    for (const id of Object.keys(ACTIVE_BUFF_DEFS)) {
        const entry = raw[id];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const exp = Number(entry.expiresAt);
        if (!Number.isFinite(exp) || exp <= now) continue;
        const clampedExp = Math.min(now + MAX_ACTIVE_BUFF_DURATION_MS, Math.round(exp));
        out[id] = { expiresAt: clampedExp };
    }
    return out;
}

export function pruneExpiredActiveBuffs(activeBuffs, nowMs = Date.now()) {
    const expired = [];
    if (!activeBuffs || typeof activeBuffs !== 'object') return expired;
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    for (const id of Object.keys(activeBuffs)) {
        const exp = Number(activeBuffs[id]?.expiresAt);
        if (!ACTIVE_BUFF_DEFS[id] || !Number.isFinite(exp) || exp <= now) {
            delete activeBuffs[id];
            expired.push(id);
        }
    }
    return expired;
}

export function isActiveBuffValid(state, buffId, nowMs = Date.now()) {
    const exp = Number(state?.activeBuffs?.[buffId]?.expiresAt);
    return Number.isFinite(exp) && exp > nowMs;
}

function applyActivateTimedBuff(state, buffId, nowMs = Date.now()) {
    const def = ACTIVE_BUFF_DEFS[buffId];
    if (!def) return { ok: false, reason: 'invalid_buff' };
    if (!hasResources(state.inventory, def.cost)) {
        return { ok: false, reason: 'insufficient_resources', cost: { ...def.cost } };
    }
    if (!state.activeBuffs || typeof state.activeBuffs !== 'object' || Array.isArray(state.activeBuffs)) state.activeBuffs = {};
    spendResources(state.inventory, def.cost);
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const expiresAt = Math.min(now + MAX_ACTIVE_BUFF_DURATION_MS, Math.round(now + def.durationSec * 1000));
    state.activeBuffs[buffId] = { expiresAt };
    return { ok: true, buffId, expiresAt };
}

export function activateTimedBuff(state, buffId, nowMs = Date.now(), opts = undefined) {
    const def = ACTIVE_BUFF_DEFS[buffId];
    if (!def) return { ok: false, reason: 'invalid_buff' };
    // Station-only blessings must be bought at the Town Buff Station, never via the Guild panel.
    if (def.stationOnly) {
        return { ok: false, reason: 'station_required', message: BUFF_STATION.message };
    }
    if (typeof opts?.commitSave === 'function') {
        return runEconomyTx(state, (s) => applyActivateTimedBuff(s, buffId, nowMs), opts);
    }
    if (isTxLocked()) return { ok: false, reason: 'busy' };
    return applyActivateTimedBuff(state, buffId, nowMs);
}

/**
 * Buff Station (Town Hub) purchase: station-range gated, stationOnly offers only,
 * routed through the shared economy mutex + commitSave/Firestore rev transaction.
 */
export function activateBuffStationBuff(state, buffId, nowMs = Date.now(), opts = undefined) {
    const def = ACTIVE_BUFF_DEFS[buffId];
    if (!def || !def.stationOnly) return { ok: false, reason: 'invalid_buff' };
    if (!canUseBuffStation(state)) {
        return { ok: false, reason: 'station_required', message: BUFF_STATION.message };
    }
    if (typeof opts?.commitSave === 'function') {
        return runEconomyTx(state, (s) => applyActivateTimedBuff(s, buffId, nowMs), opts);
    }
    if (isTxLocked()) return { ok: false, reason: 'busy' };
    return applyActivateTimedBuff(state, buffId, nowMs);
}

/**
 * Repeatable endgame resource/boss-drop sink granting a timed buff via activeBuffs.
 * Protected by the unified economy mutex and full rollback on commitSave failure/conflict.
 */
export async function performRoyalOffering(state, offeringId, { nowMs = Date.now(), commitSave, expectedRevision, revision } = {}) {
    const offering = ROYAL_OFFERING_DEFS[offeringId];
    if (!offering) return { ok: false, reason: 'invalid_offering' };
    const buffDef = ACTIVE_BUFF_DEFS[offering.buffId];
    if (!buffDef) return { ok: false, reason: 'invalid_buff' };

    return runEconomyTx(state, (s) => {
        if (!hasResources(s.inventory, offering.cost)) {
            return { ok: false, reason: 'insufficient_resources', cost: { ...offering.cost } };
        }
        const now = Number.isFinite(nowMs) ? nowMs : Date.now();
        s.activeBuffs = normalizeActiveBuffs(s.activeBuffs, now);
        spendResources(s.inventory, offering.cost);
        const expiresAt = Math.min(now + MAX_ACTIVE_BUFF_DURATION_MS, Math.round(now + offering.durationSec * 1000));
        s.activeBuffs[offering.buffId] = { expiresAt };
        // Each paid offering grants Crown progression once; txGuard rolls this back with the rest on conflict.
        const crown = grantCrownProgress(s, 'offering');
        s.syncBuffEffects?.();
        return {
            ok: true,
            offeringId,
            buffId: offering.buffId,
            expiresAt,
            cost: { ...offering.cost },
            crown: {
                granted: crown.granted === true,
                capped: crown.capped === true,
                amount: crown.amount || 0,
                previousRank: crown.previousRank,
                rank: crown.rank,
                progress: crown.progress,
                rankedUp: crown.rankedUp === true
            }
        };
    }, { commitSave, expectedRevision, revision });
}

export function getActiveBuffMiningSpeedMult(state, nowMs = Date.now()) {
    let mult = 1.0;
    for (const id of Object.keys(ACTIVE_BUFF_DEFS)) {
        const def = ACTIVE_BUFF_DEFS[id];
        if (Number.isFinite(def.miningSpeedMult) && isActiveBuffValid(state, id, nowMs)) {
            mult = Math.max(mult, def.miningSpeedMult);
        }
    }
    // Preserve compatibility with legacy Crown buff (`miningBoost`)
    if ((state?.buffs?.miningBoost?.remainingSec || 0) > 0) {
        mult = Math.max(mult, state?.BUFF_DEFS?.miningBoost?.miningSpeedMult || 1.5);
    }
    return mult;
}

export function getActiveBuffMaxHpBonus(state, nowMs = Date.now()) {
    let total = 0;
    for (const id of Object.keys(ACTIVE_BUFF_DEFS)) {
        const bonus = Number(ACTIVE_BUFF_DEFS[id].maxHpBonus);
        if (Number.isFinite(bonus) && bonus > 0 && isActiveBuffValid(state, id, nowMs)) total += bonus;
    }
    return total;
}

export function getActiveBuffRegenPerSec(state, nowMs = Date.now()) {
    let total = 0;
    for (const id of Object.keys(ACTIVE_BUFF_DEFS)) {
        const regen = Number(ACTIVE_BUFF_DEFS[id].regenPerSec);
        if (Number.isFinite(regen) && regen > 0 && isActiveBuffValid(state, id, nowMs)) total += regen;
    }
    return total;
}

export function getActiveBuffDropChanceBonus(state, nowMs = Date.now()) {
    let total = 0;
    for (const id of Object.keys(ACTIVE_BUFF_DEFS)) {
        const bonus = Number(ACTIVE_BUFF_DEFS[id].dropChanceBonus);
        if (Number.isFinite(bonus) && bonus > 0 && isActiveBuffValid(state, id, nowMs)) total += bonus;
    }
    return total;
}

/**
 * Centralized incoming damage & i-frames calculation applying `slime_guard`
 * and equipped trinket `slimeDamageReduction` (capped by MAX_TOTAL_DAMAGE_REDUCTION).
 */
export function calculateIncomingDamage(baseAmount, state, nowMs = Date.now(), baseIFramesSec = 0.85) {
    const raw = Math.max(0, Number.isFinite(Number(baseAmount)) ? Number(baseAmount) : 0);
    const guardActive = isActiveBuffValid(state, 'slime_guard', nowMs);
    const guardDef = ACTIVE_BUFF_DEFS.slime_guard;
    const trinketDR = getTrinketDamageReduction(state?.equippedTrinkets);
    const totalDR = Math.min(MAX_TOTAL_DAMAGE_REDUCTION, (guardActive ? guardDef.damageReduction : 0) + trinketDR);
    if (totalDR <= 0 && !guardActive) {
        return { damage: Math.round(raw), iFrames: baseIFramesSec, reducedBy: 0, guardActive: false, trinketDR: 0 };
    }
    const damage = raw <= 0 ? 0 : Math.max(1, Math.round(raw * (1 - totalDR)));
    return {
        damage,
        iFrames: baseIFramesSec + (guardActive ? guardDef.extraIFramesSec : 0),
        reducedBy: Math.max(0, Math.round(raw) - damage),
        guardActive,
        trinketDR
    };
}
