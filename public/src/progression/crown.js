// Crown Progression (Stage 3): one centralized helper + balance sheet for passive rank bonuses.
// Rank is earned from King Slime defeats and Royal Offerings. All values are read from
// CROWN_PROGRESSION in config/mechanics.js so gameplay, saves, and rules stay in sync.
import { CROWN_PROGRESSION } from '../config/mechanics.js?v=crown-buffs-2';

function toSafeNonNegInt(val, fallback = 0) {
    if (typeof val === 'boolean' || val === null || val === undefined || val === '' || Array.isArray(val)) return fallback;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.floor(n);
}

export function normalizeCrownRank(val) {
    return Math.min(CROWN_PROGRESSION.maxRank, toSafeNonNegInt(val, 0));
}

/**
 * Safe defaults/clamping for legacy or corrupt saves:
 * - rank is an integer in [0, maxRank]
 * - progress is an integer in [0, progressPerRank - 1]
 * - progress is always 0 at max rank
 */
export function normalizeCrownProgression(rawRank, rawProgress) {
    const rank = normalizeCrownRank(rawRank);
    if (rank >= CROWN_PROGRESSION.maxRank) return { rank: CROWN_PROGRESSION.maxRank, progress: 0 };
    const progress = Math.min(CROWN_PROGRESSION.progressPerRank - 1, toSafeNonNegInt(rawProgress, 0));
    return { rank, progress };
}

function resolveRank(stateOrRank) {
    if (stateOrRank && typeof stateOrRank === 'object') {
        return normalizeCrownRank(stateOrRank.crownRank);
    }
    return normalizeCrownRank(stateOrRank);
}

export function getCrownRankBonuses(stateOrRank) {
    const rank = resolveRank(stateOrRank);
    return {
        rank,
        maxHpBonus: rank * CROWN_PROGRESSION.maxHpBonusPerRank,
        miningSpeedBonus: rank * CROWN_PROGRESSION.miningSpeedBonusPerRank,
        dropBonus: rank * CROWN_PROGRESSION.dropBonusPerRank
    };
}

export function getCrownMaxHpBonus(stateOrRank) {
    return getCrownRankBonuses(stateOrRank).maxHpBonus;
}

export function getCrownMiningSpeedBonus(stateOrRank) {
    return getCrownRankBonuses(stateOrRank).miningSpeedBonus;
}

export function getCrownMiningSpeedMult(stateOrRank) {
    return 1 + getCrownMiningSpeedBonus(stateOrRank);
}

export function getCrownDropChanceBonus(stateOrRank) {
    return getCrownRankBonuses(stateOrRank).dropBonus;
}

export function getCrownProgressSummary(state) {
    const norm = normalizeCrownProgression(state?.crownRank, state?.crownProgress);
    const atMax = norm.rank >= CROWN_PROGRESSION.maxRank;
    return {
        ...norm,
        atMax,
        progressToNext: atMax ? 0 : Math.max(0, CROWN_PROGRESSION.progressPerRank - norm.progress),
        ...getCrownRankBonuses(norm.rank)
    };
}

/**
 * Grants progress from a known source once per call and applies rank-ups with caps.
 * Idempotency is owned by the caller: King Slime defeat is granted once per fight
 * (runtime.boss is cleared first), Royal Offerings grant once per paid transaction.
 */
export function grantCrownProgress(state, source, amountOverride) {
    if (!state || typeof state !== 'object') return { ok: false, reason: 'invalid_state' };
    const sourceAmounts = {
        boss: CROWN_PROGRESSION.progressPerBossDefeat,
        offering: CROWN_PROGRESSION.progressPerRoyalOffering
    };
    const override = (typeof amountOverride === 'boolean' || amountOverride === null || amountOverride === undefined || amountOverride === '' || Array.isArray(amountOverride))
        ? NaN
        : Number(amountOverride);
    const amount = Number.isFinite(override) && override >= 1
        ? Math.floor(override)
        : (sourceAmounts[source] || 0);
    if (!(amount > 0)) return { ok: false, reason: 'invalid_source' };

    const current = normalizeCrownProgression(state.crownRank, state.crownProgress);
    if (current.rank >= CROWN_PROGRESSION.maxRank) {
        state.crownRank = CROWN_PROGRESSION.maxRank;
        state.crownProgress = 0;
        return {
            ok: true,
            granted: false,
            capped: true,
            amount: 0,
            previousRank: current.rank,
            rank: current.rank,
            progress: 0,
            rankedUp: false,
            ...getCrownRankBonuses(current.rank)
        };
    }

    let rank = current.rank;
    let progress = current.progress + amount;
    while (progress >= CROWN_PROGRESSION.progressPerRank && rank < CROWN_PROGRESSION.maxRank) {
        progress -= CROWN_PROGRESSION.progressPerRank;
        rank++;
    }
    if (rank >= CROWN_PROGRESSION.maxRank) {
        rank = CROWN_PROGRESSION.maxRank;
        progress = 0;
    }
    state.crownRank = rank;
    state.crownProgress = progress;
    const bonuses = getCrownRankBonuses(rank);
    return {
        ok: true,
        granted: true,
        capped: false,
        amount,
        previousRank: current.rank,
        rank,
        progress,
        rankedUp: rank > current.rank,
        ...bonuses
    };
}
