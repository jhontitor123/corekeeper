'use strict';

// Server-side mirror of public/src/config/mechanics.js. Keep these values in sync.
const PICKAXE_ORDER = ['wood', 'stone', 'copper', 'gold', 'crystal'];
const PICKAXES = {
  wood: { tier: 0, maxDurability: 40, repairCost: { dirt: 2 } },
  stone: { tier: 1, maxDurability: 70, repairCost: { stone: 2 } },
  copper: { tier: 2, maxDurability: 100, repairCost: { copperBar: 1, stone: 1 } },
  gold: { tier: 3, maxDurability: 140, repairCost: { goldBar: 1, stone: 2 } },
  crystal: { tier: 4, maxDurability: 200, repairCost: { crystalBar: 1, gel: 2 } }
};
const ASCEND = {
  stone: { from: 'wood', cost: { stone: 5 }, carry: 0.75 },
  copper: { from: 'stone', cost: { copperBar: 2, stone: 4 }, carry: 0.75 },
  gold: { from: 'copper', cost: { goldBar: 2, slimeAlloy: 1 }, carry: 0.75 },
  crystal: { from: 'gold', cost: { crystalBar: 2, slimeAlloy: 2 }, carry: 0.75 }
};
const TEMPER = [null, { cost: { copperBar: 1, gel: 1 }, durability: 15 }, { cost: { slimeAlloy: 1, ore: 2 }, durability: 35 }];
const SMELT = {
  copper: { output: 'copperBar', durationMs: 5000, cost: { ore: 2 } },
  slime_alloy: { output: 'slimeAlloy', durationMs: 10000, cost: { stone: 2, gel: 2 } },
  gold: { output: 'goldBar', durationMs: 18000, cost: { ore: 3, stone: 1 } },
  crystal: { output: 'crystalBar', durationMs: 18000, cost: { ore: 3, gel: 2 } }
};
const BOUNTIES = {
  crystal_ore: { target: 3, reward: { ore: 3, crowns: 1 } },
  slime_slayer: { target: 5, reward: { gel: 4, stone: 4 } },
  king_slime: { target: 1, reward: { crowns: 1, ore: 5, gel: 6 } }
};
const TRINKETS = {
  miner_ring: { cost: { ore: 4, gel: 3 } },
  recall_charm: { cost: { ore: 3, crowns: 1 } },
  slime_crown_signet: { cost: { crowns: 3, gel: 16, ore: 12 } }
};
const OFFERINGS = {
  royal_ward: { buffId: 'slime_guard', durationSec: 300, cost: { crowns: 2, gel: 10, ore: 6 } },
  gilded_frenzy: { buffId: 'mining_frenzy', durationSec: 300, cost: { crowns: 2, ore: 8, gel: 6 } }
};
const DEPOSIT_KEYS = ['ore', 'copperBar', 'slimeAlloy', 'goldBar', 'crystalBar'];

module.exports = { PICKAXE_ORDER, PICKAXES, ASCEND, TEMPER, SMELT, BOUNTIES, TRINKETS, OFFERINGS, DEPOSIT_KEYS };
