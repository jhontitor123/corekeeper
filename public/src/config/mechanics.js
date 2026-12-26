// Single Source of Truth for Core Keeper balance & mechanics rules.
// Pure constants, validators, and calculation helpers shared across mining, crafting, combat, recall, and sync.

export const MAX_PICKAXE_TIER_ABOVE_ORE = 1;
export const LOWER_TIER_SPEED_MULT = 0.4;
export const ZERO_DURABILITY_SPEED_MULT = 0.35;
export const DURABILITY_LOSS_PER_BREAK = 1;
export const DURABILITY_LOSS_PER_HIT = 0.25;
export const TRINKET_SLOT_COUNT = 2;
export const MAX_TEMPER_LEVEL = 2;
export const MAX_EFFECTIVE_MINING_SPEED_FACTOR = 16.0;

export const PICKAXE_SPECS = {
    wood: {
        id: 'wood', name: 'Wood Pickaxe', tier: 0, speedMult: 1.0, damage: 12,
        maxDurability: 40, repairCost: { dirt: 2 }
    },
    stone: {
        id: 'stone', name: 'Stone Pickaxe', tier: 1, speedMult: 2.0, damage: 22,
        maxDurability: 70, repairCost: { stone: 2 }
    },
    copper: {
        id: 'copper', name: 'Copper Pickaxe', tier: 2, speedMult: 3.5, damage: 34,
        maxDurability: 100, repairCost: { ore: 2, stone: 1 }
    },
    gold: {
        id: 'gold', name: 'Golden Pickaxe', tier: 3, speedMult: 5.0, damage: 48,
        maxDurability: 140, repairCost: { ore: 3, stone: 2 }
    },
    crystal: {
        id: 'crystal', name: 'Crystal Pickaxe', tier: 4, speedMult: 7.0, damage: 68,
        maxDurability: 200, repairCost: { ore: 4, gel: 2 }
    }
};

export const PICKAXE_ORDER = ['wood', 'stone', 'copper', 'gold', 'crystal'];

// Temper bonuses per tier (+0, +1, +2). NEVER bypasses +1 tier cap or Crystal Ore requiring Golden Pickaxe.
export const PICKAXE_TEMPER_LEVELS = [
    { level: 0, label: '+0', speedBonus: 0,    maxDurabilityBonus: 0,  cost: null,                    costText: '' },
    { level: 1, label: '+1', speedBonus: 0.12, maxDurabilityBonus: 15, cost: { ore: 2, gel: 1 },      costText: '2 Ore, 1 Gel' },
    { level: 2, label: '+2', speedBonus: 0.25, maxDurabilityBonus: 35, cost: { ore: 4, gel: 2 },      costText: '4 Ore, 2 Gel' }
];

// Ascend recipes: consume previous tier pickaxe + target mats, carry over durability * carryRatio clamped to [0, newMax].
// Temper deterministically resets to 0 on the newly ascended tier.
export const PICKAXE_ASCEND_RECIPES = {
    stone:   { fromTier: 'wood',   toTier: 'stone',   label: 'Ascend to Stone Pickaxe',   cost: { stone: 5 },          costText: '5 Stone',        carryRatio: 0.75, resetsTemper: true },
    copper:  { fromTier: 'stone',  toTier: 'copper',  label: 'Ascend to Copper Pickaxe',  cost: { ore: 4, stone: 4 },  costText: '4 Ore, 4 Stone', carryRatio: 0.75, resetsTemper: true },
    gold:    { fromTier: 'copper', toTier: 'gold',    label: 'Ascend to Golden Pickaxe',  cost: { ore: 6, stone: 6 },  costText: '6 Ore, 6 Stone', carryRatio: 0.75, resetsTemper: true },
    crystal: { fromTier: 'gold',   toTier: 'crystal', label: 'Ascend to Crystal Pickaxe', cost: { ore: 10, gel: 4 },   costText: '10 Ore, 4 Gel',  carryRatio: 0.75, resetsTemper: true }
};

export const CRAFTING_RECIPES = {
    pickaxes: [
        { tier: 'stone',   label: 'Stone Pickaxe',   stats: '2x Mine | 22 DMG',   cost: { stone: 5 },        costText: '5 Stone',         colorClass: 'text-stone-200' },
        { tier: 'copper',  label: 'Copper Pickaxe',  stats: '3.5x Mine | 34 DMG', cost: { ore: 4, stone: 4 }, costText: '4 Ore, 4 Stone',  colorClass: 'text-amber-300' },
        { tier: 'gold',    label: 'Golden Pickaxe',  stats: '5x Mine | 48 DMG',   cost: { ore: 6, stone: 6 }, costText: '6 Ore, 6 Stone',  colorClass: 'text-yellow-300' },
        { tier: 'crystal', label: 'Crystal Pickaxe', stats: '7x Mine | 68 DMG',   cost: { ore: 10, gel: 4 },  costText: '10 Ore, 4 Gel',   colorClass: 'text-sky-300' }
    ]
};

export const TRINKET_DEFS = {
    miner_ring: {
        id: 'miner_ring',
        name: 'Miner Ring',
        shortLabel: 'Miner Ring',
        icon: '💍',
        stats: '+25% Mining Speed',
        miningSpeedBonus: 0.25,
        cost: { ore: 4, gel: 3 },
        costText: '4 Ore, 3 Gel'
    },
    recall_charm: {
        id: 'recall_charm',
        name: 'Recall Charm',
        shortLabel: 'Recall Charm',
        icon: '🧿',
        stats: 'Town Recall 5s → 3s',
        recallDurationSec: 3.0,
        cost: { ore: 3, crowns: 1 },
        costText: '3 Ore, 1 Crown'
    },
    slime_crown_signet: {
        id: 'slime_crown_signet',
        name: 'Crown Signet',
        shortLabel: 'Crown Signet',
        icon: '👑',
        stats: '+15% Mining Speed & -20% Slime DMG',
        miningSpeedBonus: 0.15,
        slimeDamageReduction: 0.2,
        cost: { crowns: 3, gel: 16, ore: 12 },
        costText: '3 Crowns, 16 Gel, 12 Ore'
    }
};

export const MAX_TOTAL_DAMAGE_REDUCTION = 0.6;

// Repeatable late-game boss-drop/resource sink using real inventory keys (crowns, gel, ore).
export const ROYAL_OFFERING_DEFS = {
    royal_ward: {
        id: 'royal_ward',
        name: 'Royal Ward Elixir',
        icon: '🧪',
        buffId: 'slime_guard',
        durationSec: 300,
        stats: 'Grants Slime Guard (5:00)',
        cost: { crowns: 2, gel: 10, ore: 6 },
        costText: '2 Crowns, 10 Gel, 6 Ore'
    },
    gilded_frenzy: {
        id: 'gilded_frenzy',
        name: 'Gilded Frenzy Offering',
        icon: '✨',
        buffId: 'mining_frenzy',
        durationSec: 300,
        stats: 'Grants Mining Frenzy (5:00)',
        cost: { crowns: 2, ore: 8, gel: 6 },
        costText: '2 Crowns, 8 Ore, 6 Gel'
    }
};

export const ACTIVE_BUFF_DEFS = {
    mining_frenzy: {
        id: 'mining_frenzy',
        label: 'Mining Frenzy',
        shortLabel: 'Frenzy',
        icon: '⚡',
        stats: '+50% Mining Speed | 3:00',
        cost: { crowns: 1 },
        costText: '1 Crown',
        durationSec: 180,
        miningSpeedMult: 1.5,
        auraColor: '251, 191, 36'
    },
    slime_guard: {
        id: 'slime_guard',
        label: 'Slime Guard',
        shortLabel: 'Guard',
        icon: '🛡',
        stats: '-35% Damage & +0.45s i-frames | 3:00',
        cost: { crowns: 1, gel: 2 },
        costText: '1 Crown, 2 Gel',
        durationSec: 180,
        damageReduction: 0.35,
        extraIFramesSec: 0.45,
        auraColor: '103, 232, 249'
    }
};

export const MAX_ACTIVE_BUFF_DURATION_MS = 600 * 1000;

export const RECALL_CONFIG = {
    baseDurationSec: 5.0,
    cancelOnHit: true
};

// Reuses the exact Town Blacksmith station coordinates & interact radius from townBuildings.js.
export const BLACKSMITH_STATION = {
    id: 'blacksmith',
    x: 350,
    y: 228,
    radius: 54,
    message: 'Visit the Blacksmith in Town to craft, repair, or manage trinkets.'
};

export const STATION_REQUIREMENTS = {
    craftPickaxe: 'blacksmith',
    ascendPickaxe: 'blacksmith',
    temperPickaxe: 'blacksmith',
    repairPickaxe: 'blacksmith',
    craftTrinket: 'blacksmith',
    equipTrinket: 'blacksmith',
    unequipTrinket: 'blacksmith',
    performRoyalOffering: 'guild',
    craftTorch: 'field',
    craftHealGel: 'field'
};

export function isWithinBlacksmithRange(x, y, station = BLACKSMITH_STATION) {
    if (!Number.isFinite(Number(x)) || !Number.isFinite(Number(y))) return false;
    return Math.hypot(Number(x) - station.x, Number(y) - station.y) <= station.radius;
}

export function canUseBlacksmith(stateOrRuntime, station = BLACKSMITH_STATION) {
    if (!stateOrRuntime || stateOrRuntime.mpState?.scene !== 'town') return false;
    return isWithinBlacksmithRange(stateOrRuntime.player?.x, stateOrRuntime.player?.y, station);
}

export const BOSS_CONFIG = {
    maxHp: 500,
    spawnThresholdStepPct: 10,
    initialNextSpawnHpPct: 90,
    leashRadiusTiles: 16,
    resetDelaySec: 4.0,
    radius: 28,
    minionHp: 35,
    minionRadius: 10
};

export const DAILY_BOUNTY_DEFS = {
    crystal_ore: {
        id: 'crystal_ore',
        label: 'Mine Crystal Ore',
        target: 3,
        reward: { ore: 3, crowns: 1 },
        rewardText: '3 Ore, 1 Crown'
    },
    slime_slayer: {
        id: 'slime_slayer',
        label: 'Defeat Slimes',
        target: 5,
        reward: { gel: 4, stone: 4 },
        rewardText: '4 Gel, 4 Stone'
    },
    king_slime: {
        id: 'king_slime',
        label: 'Clear King Slime',
        target: 1,
        reward: { crowns: 1, ore: 5, gel: 6 },
        rewardText: '1 Crown, 5 Ore, 6 Gel'
    }
};

export const DAILY_BOUNTY_IDS = Object.keys(DAILY_BOUNTY_DEFS);

/**
 * Rule: pickaxe may mine tiles up to +1 tier above its own tier.
 * Crystal Ore (tier 4) therefore requires at least Golden Pickaxe (tier 3).
 */
export function canMineTileTier(pickaxeTierKeyOrNum, tileTier) {
    const pTier = typeof pickaxeTierKeyOrNum === 'number'
        ? pickaxeTierKeyOrNum
        : (PICKAXE_SPECS[pickaxeTierKeyOrNum]?.tier ?? 0);
    const tTier = Number.isFinite(Number(tileTier)) ? Number(tileTier) : 0;
    return tTier <= pTier + MAX_PICKAXE_TIER_ABOVE_ORE;
}

export function getTierSpeedPenalty(pickaxeTierKeyOrNum, tileTier) {
    const pTier = typeof pickaxeTierKeyOrNum === 'number'
        ? pickaxeTierKeyOrNum
        : (PICKAXE_SPECS[pickaxeTierKeyOrNum]?.tier ?? 0);
    return Number(tileTier) === pTier + MAX_PICKAXE_TIER_ABOVE_ORE ? LOWER_TIER_SPEED_MULT : 1.0;
}

export function getUTCDateKey(nowMs = Date.now()) {
    const d = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function hasResources(inv, cost) {
    if (!inv || typeof inv !== 'object' || !cost || typeof cost !== 'object') return false;
    return Object.entries(cost).every(([k, amt]) => (Number(inv[k]) || 0) >= amt);
}

export function spendResources(inv, cost) {
    if (!inv || typeof inv !== 'object' || !cost || typeof cost !== 'object') return;
    Object.entries(cost).forEach(([k, amt]) => {
        inv[k] = Math.max(0, (Number(inv[k]) || 0) - amt);
    });
}

export function grantResources(inv, reward) {
    if (!inv || typeof inv !== 'object' || !reward || typeof reward !== 'object') return;
    Object.entries(reward).forEach(([k, amt]) => {
        inv[k] = Math.max(0, (Number(inv[k]) || 0) + (Number(amt) || 0));
    });
}

export function normalizeTemperLevel(val) {
    if (typeof val === 'boolean' || val === null || val === undefined || val === '' || Array.isArray(val)) return 0;
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(MAX_TEMPER_LEVEL, Math.floor(n)));
}

export function getTemperBonus(level) {
    const safe = normalizeTemperLevel(level);
    return PICKAXE_TEMPER_LEVELS[safe] || PICKAXE_TEMPER_LEVELS[0];
}

export function getPickaxeEffectiveMaxDurability(tier, temperLevel = 0) {
    const spec = PICKAXE_SPECS[tier] || PICKAXE_SPECS.wood;
    const bonus = getTemperBonus(temperLevel).maxDurabilityBonus || 0;
    return Math.max(1, spec.maxDurability + bonus);
}

export function clampEffectiveMiningSpeed(factor) {
    const n = Number(factor);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(MAX_EFFECTIVE_MINING_SPEED_FACTOR, n);
}

export function getDefaultPickaxeTemperMap() {
    const out = {};
    for (const tier of PICKAXE_ORDER) out[tier] = 0;
    return out;
}

export function getDefaultPickaxeDurabilityMap() {
    const out = {};
    for (const tier of PICKAXE_ORDER) {
        const max = PICKAXE_SPECS[tier].maxDurability;
        out[tier] = { durability: max, maxDurability: max };
    }
    return out;
}
