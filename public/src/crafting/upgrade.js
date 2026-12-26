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
import { runEconomyTx } from '../sync/txGuard.js';

/**
 * Atomically ascends the currently equipped pickaxe from `recipe.fromTier` to `targetTier`.
 * - Blacksmith station gate verified BEFORE mutation or lock.
 * - Uses the unified economy mutex + snapshot/rollback guard (`txGuard.js`).
 * - Carries durability forward as `floor(prevDur * carryRatio)` clamped to `[0, newMax]`.
 * - At 0 durability: `0 * carryRatio === 0`, clamped cleanly to 0 (no NaN/negative; stays
 *   0.35x anti-softlock until repaired at the Blacksmith).
 * - Resets `temperLevel` for the newly ascended tier deterministically to 0.
 */
export async function ascendPickaxe(state, targetTier, { commitSave, expectedRevision, revision } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    const recipe = PICKAXE_ASCEND_RECIPES[targetTier];
    if (!recipe || !PICKAXE_SPECS[targetTier]) {
        return { ok: false, reason: 'invalid_tier' };
    }

    return runEconomyTx(state, (s) => {
        if (s?.player?.pickaxeTier !== recipe.fromTier) {
            return {
                ok: false,
                reason: 'wrong_current_tier',
                requiredTier: recipe.fromTier,
                currentTier: s?.player?.pickaxeTier
            };
        }
        if (!hasResources(s.inventory, recipe.cost)) {
            return { ok: false, reason: 'insufficient_resources', cost: { ...recipe.cost } };
        }

        s.pickaxeTemper = normalizePickaxeTemper(s.pickaxeTemper);
        s.pickaxeDurability = normalizePickaxeDurability(s.pickaxeDurability, s.pickaxeTemper);

        const prevTier = s.player.pickaxeTier;
        const prevEntry = s.pickaxeDurability[prevTier];
        const prevDurRaw = Number(prevEntry?.durability);
        const prevDur = Number.isFinite(prevDurRaw) ? Math.max(0, prevDurRaw) : 0;
        const carryRatio = Number.isFinite(Number(recipe.carryRatio)) ? Math.max(0, Math.min(1, Number(recipe.carryRatio))) : 0;

        // Deterministic temper reset to 0 on ascend.
        if (recipe.resetsTemper) {
            s.pickaxeTemper[targetTier] = 0;
        }
        const newMax = getPickaxeEffectiveMaxDurability(targetTier, s.pickaxeTemper[targetTier]);
        const carriedDurability = Math.max(0, Math.min(newMax, Math.floor(prevDur * carryRatio)));

        spendResources(s.inventory, recipe.cost);
        s.player.pickaxeTier = targetTier;
        s.pickaxeDurability[targetTier] = {
            durability: carriedDurability,
            maxDurability: newMax
        };

        return {
            ok: true,
            fromTier: prevTier,
            toTier: targetTier,
            durability: carriedDurability,
            maxDurability: newMax,
            temperLevel: s.pickaxeTemper[targetTier],
            cost: { ...recipe.cost }
        };
    }, { commitSave, expectedRevision, revision });
}

/**
 * Atomically tempers a pickaxe tier from +0 -> +1 -> +2.
 * - Blacksmith station gate verified BEFORE mutation or lock.
 * - Uses the unified economy mutex + snapshot/rollback guard (`txGuard.js`).
 * - Boosts mining speed multiplier & maxDurability (never bypasses +1 tier cap).
 * - Preserves 0-durability broken state (does not auto-repair a broken pickaxe).
 */
export async function temperPickaxe(state, tier = state?.player?.pickaxeTier || 'wood', { commitSave, expectedRevision, revision } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    const safeTier = PICKAXE_SPECS[tier] ? tier : null;
    if (!safeTier) return { ok: false, reason: 'invalid_tier' };

    return runEconomyTx(state, (s) => {
        s.pickaxeTemper = normalizePickaxeTemper(s.pickaxeTemper);
        s.pickaxeDurability = normalizePickaxeDurability(s.pickaxeDurability, s.pickaxeTemper);

        const curLevel = s.pickaxeTemper[safeTier];
        if (curLevel >= MAX_TEMPER_LEVEL) {
            return { ok: false, reason: 'max_temper', temperLevel: curLevel };
        }
        const nextSpec = PICKAXE_TEMPER_LEVELS[curLevel + 1];
        if (!nextSpec || !nextSpec.cost) {
            return { ok: false, reason: 'max_temper', temperLevel: curLevel };
        }
        if (!hasResources(s.inventory, nextSpec.cost)) {
            return { ok: false, reason: 'insufficient_resources', cost: { ...nextSpec.cost } };
        }

        const oldMax = getPickaxeEffectiveMaxDurability(safeTier, curLevel);
        const newLevel = curLevel + 1;
        const newMax = getPickaxeEffectiveMaxDurability(safeTier, newLevel);
        const deltaMax = Math.max(0, newMax - oldMax);
        const curDurRaw = Number(s.pickaxeDurability[safeTier]?.durability);
        const curDur = Number.isFinite(curDurRaw) ? Math.max(0, Math.min(oldMax, curDurRaw)) : oldMax;
        // Keep broken (0 durability) pickaxes broken until explicitly repaired.
        const nextDur = curDur > 0 ? Math.min(newMax, curDur + deltaMax) : 0;

        spendResources(s.inventory, nextSpec.cost);
        s.pickaxeTemper[safeTier] = newLevel;
        s.pickaxeDurability[safeTier] = {
            durability: nextDur,
            maxDurability: newMax
        };

        return {
            ok: true,
            tier: safeTier,
            temperLevel: newLevel,
            durability: nextDur,
            maxDurability: newMax,
            speedBonus: nextSpec.speedBonus,
            cost: { ...nextSpec.cost }
        };
    }, { commitSave, expectedRevision, revision });
}
