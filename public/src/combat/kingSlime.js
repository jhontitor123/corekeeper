import { BOSS_CONFIG } from '../config/mechanics.js';

let minionSeq = 1;

export function createBossEntity(arenaCenter, tileSize) {
    const homeX = (arenaCenter.x + 0.5) * tileSize;
    const homeY = (arenaCenter.y + 0.5) * tileSize;
    return {
        x: homeX,
        y: homeY,
        homeX,
        homeY,
        hp: BOSS_CONFIG.maxHp,
        maxHp: BOSS_CONFIG.maxHp,
        nextSpawnHpPct: BOSS_CONFIG.initialNextSpawnHpPct,
        radius: BOSS_CONFIG.radius,
        state: 'hop',
        stateTimer: 2.2,
        targetX: homeX,
        targetY: homeY,
        startX: homeX,
        startY: homeY,
        jumpProgress: 0,
        jumpHeight: 0,
        bouncePhase: 0,
        flashTimer: 0,
        knockVx: 0,
        knockVy: 0,
        activeMinionIds: [],
        shieldActive: false,
        shieldLocked: false,
        leashTimer: 0
    };
}

export function registerBossMinion(boss, minion) {
    if (!boss || !minion) return null;
    if (!Array.isArray(boss.activeMinionIds)) boss.activeMinionIds = [];
    if (!minion.id) minion.id = `ks_minion_${Date.now()}_${minionSeq++}`;
    minion.isBossMinion = true;
    if (!boss.activeMinionIds.includes(minion.id)) boss.activeMinionIds.push(minion.id);
    boss.shieldActive = true;
    boss.shieldLocked = true;
    return minion.id;
}

export function pruneBossMinions(boss, slimes) {
    if (!boss) return false;
    const aliveIds = new Set();
    if (Array.isArray(slimes)) {
        for (const s of slimes) {
            if (s && s.isBossMinion === true && s.hp > 0) {
                if (s.id) aliveIds.add(s.id);
            }
        }
    }
    if (Array.isArray(boss.activeMinionIds)) {
        boss.activeMinionIds = boss.activeMinionIds.filter(id => aliveIds.has(id));
    } else {
        boss.activeMinionIds = [];
    }
    const anyMinionAlive = Array.isArray(slimes) && slimes.some(s => s && s.isBossMinion === true && s.hp > 0);
    boss.shieldActive = anyMinionAlive;
    boss.shieldLocked = anyMinionAlive;
    return anyMinionAlive;
}

export function shouldSpawnBossMinions(boss) {
    if (!boss || boss.hp <= 0 || boss.maxHp <= 0) return false;
    return boss.nextSpawnHpPct >= BOSS_CONFIG.spawnThresholdStepPct &&
        (boss.hp / boss.maxHp) * 100 <= boss.nextSpawnHpPct;
}

export function consumeBossSpawnThreshold(boss) {
    if (!boss) return;
    boss.nextSpawnHpPct -= BOSS_CONFIG.spawnThresholdStepPct;
}

/**
 * Anti-cheese reset: restores King Slime to arena anchor & full HP,
 * clears ALL fight minions (activeMinionIds), and unlocks shield so it can never get stuck.
 */
export function resetBossFight(state, reason = 'leash') {
    const boss = state?.boss;
    if (!boss) return { reset: false, clearedMinions: 0, reason };

    const trackedIds = new Set(Array.isArray(boss.activeMinionIds) ? boss.activeMinionIds : []);
    let clearedMinions = 0;
    if (Array.isArray(state.slimes)) {
        const before = state.slimes.length;
        state.slimes = state.slimes.filter(s => !(s && (s.isBossMinion === true || (s.id && trackedIds.has(s.id)))));
        clearedMinions = before - state.slimes.length;
    }

    const tileSize = state.TILE_SIZE || 40;
    const homeX = Number.isFinite(boss.homeX) ? boss.homeX : ((state.arenaCenter?.x ?? 0) + 0.5) * tileSize;
    const homeY = Number.isFinite(boss.homeY) ? boss.homeY : ((state.arenaCenter?.y ?? 0) + 0.5) * tileSize;

    boss.homeX = homeX;
    boss.homeY = homeY;
    boss.x = homeX;
    boss.y = homeY;
    boss.targetX = homeX;
    boss.targetY = homeY;
    boss.startX = homeX;
    boss.startY = homeY;
    boss.hp = boss.maxHp || BOSS_CONFIG.maxHp;
    boss.nextSpawnHpPct = BOSS_CONFIG.initialNextSpawnHpPct;
    boss.state = 'hop';
    boss.stateTimer = 2.2;
    boss.jumpProgress = 0;
    boss.jumpHeight = 0;
    boss.knockVx = 0;
    boss.knockVy = 0;
    boss.activeMinionIds = [];
    boss.shieldActive = false;
    boss.shieldLocked = false;
    boss.leashTimer = 0;

    return { reset: true, clearedMinions, reason };
}

/**
 * Checks player distance from boss arena anchor; resets after resetDelaySec outside leashRadiusTiles.
 */
export function updateBossLeash(state, dt) {
    const boss = state?.boss;
    if (!boss || !state?.player) return { reset: false, outside: false };
    const tileSize = state.TILE_SIZE || 40;
    const homeX = Number.isFinite(boss.homeX) ? boss.homeX : ((state.arenaCenter?.x ?? 0) + 0.5) * tileSize;
    const homeY = Number.isFinite(boss.homeY) ? boss.homeY : ((state.arenaCenter?.y ?? 0) + 0.5) * tileSize;
    boss.homeX = homeX;
    boss.homeY = homeY;

    const engaged = boss.hp < boss.maxHp || boss.shieldLocked || (Array.isArray(boss.activeMinionIds) && boss.activeMinionIds.length > 0);
    if (!engaged) {
        boss.leashTimer = 0;
        return { reset: false, outside: false };
    }

    const playerDistTiles = Math.hypot(state.player.x - homeX, state.player.y - homeY) / tileSize;
    if (playerDistTiles > BOSS_CONFIG.leashRadiusTiles) {
        boss.leashTimer = (boss.leashTimer || 0) + Math.max(0, dt || 0);
        if (boss.leashTimer >= BOSS_CONFIG.resetDelaySec) {
            return { ...resetBossFight(state, 'leash'), outside: true };
        }
        return { reset: false, outside: true, leashTimer: boss.leashTimer };
    }
    boss.leashTimer = 0;
    return { reset: false, outside: false };
}
