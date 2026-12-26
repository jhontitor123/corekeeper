import {
    TRINKET_SLOT_COUNT,
    TRINKET_DEFS,
    ACTIVE_BUFF_DEFS,
    MAX_ACTIVE_BUFF_DURATION_MS,
    BLACKSMITH_STATION,
    canUseBlacksmith,
    hasResources,
    spendResources
} from '../config/mechanics.js';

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
        for (let i = 0; i < Math.min(TRINKET_SLOT_COUNT, rawEquipped.length); i++) {
            const id = rawEquipped[i];
            if (typeof id === 'string' && TRINKET_DEFS[id] && ownedTrinkets[id] && !seen.has(id)) {
                equippedTrinkets[i] = id;
                seen.add(id);
            }
        }
    }
    return { ownedTrinkets, equippedTrinkets };
}

export function equipTrinket(state, trinketId, slotIndex = -1) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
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

export function unequipTrinket(state, slotIndex) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (!Array.isArray(state.equippedTrinkets)) {
        state.equippedTrinkets = Array(TRINKET_SLOT_COUNT).fill(null);
    }
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= TRINKET_SLOT_COUNT) {
        return { ok: false, reason: 'invalid_slot' };
    }
    state.equippedTrinkets[slotIndex] = null;
    return { ok: true, equippedTrinkets: [...state.equippedTrinkets] };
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

/**
 * Timestamp-based activeBuffs normalization & expiry pruning (immune to stale saves).
 */
export function normalizeActiveBuffs(raw, nowMs = Date.now()) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    for (const id of Object.keys(ACTIVE_BUFF_DEFS)) {
        const entry = raw[id];
        if (!entry || typeof entry !== 'object') continue;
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

export function activateTimedBuff(state, buffId, nowMs = Date.now()) {
    const def = ACTIVE_BUFF_DEFS[buffId];
    if (!def) return { ok: false, reason: 'invalid_buff' };
    if (!hasResources(state.inventory, def.cost)) {
        return { ok: false, reason: 'insufficient_resources', cost: { ...def.cost } };
    }
    if (!state.activeBuffs || typeof state.activeBuffs !== 'object') state.activeBuffs = {};
    spendResources(state.inventory, def.cost);
    const expiresAt = Math.round(nowMs + def.durationSec * 1000);
    state.activeBuffs[buffId] = { expiresAt };
    return { ok: true, buffId, expiresAt };
}

export function getActiveBuffMiningSpeedMult(state, nowMs = Date.now()) {
    let mult = 1.0;
    if (isActiveBuffValid(state, 'mining_frenzy', nowMs)) {
        mult = Math.max(mult, ACTIVE_BUFF_DEFS.mining_frenzy.miningSpeedMult);
    }
    // Preserve compatibility with legacy Crown buff (`miningBoost`)
    if ((state?.buffs?.miningBoost?.remainingSec || 0) > 0) {
        mult = Math.max(mult, state?.BUFF_DEFS?.miningBoost?.miningSpeedMult || 1.5);
    }
    return mult;
}

/**
 * Centralized incoming damage & i-frames calculation applying `slime_guard`.
 */
export function calculateIncomingDamage(baseAmount, state, nowMs = Date.now(), baseIFramesSec = 0.85) {
    const raw = Math.max(0, Number(baseAmount) || 0);
    const guardActive = isActiveBuffValid(state, 'slime_guard', nowMs);
    if (!guardActive) {
        return { damage: Math.round(raw), iFrames: baseIFramesSec, reducedBy: 0, guardActive: false };
    }
    const def = ACTIVE_BUFF_DEFS.slime_guard;
    const damage = Math.max(1, Math.round(raw * (1 - def.damageReduction)));
    return {
        damage,
        iFrames: baseIFramesSec + def.extraIFramesSec,
        reducedBy: Math.max(0, Math.round(raw) - damage),
        guardActive: true
    };
}
