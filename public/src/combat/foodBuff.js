// Separate `foodBuff` slot (with `expiresAt` timestamp + small buff metadata).
// Completely distinct from healing_gel / activeBuffs: never touches inventory.gel or activeBuffs.

export const FOOD_BUFF_MAX_DURATION_MS = 300 * 1000;

export const FOOD_BUFF_DEFS = {
    hearty_stew: {
        id: 'hearty_stew',
        label: 'Hearty Stew',
        icon: '🍲',
        durationSec: 180,
        miningSpeedMult: 1.15,
        stats: '+15% Mining Speed'
    },
    spicy_skewer: {
        id: 'spicy_skewer',
        label: 'Spicy Skewer',
        icon: '🍢',
        durationSec: 120,
        miningSpeedMult: 1.2,
        stats: '+20% Mining Speed'
    }
};

export const FOOD_BUFF_IDS = Object.keys(FOOD_BUFF_DEFS);

export function createEmptyFoodBuff() {
    return null;
}

/**
 * Legacy/malformed saves normalize to `null`. Expiry is clamped to [now, now + FOOD_BUFF_MAX_DURATION_MS].
 */
export function normalizeFoodBuff(raw, nowMs = Date.now()) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const id = raw.id;
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(FOOD_BUFF_DEFS, id)) return null;
    const exp = Number(raw.expiresAt);
    if (!Number.isFinite(exp)) return null;
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    if (exp <= now) return null;
    return { id, expiresAt: Math.min(Math.round(exp), Math.round(now + FOOD_BUFF_MAX_DURATION_MS)) };
}

export function applyFoodBuff(state, foodId = 'hearty_stew', { nowMs = Date.now(), durationSec } = {}) {
    if (!state || typeof state !== 'object') return { ok: false, reason: 'invalid_state' };
    const def = FOOD_BUFF_DEFS[foodId];
    if (!def) return { ok: false, reason: 'invalid_food' };
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    const durSec = Number.isFinite(Number(durationSec)) && Number(durationSec) > 0 ? Number(durationSec) : def.durationSec;
    const expiresAt = Math.min(Math.round(now + FOOD_BUFF_MAX_DURATION_MS), Math.round(now + durSec * 1000));
    state.foodBuff = { id: foodId, expiresAt };
    return { ok: true, id: foodId, expiresAt, buff: { ...state.foodBuff } };
}

export function pruneExpiredFoodBuff(state, nowMs = Date.now()) {
    const had = !!(state && state.foodBuff);
    if (!state || typeof state !== 'object') return false;
    state.foodBuff = normalizeFoodBuff(state.foodBuff, nowMs);
    return had && state.foodBuff === null;
}

export function getActiveFoodBuff(state, nowMs = Date.now()) {
    const norm = normalizeFoodBuff(state?.foodBuff, nowMs);
    if (!norm) return null;
    const def = FOOD_BUFF_DEFS[norm.id];
    return { ...def, ...norm };
}

export function isFoodBuffActive(state, nowMs = Date.now()) {
    return normalizeFoodBuff(state?.foodBuff, nowMs) !== null;
}

export function getFoodBuffMiningSpeedMult(state, nowMs = Date.now()) {
    const active = getActiveFoodBuff(state, nowMs);
    return active && Number.isFinite(active.miningSpeedMult) ? active.miningSpeedMult : 1.0;
}
