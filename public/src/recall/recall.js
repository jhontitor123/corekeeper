import { RECALL_CONFIG, TRINKET_DEFS } from '../config/mechanics.js';
import { isTrinketEquipped } from '../combat/trinkets.js';

/**
 * Returns Town Recall duration: 3s with Recall Charm equipped, else 5s base.
 */
export function getRecallDuration(state) {
    if (isTrinketEquipped(state?.equippedTrinkets, 'recall_charm')) {
        return TRINKET_DEFS.recall_charm.recallDurationSec;
    }
    return RECALL_CONFIG.baseDurationSec;
}

export function startTownRecall(state) {
    const duration = getRecallDuration(state);
    state.mpState.recallDuration = duration;
    state.mpState.recallTimer = duration;
    return duration;
}

/**
 * Cancel-on-hit is strictly active regardless of Recall Charm or buffs.
 */
export function cancelTownRecall(state, reason = 'hit') {
    const wasActive = (state?.mpState?.recallTimer || 0) > 0;
    if (state?.mpState) state.mpState.recallTimer = 0;
    return { cancelled: wasActive, reason };
}

export function stepTownRecall(state, dt) {
    if (!state?.mpState || state.mpState.recallTimer <= 0) {
        return { active: false, completed: false, progress: 0, remaining: 0 };
    }
    const dur = Math.max(0.1, state.mpState.recallDuration || RECALL_CONFIG.baseDurationSec);
    state.mpState.recallTimer = Math.max(0, state.mpState.recallTimer - Math.max(0, dt || 0));
    const remaining = state.mpState.recallTimer;
    const progress = Math.max(0, Math.min(1, 1 - remaining / dur));
    return {
        active: remaining > 0,
        completed: remaining <= 0,
        progress,
        remaining
    };
}
