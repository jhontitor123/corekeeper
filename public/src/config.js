export const MAP_W = 60, MAP_H = 60, TOWN_W = 24, TOWN_H = 24;
export const TOWN_WORLD_W = 960, TOWN_WORLD_H = 540;
export const TOWN_SPAWN = { x: 480, y: 395 };
export const TOWN_PORTAL = { x: 480, y: 158, radius: 20 };
export const PORTAL_TILE = { x: 12, y: 4 };
export const TILE_SIZE = 40, MINE_RANGE = 2.6, ATTACK_RANGE = 2.8, ATTACK_COOLDOWN = 0.28, BIOME2_RADIUS = 14;

export const TILE = { FLOOR: 0, DIRT: 1, STONE: 2, COPPER: 3, GOLD: 4, CORE: 5, CLAY_FLOOR: 6, CLAY_WALL: 7, CRYSTAL: 8 };
export const TILE_DATA = {
    [TILE.FLOOR]:      { solid: false, hp: 0,     tier: 0,  topColor: '#3a2c22', frontColor: '#2d221a' },
    [TILE.DIRT]:       { solid: true,  hp: 45,    tier: 0,  topColor: '#7c5134', frontColor: '#593722' },
    [TILE.STONE]:      { solid: true,  hp: 95,    tier: 1,  topColor: '#6c7278', frontColor: '#484d52' },
    [TILE.COPPER]:     { solid: true,  hp: 115,   tier: 2,  topColor: '#6c7278', frontColor: '#484d52', oreColor: '#d97706' },
    [TILE.GOLD]:       { solid: true,  hp: 140,   tier: 3,  topColor: '#6c7278', frontColor: '#484d52', oreColor: '#facc15' },
    [TILE.CORE]:       { solid: true,  hp: 99999, tier: 99, topColor: '#0e7490', frontColor: '#155e75', oreColor: '#22d3ee' },
    [TILE.CLAY_FLOOR]: { solid: false, hp: 0,     tier: 0,  topColor: '#5c3128', frontColor: '#47251e' },
    [TILE.CLAY_WALL]:  { solid: true,  hp: 80,    tier: 2,  topColor: '#8d4332', frontColor: '#632b1f' },
    [TILE.CRYSTAL]:    { solid: true,  hp: 130,   tier: 4,  topColor: '#7a3b2e', frontColor: '#52251d', oreColor: '#38bdf8' }
};
export const PICKAXES = {
    wood:    { name: 'Wood Pickaxe',    tier: 0, speedMult: 1.0, damage: 12 },
    stone:   { name: 'Stone Pickaxe',   tier: 1, speedMult: 2.0, damage: 22 },
    copper:  { name: 'Copper Pickaxe',  tier: 2, speedMult: 3.5, damage: 34 },
    gold:    { name: 'Golden Pickaxe',  tier: 3, speedMult: 5.0, damage: 48 },
    crystal: { name: 'Crystal Pickaxe', tier: 4, speedMult: 7.0, damage: 68 }
};
export const firebaseConfig = {
    apiKey: "AIzaSyCrXbaWToOew_DH7WDzvg6YGl_wgUoS1CU",
    authDomain: "core-keeper-save.firebaseapp.com",
    databaseURL: "https://core-keeper-save-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "core-keeper-save",
    storageBucket: "core-keeper-save.firebasestorage.app",
    messagingSenderId: "884468064810",
    appId: "1:884468064810:web:614686c75df7786872d953",
    measurementId: "G-P08ENWE5WF"
};
export const NICK_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
