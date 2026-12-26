// Atomic Town Lobby-only deposit of carried ores/bars into the Town Stash.
// Routed through txGuard (shared economy mutex + rollback on conflict) and normalized for legacy saves.

import { BAR_KEYS } from '../config/mechanics.js';
import { runEconomyTx } from '../sync/txGuard.js';

export const DEPOSIT_RESOURCE_KEYS = ['ore', ...BAR_KEYS];

export const STASH_DEFAULTS = Object.freeze(
    DEPOSIT_RESOURCE_KEYS.reduce((acc, key) => { acc[key] = 0; return acc; }, {})
);

export function sanitizeCount(val) {
    if (typeof val === 'boolean' || val === null || val === undefined || val === '' || Array.isArray(val)) return 0;
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
}

export function createEmptyStash() {
    return { ...STASH_DEFAULTS };
}

export function normalizeStash(raw) {
    const out = createEmptyStash();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const key of DEPOSIT_RESOURCE_KEYS) out[key] = sanitizeCount(raw[key]);
    return out;
}

export function isLobbyScene(state) {
    return state?.mpState?.scene === 'town';
}

export function getDepositableCounts(inventory) {
    const out = {};
    for (const key of DEPOSIT_RESOURCE_KEYS) {
        out[key] = inventory && typeof inventory === 'object' && !Array.isArray(inventory)
            ? sanitizeCount(inventory[key])
            : 0;
    }
    return out;
}

/**
 * Pure transition applied inside runEconomyTx. Lobby-only; deposits every carried ore/bar at once.
 */
export function applyLobbyDeposit(state) {
    if (!isLobbyScene(state)) return { ok: false, reason: 'lobby_required' };
    if (!state.inventory || typeof state.inventory !== 'object' || Array.isArray(state.inventory)) {
        return { ok: false, reason: 'nothing_to_deposit' };
    }
    const deposited = getDepositableCounts(state.inventory);
    const total = DEPOSIT_RESOURCE_KEYS.reduce((sum, key) => sum + deposited[key], 0);
    if (total <= 0) return { ok: false, reason: 'nothing_to_deposit' };
    const stash = normalizeStash(state.stash);
    for (const key of DEPOSIT_RESOURCE_KEYS) {
        if (deposited[key] <= 0) continue;
        // Zero the carried stack for this key so no negative or duplicate amount can remain.
        state.inventory[key] = 0;
        stash[key] += deposited[key];
    }
    state.stash = stash;
    return { ok: true, deposited, total, stash: { ...stash } };
}

export async function depositOresAndBars(state, { commitSave, expectedRevision, revision } = {}) {
    if (!isLobbyScene(state)) return { ok: false, reason: 'lobby_required' };
    return runEconomyTx(state, (s) => applyLobbyDeposit(s), { commitSave, expectedRevision, revision });
}

export function getStashSummary(state) {
    const stash = normalizeStash(state?.stash);
    const total = DEPOSIT_RESOURCE_KEYS.reduce((sum, key) => sum + stash[key], 0);
    return { stash, total };
}
