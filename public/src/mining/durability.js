import {
    PICKAXE_SPECS,
    PICKAXE_ORDER,
    ZERO_DURABILITY_SPEED_MULT,
    DURABILITY_LOSS_PER_BREAK,
    canMineTileTier,
    getTierSpeedPenalty,
    normalizeTemperLevel,
    getTemperBonus,
    getPickaxeEffectiveMaxDurability,
    clampEffectiveMiningSpeed,
    getDefaultPickaxeDurabilityMap,
    getDefaultPickaxeTemperMap
} from '../config/mechanics.js';
import { getTrinketMiningSpeedBonus, getActiveBuffMiningSpeedMult } from '../combat/trinkets.js';
import { getFoodBuffMiningSpeedMult } from '../combat/foodBuff.js';
import { getCrownMiningSpeedMult } from '../progression/crown.js';

/**
 * Backward-compatible normalization of per-pickaxe temper levels (integer 0..2).
 */
export function normalizePickaxeTemper(raw) {
    const defaults = getDefaultPickaxeTemperMap();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
    const out = {};
    for (const tier of PICKAXE_ORDER) {
        out[tier] = normalizeTemperLevel(raw[tier]);
    }
    return out;
}

export function getPickaxeTemperLevel(state, tier = state?.player?.pickaxeTier || 'wood') {
    const safeTier = PICKAXE_SPECS[tier] ? tier : 'wood';
    if (!state?.pickaxeTemper || typeof state.pickaxeTemper !== 'object') {
        return 0;
    }
    return normalizeTemperLevel(state.pickaxeTemper[safeTier]);
}

export function getPickaxeMaxDurability(state, tier = state?.player?.pickaxeTier || 'wood') {
    const safeTier = PICKAXE_SPECS[tier] ? tier : 'wood';
    const temper = getPickaxeTemperLevel(state, safeTier);
    return getPickaxeEffectiveMaxDurability(safeTier, temper);
}

/**
 * Backward-compatible normalization of per-pickaxe durability for legacy saves.
 * Clamps durability to [0, effectiveMaxDurability] using normalized temper map.
 */
export function normalizePickaxeDurability(raw, temperMap = null) {
    const safeTemper = temperMap ? normalizePickaxeTemper(temperMap) : getDefaultPickaxeTemperMap();
    const defaults = getDefaultPickaxeDurabilityMap();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        const out = {};
        for (const tier of PICKAXE_ORDER) {
            const max = getPickaxeEffectiveMaxDurability(tier, safeTemper[tier]);
            out[tier] = { durability: defaults[tier].durability, maxDurability: max };
        }
        return out;
    }
    const out = {};
    for (const tier of PICKAXE_ORDER) {
        const max = getPickaxeEffectiveMaxDurability(tier, safeTemper[tier]);
        const entry = raw[tier];
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            const d = entry.durability;
            if (typeof d === 'number' && Number.isFinite(d)) {
                const cur = Math.max(0, Math.min(max, d));
                out[tier] = { durability: cur, maxDurability: max };
            } else {
                out[tier] = { durability: Math.min(max, defaults[tier].durability), maxDurability: max };
            }
        } else if (typeof entry === 'number' && Number.isFinite(entry)) {
            const cur = Math.max(0, Math.min(max, entry));
            out[tier] = { durability: cur, maxDurability: max };
        } else {
            out[tier] = { durability: Math.min(max, defaults[tier].durability), maxDurability: max };
        }
    }
    return out;
}

export function getPickaxeDurability(state, tier = state?.player?.pickaxeTier || 'wood') {
    const safeTier = PICKAXE_SPECS[tier] ? tier : 'wood';
    if (!state.pickaxeTemper || typeof state.pickaxeTemper !== 'object') {
        state.pickaxeTemper = getDefaultPickaxeTemperMap();
    }
    if (!state.pickaxeDurability || typeof state.pickaxeDurability !== 'object') {
        state.pickaxeDurability = normalizePickaxeDurability(null, state.pickaxeTemper);
    }
    const temperLevel = getPickaxeTemperLevel(state, safeTier);
    const max = getPickaxeEffectiveMaxDurability(safeTier, temperLevel);
    const entry = state.pickaxeDurability[safeTier] || { durability: max, maxDurability: max };
    const current = Math.max(0, Math.min(max, Number.isFinite(Number(entry.durability)) ? Number(entry.durability) : 0));
    return {
        tier: safeTier,
        current,
        max,
        temperLevel,
        ratio: max > 0 ? current / max : 1,
        broken: current <= 0
    };
}

/**
 * Decrement durability on hit/break. Clamps safely at 0 (never negative).
 */
export function consumePickaxeDurability(state, tier = state?.player?.pickaxeTier || 'wood', amount = DURABILITY_LOSS_PER_BREAK) {
    const safeTier = PICKAXE_SPECS[tier] ? tier : 'wood';
    const max = getPickaxeMaxDurability(state, safeTier);
    if (!state.pickaxeDurability || typeof state.pickaxeDurability !== 'object') {
        state.pickaxeDurability = normalizePickaxeDurability(null, state.pickaxeTemper);
    }
    const prevRaw = Number(state.pickaxeDurability[safeTier]?.durability);
    const prev = Number.isFinite(prevRaw) ? Math.max(0, Math.min(max, prevRaw)) : max;
    const loss = Math.max(0, Number(amount) || 0);
    const next = Math.max(0, prev - loss);
    state.pickaxeDurability[safeTier] = { durability: next, maxDurability: max };
    return {
        tier: safeTier,
        current: next,
        max,
        justBroke: prev > 0 && next <= 0,
        broken: next <= 0
    };
}

/**
 * Centralized mining speed calculation combining:
 * - pickaxe base speedMult
 * - tier gap penalty (0.4x when mining +1 tier above pickaxe)
 * - 0-durability penalty (0.35x, never softlocks mining)
 * - temper speed bonus (+0% / +12% / +25%)
 * - equipped trinkets (miner_ring +25%)
 * - active buffs (mining_frenzy, core_haste + legacy miningBoost)
 * - Crown rank passive mining speed bonus (CROWN_PROGRESSION, 3% per rank)
 * Tier gate (+1 cap / Crystal Ore requires Golden Pickaxe) is checked strictly independently of temper!
 */
export function getEffectiveMiningSpeed(state, { tileTier = 0, nowMs = Date.now() } = {}) {
    const tierKey = PICKAXE_SPECS[state?.player?.pickaxeTier] ? state.player.pickaxeTier : 'wood';
    const spec = PICKAXE_SPECS[tierKey];
    const canMine = canMineTileTier(spec.tier, tileTier);
    const tierPenalty = getTierSpeedPenalty(spec.tier, tileTier);
    const dur = getPickaxeDurability(state, tierKey);
    const temperBonus = getTemperBonus(dur.temperLevel).speedBonus || 0;
    const durabilityPenalty = dur.broken ? ZERO_DURABILITY_SPEED_MULT : 1.0;
    const trinketBonus = getTrinketMiningSpeedBonus(state?.equippedTrinkets);
    const buffMult = getActiveBuffMiningSpeedMult(state, nowMs);
    const foodMult = getFoodBuffMiningSpeedMult(state, nowMs);
    const crownMult = getCrownMiningSpeedMult(state);
    const totalMult = tierPenalty * durabilityPenalty * (1 + temperBonus) * (1 + trinketBonus) * buffMult * foodMult * crownMult;
    const effectiveDpsFactor = clampEffectiveMiningSpeed(spec.speedMult * totalMult);
    return {
        canMine,
        pickaxeSpeedMult: spec.speedMult,
        tierPenalty,
        durabilityPenalty,
        temperLevel: dur.temperLevel,
        temperBonus,
        trinketBonus,
        buffMult,
        foodMult,
        crownMult,
        multiplier: totalMult,
        effectiveDpsFactor,
        broken: dur.broken
    };
}
