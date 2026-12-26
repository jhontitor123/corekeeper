import {
    PICKAXE_SPECS,
    TRINKET_DEFS,
    BLACKSMITH_STATION,
    canUseBlacksmith,
    hasResources,
    spendResources
} from '../config/mechanics.js';
import { normalizePickaxeDurability } from '../mining/durability.js';
import { normalizeTrinkets } from '../combat/trinkets.js';

let repairInFlight = false;
let trinketCraftInFlight = false;

/**
 * Atomically repairs the given pickaxe tier using config repairCost.
 * Commits through commitSave (RTDB/Firestore conflict guard) and rolls back cleanly
 * on conflict or insufficient resources so zero double-spend can occur.
 */
export async function repairPickaxe(state, tier = state?.player?.pickaxeTier || 'wood', { commitSave } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (repairInFlight) return { ok: false, reason: 'busy' };
    const safeTier = PICKAXE_SPECS[tier] ? tier : null;
    if (!safeTier) return { ok: false, reason: 'invalid_tier' };

    if (!state.pickaxeDurability || typeof state.pickaxeDurability !== 'object') {
        state.pickaxeDurability = normalizePickaxeDurability(null);
    }

    const spec = PICKAXE_SPECS[safeTier];
    const currentEntry = state.pickaxeDurability[safeTier] || { durability: spec.maxDurability, maxDurability: spec.maxDurability };
    if (currentEntry.durability >= spec.maxDurability) {
        return { ok: false, reason: 'already_full', durability: currentEntry.durability, maxDurability: spec.maxDurability };
    }
    if (!hasResources(state.inventory, spec.repairCost)) {
        return { ok: false, reason: 'insufficient_resources', cost: { ...spec.repairCost } };
    }

    repairInFlight = true;
    const invSnapshot = { ...state.inventory };
    const durSnapshot = { ...currentEntry };
    try {
        spendResources(state.inventory, spec.repairCost);
        state.pickaxeDurability[safeTier] = {
            durability: spec.maxDurability,
            maxDurability: spec.maxDurability
        };

        if (typeof commitSave === 'function') {
            const saved = await commitSave();
            if (!saved) {
                state.inventory = invSnapshot;
                state.pickaxeDurability[safeTier] = durSnapshot;
                return { ok: false, reason: 'conflict' };
            }
        }
        return {
            ok: true,
            tier: safeTier,
            durability: spec.maxDurability,
            maxDurability: spec.maxDurability,
            cost: { ...spec.repairCost }
        };
    } catch (err) {
        state.inventory = invSnapshot;
        state.pickaxeDurability[safeTier] = durSnapshot;
        return { ok: false, reason: 'conflict', error: err };
    } finally {
        repairInFlight = false;
    }
}

/**
 * Atomically crafts a trinket into ownedTrinkets with conflict-guard rollback.
 */
export async function craftTrinket(state, trinketId, { commitSave } = {}) {
    if (!canUseBlacksmith(state)) {
        return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
    }
    if (trinketCraftInFlight) return { ok: false, reason: 'busy' };
    const def = TRINKET_DEFS[trinketId];
    if (!def) return { ok: false, reason: 'invalid_trinket' };

    const norm = normalizeTrinkets(state.ownedTrinkets, state.equippedTrinkets);
    state.ownedTrinkets = norm.ownedTrinkets;
    state.equippedTrinkets = norm.equippedTrinkets;

    if (state.ownedTrinkets[trinketId]) {
        return { ok: false, reason: 'already_owned' };
    }
    if (!hasResources(state.inventory, def.cost)) {
        return { ok: false, reason: 'insufficient_resources', cost: { ...def.cost } };
    }

    trinketCraftInFlight = true;
    const invSnapshot = { ...state.inventory };
    const ownedSnapshot = { ...state.ownedTrinkets };
    try {
        spendResources(state.inventory, def.cost);
        state.ownedTrinkets[trinketId] = true;
        if (typeof commitSave === 'function') {
            const saved = await commitSave();
            if (!saved) {
                state.inventory = invSnapshot;
                state.ownedTrinkets = ownedSnapshot;
                return { ok: false, reason: 'conflict' };
            }
        }
        return { ok: true, trinketId, cost: { ...def.cost } };
    } catch (err) {
        state.inventory = invSnapshot;
        state.ownedTrinkets = ownedSnapshot;
        return { ok: false, reason: 'conflict', error: err };
    } finally {
        trinketCraftInFlight = false;
    }
}
