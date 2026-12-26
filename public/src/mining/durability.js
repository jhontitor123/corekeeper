import {
    PICKAXE_SPECS,
    PICKAXE_ORDER,
    ZERO_DURABILITY_SPEED_MULT,
    DURABILITY_LOSS_PER_BREAK,
    getTierSpeedPenalty,
    getDefaultPickaxeDurabilityMap
} from '../config/mechanics.js';
import { getTrinketMiningSpeedBonus, getActiveBuffMiningSpeedMult } from '../combat/trinkets.js';

/**
 * Backward-compatible normalization of per-pickaxe durability for legacy saves.
 */
export function normalizePickaxeDurability(raw) {
    const defaults = getDefaultPickaxeDurabilityMap();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
    const out = {};
    for (const tier of PICKAXE_ORDER) {
        const spec = PICKAXE_SPECS[tier];
        const entry = raw[tier];
        const max = spec.maxDurability;
        if (entry && typeof entry === 'object' && Number.isFinite(Number(entry.durability))) {
            const cur = Math.max(0, Math.min(max, Number(entry.durability)));
            out[tier] = { durability: cur, maxDurability: max };
        } else if (Number.isFinite(Number(entry))) {
            const cur = Math.max(0, Math.min(max, Number(entry)));
            out[tier] = { durability: cur, maxDurability: max };
        } else {
            out[tier] = defaults[tier];
        }
    }
    return out;
}

export function getPickaxeDurability(state, tier = state?.player?.pickaxeTier || 'wood') {
    const safeTier = PICKAXE_SPECS[tier] ? tier : 'wood';
    if (!state.pickaxeDurability || typeof state.pickaxeDurability !== 'object') {
        state.pickaxeDurability = normalizePickaxeDurability(null);
    }
    const spec = PICKAXE_SPECS[safeTier];
    const entry = state.pickaxeDurability[safeTier] || { durability: spec.maxDurability, maxDurability: spec.maxDurability };
    const current = Math.max(0, Math.min(spec.maxDurability, Number(entry.durability) || 0));
    const max = spec.maxDurability;
    return {
        tier: safeTier,
        current,
        max,
        ratio: max > 0 ? current / max : 1,
        broken: current <= 0
    };
}

/**
 * Decrement durability on hit/break. Clamps safely at 0 (never negative).
 */
export function consumePickaxeDurability(state, tier = state?.player?.pickaxeTier || 'wood', amount = DURABILITY_LOSS_PER_BREAK) {
    const safeTier = PICKAXE_SPECS[tier] ? tier : 'wood';
    if (!state.pickaxeDurability || typeof state.pickaxeDurability !== 'object') {
        state.pickaxeDurability = normalizePickaxeDurability(null);
    }
    const spec = PICKAXE_SPECS[safeTier];
    const prev = state.pickaxeDurability[safeTier]
        ? Math.max(0, Math.min(spec.maxDurability, Number(state.pickaxeDurability[safeTier].durability) || 0))
        : spec.maxDurability;
    const loss = Math.max(0, Number(amount) || 0);
    const next = Math.max(0, prev - loss);
    state.pickaxeDurability[safeTier] = { durability: next, maxDurability: spec.maxDurability };
    return {
        tier: safeTier,
        current: next,
        max: spec.maxDurability,
        justBroke: prev > 0 && next <= 0,
        broken: next <= 0
    };
}

/**
 * Centralized mining speed calculation combining:
 * - pickaxe base speedMult
 * - tier gap penalty (0.4x when mining +1 tier above pickaxe)
 * - 0-durability penalty (0.35x, never softlocks mining)
 * - equipped trinkets (miner_ring +25%)
 * - active buffs (mining_frenzy + legacy miningBoost)
 */
export function getEffectiveMiningSpeed(state, { tileTier = 0, nowMs = Date.now() } = {}) {
    const tierKey = PICKAXE_SPECS[state?.player?.pickaxeTier] ? state.player.pickaxeTier : 'wood';
    const spec = PICKAXE_SPECS[tierKey];
    const tierPenalty = getTierSpeedPenalty(spec.tier, tileTier);
    const dur = getPickaxeDurability(state, tierKey);
    const durabilityPenalty = dur.broken ? ZERO_DURABILITY_SPEED_MULT : 1.0;
    const trinketBonus = getTrinketMiningSpeedBonus(state?.equippedTrinkets);
    const buffMult = getActiveBuffMiningSpeedMult(state, nowMs);
    const totalMult = tierPenalty * durabilityPenalty * (1 + trinketBonus) * buffMult;
    return {
        pickaxeSpeedMult: spec.speedMult,
        tierPenalty,
        durabilityPenalty,
        trinketBonus,
        buffMult,
        multiplier: totalMult,
        effectiveDpsFactor: spec.speedMult * totalMult,
        broken: dur.broken
    };
}
