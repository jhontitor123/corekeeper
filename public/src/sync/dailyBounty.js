import {
    DAILY_BOUNTY_DEFS,
    DAILY_BOUNTY_IDS,
    getUTCDateKey,
    grantResources
} from '../config/mechanics.js';

let claimInFlight = false;

export function createEmptyDailyBounty(dayKey = getUTCDateKey()) {
    const progress = {};
    const claimed = {};
    for (const id of DAILY_BOUNTY_IDS) {
        progress[id] = 0;
        claimed[id] = false;
    }
    return { dayKey, progress, claimed };
}

/**
 * Normalizes daily bounty state for legacy saves & automatically resets on UTC day rollover.
 */
export function normalizeDailyBounty(raw, nowMs = Date.now()) {
    const today = getUTCDateKey(nowMs);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.dayKey !== today) {
        return createEmptyDailyBounty(today);
    }
    const progress = {};
    const claimed = {};
    for (const id of DAILY_BOUNTY_IDS) {
        const target = DAILY_BOUNTY_DEFS[id].target;
        const rawP = Number(raw.progress?.[id]);
        progress[id] = Number.isFinite(rawP) ? Math.max(0, Math.min(target, Math.floor(rawP))) : 0;
        claimed[id] = raw.claimed?.[id] === true;
    }
    return { dayKey: today, progress, claimed };
}

export function ensureCurrentDailyBounty(state, nowMs = Date.now()) {
    const norm = normalizeDailyBounty(state?.dailyBounty, nowMs);
    state.dailyBounty = norm;
    return norm;
}

export function recordBountyProgress(state, bountyId, delta = 1, nowMs = Date.now()) {
    const def = DAILY_BOUNTY_DEFS[bountyId];
    if (!def) return null;
    const bounty = ensureCurrentDailyBounty(state, nowMs);
    const prev = bounty.progress[bountyId] || 0;
    const next = Math.max(0, Math.min(def.target, prev + Math.max(0, Math.floor(delta))));
    bounty.progress[bountyId] = next;
    return {
        bountyId,
        dayKey: bounty.dayKey,
        progress: next,
        target: def.target,
        completed: next >= def.target,
        justCompleted: prev < def.target && next >= def.target,
        claimed: bounty.claimed[bountyId] === true
    };
}

/**
 * Atomic bounty reward claim with conflict-guard rollback (prevents double-claim).
 */
export async function claimDailyBounty(state, bountyId, { nowMs = Date.now(), commitSave } = {}) {
    if (claimInFlight) return { ok: false, reason: 'busy' };
    const def = DAILY_BOUNTY_DEFS[bountyId];
    if (!def) return { ok: false, reason: 'invalid_bounty' };

    const bounty = ensureCurrentDailyBounty(state, nowMs);
    if (bounty.claimed[bountyId] === true) {
        return { ok: false, reason: 'already_claimed' };
    }
    if ((bounty.progress[bountyId] || 0) < def.target) {
        return { ok: false, reason: 'incomplete', progress: bounty.progress[bountyId] || 0, target: def.target };
    }

    claimInFlight = true;
    const invSnapshot = { ...state.inventory };
    const bountySnapshot = {
        dayKey: bounty.dayKey,
        progress: { ...bounty.progress },
        claimed: { ...bounty.claimed }
    };
    try {
        bounty.claimed[bountyId] = true;
        grantResources(state.inventory, def.reward);

        if (typeof commitSave === 'function') {
            const saved = await commitSave();
            if (!saved) {
                state.inventory = invSnapshot;
                state.dailyBounty = bountySnapshot;
                return { ok: false, reason: 'conflict' };
            }
        }
        return { ok: true, bountyId, dayKey: bounty.dayKey, reward: { ...def.reward } };
    } catch (err) {
        state.inventory = invSnapshot;
        state.dailyBounty = bountySnapshot;
        return { ok: false, reason: 'conflict', error: err };
    } finally {
        claimInFlight = false;
    }
}
