import {
    PICKAXE_SPECS,
    TRINKET_DEFS,
    BLACKSMITH_STATION,
    canUseBlacksmith,
    hasResources,
    spendResources
} from '../config/mechanics.js';
import { normalizePickaxeDurability, getPickaxeMaxDurability } from '../mining/durability.js';
import { normalizeTrinkets } from '../combat/trinkets.js';
import { runEconomyTx } from '../sync/txGuard.js';

/**
 * Atomically repairs the given pickaxe tier using config repairCost.
 * Commits through the unified economy mutex + commitSave guard and rolls back cleanly
 * on conflict, error, or insufficient resources so zero double-spend can occur.
 */
export async function repairPickaxe(state, tier = state?.player?.pickaxeTier || 'wood', { commitSave, expectedRevision, revision } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    const safeTier = PICKAXE_SPECS[tier] ? tier : null;
    if (!safeTier) return { ok: false, reason: 'invalid_tier' };

    return runEconomyTx(state, (s) => {
        if (!s.pickaxeDurability || typeof s.pickaxeDurability !== 'object') {
            s.pickaxeDurability = normalizePickaxeDurability(null, s.pickaxeTemper);
        }

        const spec = PICKAXE_SPECS[safeTier];
        const effMax = getPickaxeMaxDurability(s, safeTier);
        const currentEntry = s.pickaxeDurability[safeTier] || { durability: effMax, maxDurability: effMax };
        if (currentEntry.durability >= effMax) {
            return { ok: false, reason: 'already_full', durability: currentEntry.durability, maxDurability: effMax };
        }
        if (!hasResources(s.inventory, spec.repairCost)) {
            return { ok: false, reason: 'insufficient_resources', cost: { ...spec.repairCost } };
        }

        spendResources(s.inventory, spec.repairCost);
        s.pickaxeDurability[safeTier] = {
            durability: effMax,
            maxDurability: effMax
        };
        return {
            ok: true,
            tier: safeTier,
            durability: effMax,
            maxDurability: effMax,
            cost: { ...spec.repairCost }
        };
    }, { commitSave, expectedRevision, revision });
}

/**
 * Atomically crafts a trinket into ownedTrinkets with unified mutex & conflict-guard rollback.
 */
export async function craftTrinket(state, trinketId, { commitSave, expectedRevision, revision } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    const def = TRINKET_DEFS[trinketId];
    if (!def) return { ok: false, reason: 'invalid_trinket' };

    return runEconomyTx(state, (s) => {
        const norm = normalizeTrinkets(s.ownedTrinkets, s.equippedTrinkets);
        s.ownedTrinkets = norm.ownedTrinkets;
        s.equippedTrinkets = norm.equippedTrinkets;

        if (s.ownedTrinkets[trinketId]) {
            return { ok: false, reason: 'already_owned' };
        }
        if (!hasResources(s.inventory, def.cost)) {
            return { ok: false, reason: 'insufficient_resources', cost: { ...def.cost } };
        }

        spendResources(s.inventory, def.cost);
        s.ownedTrinkets[trinketId] = true;
        return { ok: true, trinketId, cost: { ...def.cost } };
    }, { commitSave, expectedRevision, revision });
}
