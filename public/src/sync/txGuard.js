// Unified economy transaction mutex & snapshot/commit/rollback guard.
// Prevents cross-action races (e.g., repair+ascend, temper+craftTrinket, ascend+claimDailyBounty)
// and guarantees full rollback when commitSave fails, signals conflict, or throws.

let economyTxLocked = false;

export function isTxLocked() {
    return economyTxLocked;
}

function cloneDurabilityMap(dur) {
    if (!dur || typeof dur !== 'object' || Array.isArray(dur)) return {};
    const out = {};
    for (const [k, v] of Object.entries(dur)) {
        out[k] = (v && typeof v === 'object' && !Array.isArray(v)) ? { ...v } : v;
    }
    return out;
}

function cloneActiveBuffs(buffs) {
    if (!buffs || typeof buffs !== 'object' || Array.isArray(buffs)) return {};
    const out = {};
    for (const [k, v] of Object.entries(buffs)) {
        out[k] = (v && typeof v === 'object' && !Array.isArray(v)) ? { ...v } : v;
    }
    return out;
}

function cloneDailyBounty(bounty) {
    if (!bounty || typeof bounty !== 'object' || Array.isArray(bounty)) return null;
    return {
        dayKey: bounty.dayKey,
        progress: (bounty.progress && typeof bounty.progress === 'object' && !Array.isArray(bounty.progress))
            ? { ...bounty.progress }
            : {},
        claimed: (bounty.claimed && typeof bounty.claimed === 'object' && !Array.isArray(bounty.claimed))
            ? { ...bounty.claimed }
            : {}
    };
}

function cloneSmelterState(smelter) {
    if (!smelter || typeof smelter !== 'object' || Array.isArray(smelter)) return null;
    return {
        nextJobSeq: Number.isFinite(smelter.nextJobSeq) ? Math.max(1, Math.floor(smelter.nextJobSeq)) : 1,
        jobs: Array.isArray(smelter.jobs)
            ? smelter.jobs.map(j => (j && typeof j === 'object' && !Array.isArray(j)) ? { ...j } : j)
            : []
    };
}

function cloneStash(stash) {
    if (!stash || typeof stash !== 'object' || Array.isArray(stash)) return {};
    const out = {};
    for (const [k, v] of Object.entries(stash)) out[k] = Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0;
    return out;
}

function cloneFoodBuff(foodBuff) {
    if (!foodBuff || typeof foodBuff !== 'object' || Array.isArray(foodBuff)) return null;
    return { ...foodBuff };
}

export function snapshotEconomyState(state) {
    return {
        pickaxeTier: state?.player?.pickaxeTier,
        playerHp: state?.player?.hp,
        playerMaxHp: state?.player?.maxHp,
        pickaxeTemper: (state?.pickaxeTemper && typeof state.pickaxeTemper === 'object' && !Array.isArray(state.pickaxeTemper))
            ? { ...state.pickaxeTemper }
            : {},
        pickaxeDurability: cloneDurabilityMap(state?.pickaxeDurability),
        inventory: (state?.inventory && typeof state.inventory === 'object' && !Array.isArray(state.inventory))
            ? { ...state.inventory }
            : {},
        ownedTrinkets: (state?.ownedTrinkets && typeof state.ownedTrinkets === 'object' && !Array.isArray(state.ownedTrinkets))
            ? { ...state.ownedTrinkets }
            : {},
        equippedTrinkets: Array.isArray(state?.equippedTrinkets) ? [...state.equippedTrinkets] : [],
        activeBuffs: cloneActiveBuffs(state?.activeBuffs),
        dailyBounty: cloneDailyBounty(state?.dailyBounty),
        smelterState: cloneSmelterState(state?.smelterState),
        stash: cloneStash(state?.stash),
        foodBuff: cloneFoodBuff(state?.foodBuff),
        crownRank: state?.crownRank,
        crownProgress: state?.crownProgress
    };
}

export function restoreEconomyState(state, snap) {
    if (!state || !snap) return;
    if (state.player && snap.pickaxeTier !== undefined) {
        state.player.pickaxeTier = snap.pickaxeTier;
    }
    if (state.player && snap.playerHp !== undefined) state.player.hp = snap.playerHp;
    if (state.player && snap.playerMaxHp !== undefined) state.player.maxHp = snap.playerMaxHp;
    state.pickaxeTemper = { ...snap.pickaxeTemper };
    state.pickaxeDurability = cloneDurabilityMap(snap.pickaxeDurability);
    state.inventory = { ...snap.inventory };
    state.ownedTrinkets = { ...snap.ownedTrinkets };
    state.equippedTrinkets = [...snap.equippedTrinkets];
    state.activeBuffs = cloneActiveBuffs(snap.activeBuffs);
    state.dailyBounty = snap.dailyBounty ? cloneDailyBounty(snap.dailyBounty) : null;
    state.smelterState = snap.smelterState ? cloneSmelterState(snap.smelterState) : null;
    if ('stash' in snap) state.stash = cloneStash(snap.stash);
    if ('foodBuff' in snap) state.foodBuff = cloneFoodBuff(snap.foodBuff);
    if ('crownRank' in snap) state.crownRank = snap.crownRank;
    if ('crownProgress' in snap) state.crownProgress = snap.crownProgress;
}

function isCommitSuccess(res) {
    if (res === false || res === null || res === undefined) return false;
    if (typeof res === 'object' && res.ok === false) return false;
    return true;
}

/**
 * Runs an economy mutation inside the single shared mutex with snapshot + commitSave + rollback.
 *
 * `mutateFn(state)` returns a result object `{ ok: boolean, ... }`.
 * - If `mutateFn` returns `{ ok: false, ... }`, the snapshot is restored and that result is returned without calling `commitSave`.
 * - If `commitSave` is provided, it is invoked with `{ expectedRevision, revision }` (when supplied).
 *   If `expectedRevision` mismatches `state.saveRevision`, or `commitSave` returns `false`, `null`, `undefined`,
 *   `{ ok: false }`, or throws, the full economy snapshot is rolled back and `{ ok: false, reason: 'conflict' }` is returned.
 */
export async function runEconomyTx(state, mutateFn, { commitSave, expectedRevision, revision } = {}) {
    if (economyTxLocked) {
        return { ok: false, reason: 'busy' };
    }
    economyTxLocked = true;
    const snap = snapshotEconomyState(state);
    try {
        const result = await mutateFn(state);
        if (!result || result.ok === false) {
            restoreEconomyState(state, snap);
            return result || { ok: false, reason: 'aborted' };
        }

        if (typeof commitSave === 'function') {
            if (expectedRevision !== undefined && state && state.saveRevision !== undefined && state.saveRevision !== expectedRevision) {
                restoreEconomyState(state, snap);
                return { ok: false, reason: 'conflict' };
            }
            const meta = {};
            if (expectedRevision !== undefined) meta.expectedRevision = expectedRevision;
            if (revision !== undefined) meta.revision = revision;
            const saved = await commitSave(meta);
            if (!isCommitSuccess(saved)) {
                restoreEconomyState(state, snap);
                return {
                    ok: false,
                    reason: (saved && typeof saved === 'object' && saved.reason) ? saved.reason : 'conflict'
                };
            }
        }
        return result;
    } catch (err) {
        restoreEconomyState(state, snap);
        return { ok: false, reason: 'conflict', error: err };
    } finally {
        economyTxLocked = false;
    }
}
