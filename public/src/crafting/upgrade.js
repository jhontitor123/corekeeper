import {
    PICKAXE_SPECS,
    PICKAXE_ASCEND_RECIPES,
    PICKAXE_TEMPER_LEVELS,
    MAX_TEMPER_LEVEL,
    BLACKSMITH_STATION,
    canUseBlacksmith,
    getPickaxeEffectiveMaxDurability,
    hasResources,
    spendResources
} from '../config/mechanics.js';
import {
    normalizePickaxeTemper,
    normalizePickaxeDurability
} from '../mining/durability.js';

let upgradeInFlight = false;

/**
 * Atomically ascends the currently equipped pickaxe from `recipe.fromTier` to `targetTier`.
 * - Blacksmith station gate verified BEFORE mutation or lock.
 * - Carries durability forward as `floor(prevDur * carryRatio)` clamped to `[0, newMax]`.
 * - At 0 durability: `0 * carryRatio === 0`, clamped cleanly to 0 (no NaN/negative; stays
 *   0.35x anti-softlock until repaired at the Blacksmith).
 * - Resets `temperLevel` for the newly ascended tier deterministically to 0.
 * - Full rollback of tier, temper, durability, and inventory on RTDB conflict guard failure.
 */
export async function ascendPickaxe(state, targetTier, { commitSave } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (upgradeInFlight) return { ok: false, reason: 'busy' };

    const recipe = PICKAXE_ASCEND_RECIPES[targetTier];
    if (!recipe || !PICKAXE_SPECS[targetTier]) {
        return { ok: false, reason: 'invalid_tier' };
    }
    if (state?.player?.pickaxeTier !== recipe.fromTier) {
        return {
            ok: false,
            reason: 'wrong_current_tier',
            requiredTier: recipe.fromTier,
            currentTier: state?.player?.pickaxeTier
        };
    }
    if (!hasResources(state.inventory, recipe.cost)) {
        return { ok: false, reason: 'insufficient_resources', cost: { ...recipe.cost } };
    }

    state.pickaxeTemper = normalizePickaxeTemper(state.pickaxeTemper);
    state.pickaxeDurability = normalizePickaxeDurability(state.pickaxeDurability, state.pickaxeTemper);

    upgradeInFlight = true;
    const invSnapshot = { ...state.inventory };
    const prevTier = state.player.pickaxeTier;
    const temperSnapshot = { ...state.pickaxeTemper };
    const durSnapshot = {};
    for (const k of Object.keys(state.pickaxeDurability)) {
        durSnapshot[k] = { ...state.pickaxeDurability[k] };
    }

    try {
        const prevEntry = state.pickaxeDurability[prevTier];
        const prevDurRaw = Number(prevEntry?.durability);
        const prevDur = Number.isFinite(prevDurRaw) ? Math.max(0, prevDurRaw) : 0;
        const carryRatio = Number.isFinite(Number(recipe.carryRatio)) ? Math.max(0, Math.min(1, Number(recipe.carryRatio))) : 0;

        // Deterministic temper reset to 0 on ascend.
        if (recipe.resetsTemper) {
            state.pickaxeTemper[targetTier] = 0;
        }
        const newMax = getPickaxeEffectiveMaxDurability(targetTier, state.pickaxeTemper[targetTier]);
        const carriedDurability = Math.max(0, Math.min(newMax, Math.floor(prevDur * carryRatio)));

        spendResources(state.inventory, recipe.cost);
        state.player.pickaxeTier = targetTier;
        state.pickaxeDurability[targetTier] = {
            durability: carriedDurability,
            maxDurability: newMax
        };

        if (typeof commitSave === 'function') {
            const saved = await commitSave();
            if (!saved) {
                state.inventory = invSnapshot;
                state.player.pickaxeTier = prevTier;
                state.pickaxeTemper = temperSnapshot;
                state.pickaxeDurability = durSnapshot;
                return { ok: false, reason: 'conflict' };
            }
        }
        return {
            ok: true,
            fromTier: prevTier,
            toTier: targetTier,
            durability: carriedDurability,
            maxDurability: newMax,
            temperLevel: state.pickaxeTemper[targetTier],
            cost: { ...recipe.cost }
        };
    } catch (err) {
        state.inventory = invSnapshot;
        state.player.pickaxeTier = prevTier;
        state.pickaxeTemper = temperSnapshot;
        state.pickaxeDurability = durSnapshot;
        return { ok: false, reason: 'conflict', error: err };
    } finally {
        upgradeInFlight = false;
    }
}

/**
 * Atomically tempers a pickaxe tier from +0 -> +1 -> +2.
 * - Blacksmith station gate verified BEFORE mutation or lock.
 * - Boosts mining speed multiplier & maxDurability (never bypasses +1 tier cap).
 * - Preserves 0-durability broken state (does not auto-repair a broken pickaxe).
 * - Full rollback on RTDB conflict guard failure.
 */
export async function temperPickaxe(state, tier = state?.player?.pickaxeTier || 'wood', { commitSave } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (upgradeInFlight) return { ok: false, reason: 'busy' };

    const safeTier = PICKAXE_SPECS[tier] ? tier : null;
    if (!safeTier) return { ok: false, reason: 'invalid_tier' };

    state.pickaxeTemper = normalizePickaxeTemper(state.pickaxeTemper);
    state.pickaxeDurability = normalizePickaxeDurability(state.pickaxeDurability, state.pickaxeTemper);

    const curLevel = state.pickaxeTemper[safeTier];
    if (curLevel >= MAX_TEMPER_LEVEL) {
        return { ok: false, reason: 'max_temper', temperLevel: curLevel };
    }
    const nextSpec = PICKAXE_TEMPER_LEVELS[curLevel + 1];
    if (!nextSpec || !nextSpec.cost) {
        return { ok: false, reason: 'max_temper', temperLevel: curLevel };
    }
    if (!hasResources(state.inventory, nextSpec.cost)) {
        return { ok: false, reason: 'insufficient_resources', cost: { ...nextSpec.cost } };
    }

    upgradeInFlight = true;
    const invSnapshot = { ...state.inventory };
    const temperSnapshot = { ...state.pickaxeTemper };
    const durSnapshot = { ...state.pickaxeDurability[safeTier] };

    try {
        const oldMax = getPickaxeEffectiveMaxDurability(safeTier, curLevel);
        const newLevel = curLevel + 1;
        const newMax = getPickaxeEffectiveMaxDurability(safeTier, newLevel);
        const deltaMax = Math.max(0, newMax - oldMax);
        const curDurRaw = Number(state.pickaxeDurability[safeTier]?.durability);
        const curDur = Number.isFinite(curDurRaw) ? Math.max(0, Math.min(oldMax, curDurRaw)) : oldMax;
        // Keep broken (0 durability) pickaxes broken until explicitly repaired.
        const nextDur = curDur > 0 ? Math.min(newMax, curDur + deltaMax) : 0;

        spendResources(state.inventory, nextSpec.cost);
        state.pickaxeTemper[safeTier] = newLevel;
        state.pickaxeDurability[safeTier] = {
            durability: nextDur,
            maxDurability: newMax
        };

        if (typeof commitSave === 'function') {
            const saved = await commitSave();
            if (!saved) {
                state.inventory = invSnapshot;
                state.pickaxeTemper = temperSnapshot;
                state.pickaxeDurability[safeTier] = durSnapshot;
                return { ok: false, reason: 'conflict' };
            }
        }
        return {
            ok: true,
            tier: safeTier,
            temperLevel: newLevel,
            durability: nextDur,
            maxDurability: newMax,
            speedBonus: nextSpec.speedBonus,
            cost: { ...nextSpec.cost }
        };
    } catch (err) {
        state.inventory = invSnapshot;
        state.pickaxeTemper = temperSnapshot;
        state.pickaxeDurability[safeTier] = durSnapshot;
        return { ok: false, reason: 'conflict', error: err };
    } finally {
        upgradeInFlight = false;
    }
}
