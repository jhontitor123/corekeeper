import { TOWN_SPAWN } from './config.js';
import { getDefaultPickaxeDurabilityMap, getDefaultPickaxeTemperMap, TRINKET_SLOT_COUNT } from './config/mechanics.js';
import { createEmptyDailyBounty } from './sync/dailyBounty.js';
import { createEmptySmelterState } from './crafting/smelter.js';
import { createEmptyFoodBuff } from './combat/foodBuff.js';
import { createEmptyStash } from './economy/lobbyDeposit.js';

export function createState() {
    let map = [], tileHP = [], tileSeed = [], torches = [], slimes = [], boss = null;
    let arenaCenter = { x: 0, y: 0 }, particles = [], shockwaves = [], floatingDrops = [];
    let mineProps = [], hazardTiles = [];
    let globalTime = 0, toastTimer = null, mineSfxCooldown = 0, mineWarnCooldown = 0;

    const mpState = {
        scene: 'menu',
        name: localStorage.getItem('ck_nickname') || ('Player' + Math.floor(Math.random() * 900 + 100)),
        status: '',
        others: {}, lastSync: 0, portalCooldown: 0, mineBackupPos: null, townOnlineCount: 1,
        recallTimer: 0, recallDuration: 5.0
    };

    const inventory = {
        dirt: 0, stone: 0, ore: 0, gel: 0, torches: 4, crowns: 0,
        copperBar: 0, slimeAlloy: 0, goldBar: 0, crystalBar: 0
    };
    const buffs = {};
    const activeBuffs = {};
    const crownRank = 0;
    const crownProgress = 0;
    const pickaxeDurability = getDefaultPickaxeDurabilityMap();
    const pickaxeTemper = getDefaultPickaxeTemperMap();
    const ownedTrinkets = {};
    const equippedTrinkets = Array(TRINKET_SLOT_COUNT).fill(null);
    const dailyBounty = createEmptyDailyBounty();
    const smelterState = createEmptySmelterState();
    const stash = createEmptyStash();
    const foodBuff = createEmptyFoodBuff();
    const player = {
        x: TOWN_SPAWN.x, y: TOWN_SPAWN.y, radius: 11, speed: 180,
        dir: { x: 0, y: 1 }, walkTime: 0, swingTime: 0, hp: 100, maxHp: 100, baseMaxHp: 100, iFrames: 0,
        knockVx: 0, knockVy: 0, attackCooldown: 0, pickaxeTier: 'wood'
    };
    const camera = { x: player.x, y: player.y, shake: 0 };
    const keys = {}, mouse = { screenX: 0, screenY: 0, worldX: 0, worldY: 0, tileX: 0, tileY: 0, leftDown: false };
    const joystick = { active: false, id: null, dx: 0, dy: 0, maxR: 40 };
    const touchMine = { canvasActive: false, buttonHeld: false };
    return {
        map, tileHP, tileSeed, torches, slimes, boss, arenaCenter, particles, shockwaves, floatingDrops, mineProps, hazardTiles,
        globalTime, toastTimer, mineSfxCooldown, mineWarnCooldown, mpState, inventory, buffs, activeBuffs,
        crownRank, crownProgress,
        pickaxeDurability, pickaxeTemper, ownedTrinkets, equippedTrinkets, dailyBounty, smelterState, stash, foodBuff, player, camera, keys, mouse,
        joystick, touchMine, lastTime: 0
    };
}
