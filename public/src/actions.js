import {
    canMineTileTier,
    DURABILITY_LOSS_PER_BREAK,
    FURNACE_STATION,
    BLACKSMITH_STATION,
    BUFF_STATION,
    ACTIVE_BUFF_DEFS,
    canUseFurnace,
    canUseBlacksmith,
    canUseBuffStation
} from './config/mechanics.js?v=crown-buffs-2';
import { consumePickaxeDurability, getEffectiveMiningSpeed } from './mining/durability.js';
import { repairPickaxe, craftTrinket } from './crafting/repair.js';
import { ascendPickaxe, temperPickaxe } from './crafting/upgrade.js';
import { startSmelt, claimSmeltedBars } from './crafting/smelter.js';
import {
    calculateIncomingDamage,
    pruneExpiredActiveBuffs,
    equipTrinket,
    unequipTrinket,
    activateBuffStationBuff,
    getActiveBuffDropChanceBonus
} from './combat/trinkets.js';
import { shouldSpawnBossMinions, consumeBossSpawnThreshold, resetBossFight, updateBossLeash } from './combat/kingSlime.js';
import { grantCrownProgress, getCrownDropChanceBonus } from './progression/crown.js';
import { cancelTownRecall, stepTownRecall } from './recall/recall.js';
import { recordBountyProgress } from './sync/dailyBounty.js';
import {
    findCleaveTargets,
    applyKnockback,
    clampEntityToBounds,
    CLEAVE_ARC_DEG,
    CLEAVE_MAX_TARGETS,
    CLEAVE_DAMAGE_MULT,
    KNOCKBACK_BY_KIND
} from './combat/swing.js';
import { depositOresAndBars, isLobbyScene } from './economy/lobbyDeposit.js';

export function installActions(runtime) {
    runtime.switchScene = function(target) {

        if (target === 'mine' && runtime.mpState.scene !== 'mine') {
            if (window.saveGameToCloud) window.saveGameToCloud(true, { immediate: true });
            runtime.mpState.status = '';
            if (runtime.refreshTownStatusUI) runtime.refreshTownStatusUI();
            runtime.mpState.scene = 'mine'; runtime.mpState.portalCooldown = 1.2;
            if (runtime.spawnMineProps) runtime.spawnMineProps();
            if (runtime.spawnHazardTiles) runtime.spawnHazardTiles();
            if (window.leaveTownPresence) window.leaveTownPresence();
            if (runtime.mpState.mineBackupPos) { runtime.player.x = runtime.mpState.mineBackupPos.x; runtime.player.y = runtime.mpState.mineBackupPos.y; }
            else { const cx = Math.floor(runtime.MAP_W / 2), cy = Math.floor(runtime.MAP_H / 2); runtime.player.x = (cx + 0.5) * runtime.TILE_SIZE; runtime.player.y = (cy + 2.5) * runtime.TILE_SIZE; }
            runtime.player.knockVx = 0; runtime.player.knockVy = 0; runtime.camera.x = runtime.player.x; runtime.camera.y = runtime.player.y;
            runtime.hudSceneBadge.textContent = 'MINE (Solo Instance)';
            runtime.btnSceneToggle.textContent = 'TOWN';
            runtime.btnSceneToggle.classList.remove('hidden');
            runtime.mpState.recallTimer = 0; runtime.recallHud.classList.add('hidden');
            if (runtime.closeBuildingPanel) runtime.closeBuildingPanel();
            if (window.__TOWN_CHAT__?.setScene) window.__TOWN_CHAT__.setScene('mine');
            if (runtime.BGM) runtime.BGM.update(runtime);
            runtime.SFX.portal(); runtime.showToast('Entered Solo Mine Instance!');
        } else if (target === 'town' && runtime.mpState.scene !== 'town') {
            if (runtime.mpState.scene === 'mine') {
                runtime.mpState.mineBackupPos = { x: runtime.player.x, y: runtime.player.y };
                // Anti-cheese: leaving Mine for Town resets any active King Slime fight & clears shield lock/minions.
                if (runtime.boss && (runtime.boss.hp < runtime.boss.maxHp || runtime.boss.shieldLocked || runtime.hasBossMinionsAlive())) {
                    resetBossFight(runtime, 'town_exit');
                }
                if (runtime.clearMineInteractables) runtime.clearMineInteractables();
            }
            runtime.mpState.scene = 'town'; runtime.mpState.portalCooldown = 1.2;
            cancelTownRecall(runtime, 'scene_switch'); runtime.recallHud.classList.add('hidden');
            runtime.player.x = runtime.TOWN_SPAWN.x; runtime.player.y = runtime.TOWN_SPAWN.y;
            runtime.player.knockVx = 0; runtime.player.knockVy = 0; runtime.camera.x = runtime.player.x; runtime.camera.y = runtime.player.y;
            runtime.bossHud.classList.add('hidden'); runtime.hudCompass.classList.add('hidden');
            runtime.hudSceneBadge.textContent = `TOWN (Online: ${Math.max(1, runtime.mpState.townOnlineCount)})`;
            runtime.btnSceneToggle.classList.add('hidden');
            if (window.syncMyTownPos) window.syncMyTownPos(runtime.player.x, runtime.player.y, runtime.mpState.name, true, runtime.mpState.status);
            if (runtime.refreshTownStatusUI) runtime.refreshTownStatusUI();
            if (window.saveGameToCloud) window.saveGameToCloud(true, { immediate: true });
            if (window.__TOWN_CHAT__?.setScene) window.__TOWN_CHAT__.setScene('town');
            if (runtime.BGM) runtime.BGM.update(runtime);
            runtime.SFX.portal(); runtime.showToast('Entered Town Lobby!');
        }

    };

    runtime.spawnParticles = function(x, y, color, count, speedScale = 1) {

        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 110) * speedScale;
            runtime.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, size: 3 + Math.random() * 4, color, life: 0.35 + Math.random() * 0.3, maxLife: 0.65 });
        }

    };

    runtime.spawnDropText = function(x, y, text, color) {
     runtime.floatingDrops.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    };

    runtime.placeTorchAtPlayerOrCursor = function(preferCursor) {

        if (runtime.inventory.torches <= 0) return runtime.showToast('No torches! Craft more.');
        let px = runtime.player.x, py = runtime.player.y;
        if (preferCursor) {
            const tx = runtime.mouse.tileX, ty = runtime.mouse.tileY;
            const d = Math.hypot((tx + 0.5) * runtime.TILE_SIZE - runtime.player.x, (ty + 0.5) * runtime.TILE_SIZE - runtime.player.y) / runtime.TILE_SIZE;
            if (tx >= 0 && tx < runtime.MAP_W && ty >= 0 && ty < runtime.MAP_H && runtime.isFloorTile(runtime.map[ty][tx]) && d <= runtime.MINE_RANGE + 0.5) { px = (tx + 0.5) * runtime.TILE_SIZE; py = (ty + 0.5) * runtime.TILE_SIZE; }
        }
        if (!runtime.torches.some(t => Math.hypot(t.x - px, t.y - py) < 18)) { runtime.torches.push({ x: px, y: py, phase: Math.random() * 10 }); runtime.inventory.torches--; runtime.SFX.torchPlace(); runtime.updateHUD(); runtime.spawnParticles(px, py, '#fb923c', 6); }

    };

    runtime.isSolid = function(px, py) {

        const tx = Math.floor(px / runtime.TILE_SIZE), ty = Math.floor(py / runtime.TILE_SIZE);
        if (tx < 0 || ty < 0 || tx >= runtime.MAP_W || ty >= runtime.MAP_H) return true;
        return runtime.TILE_DATA[runtime.map[ty][tx]].solid;

    };

    runtime.moveEntityWithCollision = function(ent, dx, dy) {

        if (runtime.mpState.scene === 'town') {
            const r = ent.radius, nx = ent.x + dx, ny = ent.y + dy;
            const townW = runtime.TOWN_WORLD_W || 960, townH = runtime.TOWN_WORLD_H || 540;
            const blocked = (x, y) => {
                // Buildings, cliffs, upper portal pond, crates, and campfire mapped to town-scene.png (960x540).
                const rects = [
                    [0, 0, 145, 205],     // top-left cave cliff
                    [125, 0, 345, 195],   // blacksmith forge
                    [345, 0, 435, 192],   // upper-left portal pond & fence
                    [525, 0, 615, 192],   // upper-right portal pond & fence
                    [590, 0, 960, 175],   // mine shed & cave tunnel
                    [845, 180, 960, 295], // market stall (keep bridge corridor to its left open)
                    [0, 195, 212, 425],   // inn house
                    [265, 458, 345, 520], // bottom-left crates
                    [605, 458, 690, 520], // bottom-right crates
                    [785, 425, 822, 458], // campfire
                    [0, 505, 960, 540]    // bottom cave rock
                ];
                if (rects.some(([l, t, rr, b]) => x + r > l && x - r < rr && y + r > t && y - r < b)) return true;
                // Central core crystal obstacle.
                if (Math.hypot((x - 480) / 48, (y - 285) / 42) < 1.0) return true;
                // Buff Station pedestal obstacle (near the Core, non-overlapping with Core/Guild).
                if (Math.hypot(x - BUFF_STATION.x, y - BUFF_STATION.y) < BUFF_STATION.collideRadius + r) return true;
                // Elliptical water moat around the circular rune plaza; keep bridges & stairs open.
                const moatDist = Math.hypot((x - 480) / 182, (y - 315) / 118);
                const water = moatDist > 1.0 && moatDist < 1.38 && y > 235 && y < 485;
                if (water) {
                    const westBridge = x > 220 && x < 306 && y > 274 && y < 344;
                    const eastBridge = x > 650 && x < 840 && y > 292 && y < 338;
                    const swBridge = x > 258 && x < 376 && y > 370 && y < 444;
                    const seBridge = x > 582 && x < 700 && y > 370 && y < 444;
                    const southStairs = x > 448 && x < 512 && y > 410 && y < 492;
                    const nwStairs = x > 320 && x < 386 && y > 198 && y < 264;
                    const neStairs = x > 570 && x < 638 && y > 198 && y < 264;
                    if (!(westBridge || eastBridge || swBridge || seBridge || southStairs || nwStairs || neStairs)) return true;
                }
                return false;
            };
            if (!blocked(nx, ent.y)) ent.x = nx;
            if (!blocked(ent.x, ny)) ent.y = ny;
            ent.x = Math.max(45 + r, Math.min(townW - 45 - r, ent.x));
            ent.y = Math.max(130 + r, Math.min(townH - 35 - r, ent.y));
            return;
        }
        const r = ent.radius, nx = ent.x + dx, ny = ent.y + dy;
        if (!runtime.isSolid(nx - r, ent.y - r) && !runtime.isSolid(nx + r, ent.y - r) && !runtime.isSolid(nx - r, ent.y + r) && !runtime.isSolid(nx + r, ent.y + r)) ent.x = nx;
        if (!runtime.isSolid(ent.x - r, ny - r) && !runtime.isSolid(ent.x + r, ny - r) && !runtime.isSolid(ent.x - r, ny + r) && !runtime.isSolid(ent.x + r, ny + r)) ent.y = ny;
        clampEntityToBounds(ent, runtime.MAP_W, runtime.MAP_H, runtime.TILE_SIZE);

    };

    runtime.getActiveMiningTarget = function() {

        if (runtime.mpState.scene !== 'mine') return null;
        if (runtime.touchMine.buttonHeld) {
            const fx = Math.floor((runtime.player.x + runtime.player.dir.x * runtime.TILE_SIZE * 0.95) / runtime.TILE_SIZE);
            const fy = Math.floor((runtime.player.y + runtime.player.dir.y * runtime.TILE_SIZE * 0.95) / runtime.TILE_SIZE);
            if (fx >= 0 && fy >= 0 && fx < runtime.MAP_W && fy < runtime.MAP_H && !runtime.isFloorTile(runtime.map[fy][fx]) && runtime.map[fy][fx] !== runtime.TILE.CORE) return { x: fx, y: fy };
        }
        const tx = runtime.mouse.tileX, ty = runtime.mouse.tileY;
        if (tx >= 0 && ty >= 0 && tx < runtime.MAP_W && ty < runtime.MAP_H) {
            const dist = Math.hypot((tx + 0.5) * runtime.TILE_SIZE - runtime.player.x, (ty + 0.5) * runtime.TILE_SIZE - runtime.player.y) / runtime.TILE_SIZE;
            if (dist <= runtime.MINE_RANGE && !runtime.isFloorTile(runtime.map[ty][tx]) && runtime.map[ty][tx] !== runtime.TILE.CORE) return { x: tx, y: ty };
        }
        return null;

    };

    runtime.canMineTile = function(type) {
        return canMineTileTier(runtime.player.pickaxeTier, runtime.TILE_DATA[type]?.tier ?? 0);
    };

    // Action-boundary Furnace & Blacksmith station guards (prevents bypass via HUD menu, hotkeys, or direct calls)
    runtime.canUseFurnace = function() {
        return canUseFurnace(runtime);
    };

    runtime.tryStartSmelt = async function(recipeId, qty = 1, opts = {}) {
        if (!canUseFurnace(runtime)) {
            runtime.showToast?.(FURNACE_STATION.message);
            return { ok: false, reason: 'furnace_required', message: FURNACE_STATION.message };
        }
        return startSmelt(runtime, recipeId, qty, opts);
    };

    runtime.tryClaimSmeltedBars = async function(opts = {}) {
        if (!canUseFurnace(runtime)) {
            runtime.showToast?.(FURNACE_STATION.message);
            return { ok: false, reason: 'furnace_required', message: FURNACE_STATION.message };
        }
        return claimSmeltedBars(runtime, opts);
    };

    // Action-boundary Buff Station guard (same pattern as Furnace/Blacksmith).
    runtime.canUseBuffStation = function() {
        return canUseBuffStation(runtime);
    };

    runtime.tryActivateBuffStationBuff = async function(buffId, opts = {}) {
        if (!canUseBuffStation(runtime)) {
            runtime.showToast?.(BUFF_STATION.message);
            return { ok: false, reason: 'station_required', message: BUFF_STATION.message };
        }
        const nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
        const res = await activateBuffStationBuff(runtime, buffId, nowMs, opts);
        if (res?.ok) runtime.syncBuffEffects?.();
        return res;
    };

    runtime.canUseBlacksmith = function() {
        return canUseBlacksmith(runtime);
    };

    runtime.tryRepairPickaxe = async function(tier = runtime.player.pickaxeTier, opts = {}) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast?.(BLACKSMITH_STATION.message);
            return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
        }
        return repairPickaxe(runtime, tier, opts);
    };

    runtime.tryCraftTrinket = async function(trinketId, opts = {}) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast?.(BLACKSMITH_STATION.message);
            return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
        }
        return craftTrinket(runtime, trinketId, opts);
    };

    runtime.tryEquipTrinket = function(trinketId, slotIndex = -1, opts = undefined) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast?.(BLACKSMITH_STATION.message);
            return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
        }
        return equipTrinket(runtime, trinketId, slotIndex, opts);
    };

    runtime.tryUnequipTrinket = function(slotIndex, opts = undefined) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast?.(BLACKSMITH_STATION.message);
            return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
        }
        return unequipTrinket(runtime, slotIndex, opts);
    };

    runtime.tryAscendPickaxe = async function(targetTier, opts = {}) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast?.(BLACKSMITH_STATION.message);
            return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
        }
        return ascendPickaxe(runtime, targetTier, opts);
    };

    runtime.tryTemperPickaxe = async function(tier = runtime.player.pickaxeTier, opts = {}) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast?.(BLACKSMITH_STATION.message);
            return { ok: false, reason: 'blacksmith_required', message: BLACKSMITH_STATION.message };
        }
        return temperPickaxe(runtime, tier, opts);
    };

    runtime.tryDepositOresAndBars = async function(opts = {}) {
        if (!isLobbyScene(runtime)) {
            runtime.showToast?.('Deposit ores and bars in the Town Lobby only.');
            return { ok: false, reason: 'lobby_required' };
        }
        return depositOresAndBars(runtime, opts);
    };

    runtime.findAttackableEnemy = function() {

        if (runtime.mpState.scene !== 'mine') return null;
        let bestMinion = null, bestMinionDist = runtime.ATTACK_RANGE * runtime.TILE_SIZE;
        for (const s of runtime.slimes) if (s.isBossMinion) { const d = Math.hypot(s.x - runtime.player.x, s.y - runtime.player.y); if (d <= bestMinionDist) { bestMinionDist = d; bestMinion = s; } }
        if (bestMinion) return { kind: 'slime', ent: bestMinion };
        if (runtime.boss && Math.hypot(runtime.boss.x - runtime.player.x, runtime.boss.y - runtime.player.y) <= runtime.ATTACK_RANGE * runtime.TILE_SIZE + runtime.boss.radius * 0.65 && runtime.boss.state !== 'jump') return { kind: 'boss', ent: runtime.boss };
        let best = null, bestDist = runtime.ATTACK_RANGE * runtime.TILE_SIZE;
        for (const s of runtime.slimes) { const d = Math.hypot(s.x - runtime.player.x, s.y - runtime.player.y); if (d <= bestDist) { bestDist = d; best = s; } }
        return best ? { kind: 'slime', ent: best } : null;

    };

    runtime.damagePlayer = function(amount, sourceX, sourceY, knockStrength = 240) {

        if (runtime.player.iFrames > 0 || runtime.mpState.scene !== 'mine') return;
        const rc = cancelTownRecall(runtime, 'hit');
        if (rc.cancelled) { runtime.recallHud.classList.add('hidden'); runtime.showToast('Recall interrupted by hit!'); }
        const dmgResult = calculateIncomingDamage(amount, runtime, Date.now(), 0.85);
        runtime.player.hp -= dmgResult.damage; runtime.player.iFrames = dmgResult.iFrames;
        const a = Math.atan2(runtime.player.y - sourceY, runtime.player.x - sourceX);
        runtime.player.knockVx = Math.cos(a) * knockStrength; runtime.player.knockVy = Math.sin(a) * knockStrength;
        runtime.SFX.playerHit(); runtime.spawnParticles(runtime.player.x, runtime.player.y, '#fb7185', 8);
        runtime.spawnDropText(runtime.player.x, runtime.player.y - 18, `-${dmgResult.damage}${dmgResult.guardActive ? ' (GUARD)' : ''}`, '#fb7185');
        runtime.camera.shake = Math.max(runtime.camera.shake, 5.5); runtime.updateHUD();
        if (runtime.player.hp <= 0) runtime.respawnPlayer();

    };

    runtime.respawnPlayer = function() {

        const cx = Math.floor(runtime.MAP_W / 2), cy = Math.floor(runtime.MAP_H / 2);
        const rx = (cx + 0.5) * runtime.TILE_SIZE, ry = (cy + 2.5) * runtime.TILE_SIZE;
        runtime.player.x = rx; runtime.player.y = ry;
        runtime.mpState.mineBackupPos = { x: rx, y: ry };
        runtime.camera.x = rx; runtime.camera.y = ry;
        runtime.player.hp = runtime.player.maxHp; runtime.player.iFrames = 1.5; runtime.player.knockVx = 0; runtime.player.knockVy = 0;
        runtime.spawnParticles(rx, ry, '#22d3ee', 16); runtime.showToast('Respawned at the Core!'); runtime.updateHUD();

    };

    runtime.defeatBoss = function() {
        // Idempotent once per fight: the boss reference is cleared before any reward or progression is granted.
        if (!runtime.boss) return null;
        const bx = runtime.boss.x, by = runtime.boss.y; runtime.boss = null;
        runtime.bossHud.classList.add('hidden'); runtime.bossShieldBadge.classList.add('hidden'); runtime.hudCompass.classList.add('hidden');
        runtime.inventory.crowns++; runtime.inventory.gel += 12; runtime.inventory.ore += 8; runtime.SFX.victory();
        recordBountyProgress(runtime, 'king_slime', 1, Date.now());
        const crownRes = grantCrownProgress(runtime, 'boss');
        runtime.syncBuffEffects?.();
        runtime.spawnParticles(bx, by, '#34d399', 36, 1.8); runtime.spawnParticles(bx, by, '#facc15', 24, 1.6);
        runtime.spawnDropText(bx, by - 24, '+12 Gel  +8 Ore', '#facc15'); runtime.spawnDropText(bx, by - 44, '👑 CROWN TROPHY!', '#fde047');
        if (crownRes?.granted) {
            runtime.spawnDropText(bx, by - 64, crownRes.rankedUp ? `CROWN RANK ${crownRes.rank}!` : `+${crownRes.amount} Crown Progress`, '#fde047');
        }
        runtime.camera.shake = 10; runtime.updateHUD();
        runtime.showToast(crownRes?.rankedUp
            ? `🎉 VICTORY! King Slime Defeated! Crown Rank ${crownRes.rank}!`
            : '🎉 VICTORY! King Slime Defeated! (+👑 Crown)', 3500);
        return crownRes;

    };

    runtime.updateBoss = function(dt) {

        if (!runtime.boss || runtime.mpState.scene !== 'mine') { runtime.bossHud.classList.add('hidden'); runtime.bossShieldBadge.classList.add('hidden'); runtime.hudCompass.classList.add('hidden'); return; }
        const leashResult = updateBossLeash(runtime, dt);
        if (leashResult.reset) {
            runtime.showToast('King Slime reset — stayed outside arena!');
            runtime.spawnDropText(runtime.boss.x, runtime.boss.y - 44, 'BOSS RESET', '#fca5a5');
        }
        const shielded = runtime.hasBossMinionsAlive(), dx = runtime.boss.x - runtime.player.x, dy = runtime.boss.y - runtime.player.y;
        const distPx = Math.hypot(dx, dy), distTiles = Math.round(distPx / runtime.TILE_SIZE);
        runtime.hudCompass.classList.remove('hidden');
        runtime.compassArrow.style.transform = `rotate(${Math.atan2(dy, dx) * (180 / Math.PI)}deg)`;
        runtime.compassDist.textContent = `BOSS: ${distTiles}t`;
        if (distTiles <= 10) {
            runtime.bossHud.classList.remove('hidden');
            runtime.bossHpBar.style.width = `${Math.max(0, Math.min(100, (runtime.boss.hp / runtime.boss.maxHp) * 100))}%`;
            runtime.bossHpText.textContent = `${Math.ceil(runtime.boss.hp)} / ${runtime.boss.maxHp}`;
            runtime.bossShieldBadge.classList.toggle('hidden', !shielded);
        } else runtime.bossHud.classList.add('hidden');

        runtime.boss.bouncePhase += dt * 4.5;
        if (runtime.boss.flashTimer > 0) runtime.boss.flashTimer = Math.max(0, runtime.boss.flashTimer - dt);
        if (Math.abs(runtime.boss.knockVx) > 1 || Math.abs(runtime.boss.knockVy) > 1) {
            runtime.moveEntityWithCollision(runtime.boss, runtime.boss.knockVx * dt, runtime.boss.knockVy * dt);
            runtime.boss.knockVx *= Math.pow(0.001, dt); runtime.boss.knockVy *= Math.pow(0.001, dt);
        }
        if (distTiles > 12) return;
        if (runtime.boss.state === 'hop') {
            runtime.boss.stateTimer -= dt;
            const a = Math.atan2(runtime.player.y - runtime.boss.y, runtime.player.x - runtime.boss.x);
            const sp = 58 + Math.max(0, Math.sin(runtime.boss.bouncePhase)) * 28;
            runtime.moveEntityWithCollision(runtime.boss, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt);
            if (distPx < runtime.player.radius + runtime.boss.radius) runtime.damagePlayer(18, runtime.boss.x, runtime.boss.y, 280);
            if (runtime.boss.stateTimer <= 0) { runtime.boss.state = 'telegraph'; runtime.boss.stateTimer = 1.0; runtime.boss.targetX = runtime.player.x; runtime.boss.targetY = runtime.player.y; runtime.boss.startX = runtime.boss.x; runtime.boss.startY = runtime.boss.y; }
        } else if (runtime.boss.state === 'telegraph') {
            runtime.boss.stateTimer -= dt; if (runtime.boss.stateTimer <= 0) { runtime.boss.state = 'jump'; runtime.boss.jumpProgress = 0; }
        } else if (runtime.boss.state === 'jump') {
            runtime.boss.jumpProgress += dt * 1.9;
            const t = Math.min(1, runtime.boss.jumpProgress);
            runtime.boss.x = runtime.boss.startX + (runtime.boss.targetX - runtime.boss.startX) * t;
            runtime.boss.y = runtime.boss.startY + (runtime.boss.targetY - runtime.boss.startY) * t;
            runtime.boss.jumpHeight = Math.sin(t * Math.PI) * 95;
            if (t >= 1) {
                runtime.boss.jumpHeight = 0; runtime.boss.state = 'hop'; runtime.boss.stateTimer = 2.6;
                runtime.SFX.bossSlam(); runtime.camera.shake = Math.max(runtime.camera.shake, 9);
                runtime.shockwaves.push({ x: runtime.boss.x, y: runtime.boss.y, r: 10, maxR: 110, life: 0.45, maxLife: 0.45 });
                runtime.spawnParticles(runtime.boss.x, runtime.boss.y, '#34d399', 26, 1.5);
                if (Math.hypot(runtime.player.x - runtime.boss.x, runtime.player.y - runtime.boss.y) < 105) runtime.damagePlayer(24, runtime.boss.x, runtime.boss.y, 340);
            }
        }

    };

    runtime.update = function(dt) {

        try {
            runtime.globalTime += dt;
            if (runtime.mpState.portalCooldown > 0) runtime.mpState.portalCooldown = Math.max(0, runtime.mpState.portalCooldown - dt);
            if (runtime.BGM) runtime.BGM.update(runtime);
            if (runtime.mpState.scene === 'menu') return;
            if (runtime.updateBuffs) runtime.updateBuffs(dt);
            const expiredActive = pruneExpiredActiveBuffs(runtime.activeBuffs, Date.now());
            if (expiredActive.length > 0) {
                runtime.syncBuffEffects?.();
                runtime.updateHUD?.();
                if (runtime.showToast) {
                    runtime.showToast(`Buff expired: ${expiredActive.map(id => ACTIVE_BUFF_DEFS[id]?.label || id).join(', ')}`);
                }
            }
            if (runtime.player.iFrames > 0) runtime.player.iFrames = Math.max(0, runtime.player.iFrames - dt);
            if (runtime.player.attackCooldown > 0) runtime.player.attackCooldown = Math.max(0, runtime.player.attackCooldown - dt);
            if (runtime.mineSfxCooldown > 0) runtime.mineSfxCooldown = Math.max(0, runtime.mineSfxCooldown - dt);
            if (runtime.mineWarnCooldown > 0) runtime.mineWarnCooldown = Math.max(0, runtime.mineWarnCooldown - dt);

            let mx = 0, my = 0;
            if (runtime.keys['KeyW'] || runtime.keys['ArrowUp']) my -= 1;
            if (runtime.keys['KeyS'] || runtime.keys['ArrowDown']) my += 1;
            if (runtime.keys['KeyA'] || runtime.keys['ArrowLeft']) mx -= 1;
            if (runtime.keys['KeyD'] || runtime.keys['ArrowRight']) mx += 1;
            if (runtime.joystick.active && (Math.abs(runtime.joystick.dx) > 0.08 || Math.abs(runtime.joystick.dy) > 0.08)) { mx = runtime.joystick.dx; my = runtime.joystick.dy; }

            const mag = Math.hypot(mx, my);
            if (mag > 0.01) {
                if (mag > 1) { mx /= mag; my /= mag; }
                runtime.player.dir.x = mx / Math.max(0.01, Math.hypot(mx, my)); runtime.player.dir.y = my / Math.max(0.01, Math.hypot(mx, my));
                runtime.player.walkTime += dt * 10; runtime.moveEntityWithCollision(runtime.player, mx * runtime.player.speed * dt, my * runtime.player.speed * dt);
            } else runtime.player.walkTime = 0;

            if (Math.abs(runtime.player.knockVx) > 1 || Math.abs(runtime.player.knockVy) > 1) {
                runtime.moveEntityWithCollision(runtime.player, runtime.player.knockVx * dt, runtime.player.knockVy * dt);
                runtime.player.knockVx *= Math.pow(0.001, dt); runtime.player.knockVy *= Math.pow(0.001, dt);
            }

            runtime.camera.x += (runtime.player.x - runtime.camera.x) * Math.min(1, dt * 8);
            runtime.camera.y += (runtime.player.y - runtime.camera.y) * Math.min(1, dt * 8);
            if (runtime.camera.shake > 0) runtime.camera.shake = Math.max(0, runtime.camera.shake - dt * 18);
            runtime.mouse.worldX = runtime.mouse.screenX + runtime.camera.x - runtime.canvas.width / 2;
            runtime.mouse.worldY = runtime.mouse.screenY + runtime.camera.y - runtime.canvas.height / 2;
            runtime.mouse.tileX = Math.floor(runtime.mouse.worldX / runtime.TILE_SIZE); runtime.mouse.tileY = Math.floor(runtime.mouse.worldY / runtime.TILE_SIZE);

            if (runtime.mpState.scene === 'town') {
                if (runtime.updateTownBuildings) runtime.updateTownBuildings(dt);
                if (window.syncMyTownPos) window.syncMyTownPos(runtime.player.x, runtime.player.y, runtime.mpState.name, false);
                const portal = runtime.TOWN_PORTAL || { x: (runtime.PORTAL_TILE.x + 0.5) * runtime.TILE_SIZE, y: (runtime.PORTAL_TILE.y + 0.5) * runtime.TILE_SIZE, radius: runtime.TILE_SIZE * 0.85 };
                if (runtime.mpState.portalCooldown <= 0 && Math.hypot(runtime.player.x - portal.x, runtime.player.y - portal.y) < portal.radius) runtime.switchScene('mine');
                return;
            }

            if (runtime.mpState.recallTimer > 0) {
                const rc = stepTownRecall(runtime, dt);
                runtime.recallBar.style.width = `${rc.progress * 100}%`;
                runtime.recallText.textContent = `${rc.remaining.toFixed(1)}s`;
                if (rc.completed) { runtime.switchScene('town'); return; }
            }

            if (runtime.updateMineHazards) runtime.updateMineHazards(dt);

            const target = runtime.getActiveMiningTarget(), enemyTarget = runtime.findAttackableEnemy();
            const isMiningInput = runtime.mouse.leftDown || runtime.touchMine.canvasActive || runtime.touchMine.buttonHeld;
            const pick = runtime.PICKAXES[runtime.player.pickaxeTier];
            if (isMiningInput && runtime.swingMineProps) runtime.swingMineProps(dt);

            if (isMiningInput && enemyTarget) {
                runtime.player.swingTime += dt * 18;
                if (runtime.player.attackCooldown <= 0) {
                    runtime.player.attackCooldown = runtime.ATTACK_COOLDOWN;
                    const ent = enemyTarget.ent;
                    if (enemyTarget.kind === 'boss' && runtime.hasBossMinionsAlive()) {
                        runtime.SFX.mineReject(); runtime.spawnDropText(ent.x, ent.y - 36, 'SHIELDED! Kill minions!', '#67e8f9');
                    } else {
                        const killSlime = (s, wasMinion) => {
                            const idx = runtime.slimes.indexOf(s);
                            if (idx !== -1) runtime.slimes.splice(idx, 1);
                            const dropBonus = getCrownDropChanceBonus(runtime) + getActiveBuffDropChanceBonus(runtime, Date.now());
                            const gel = 1 + (Math.random() < Math.min(0.95, 0.4 + dropBonus) ? 1 : 0);
                            runtime.inventory.gel += gel; runtime.SFX.slimeDefeat(); runtime.spawnParticles(s.x, s.y, wasMinion ? '#6ee7b7' : '#10b981', 16);
                            recordBountyProgress(runtime, 'slime_slayer', 1, Date.now());
                            runtime.spawnDropText(s.x, s.y - 10, `+${gel} Slime Gel`, '#34d399'); runtime.updateHUD();
                            if (wasMinion && runtime.boss && !runtime.hasBossMinionsAlive()) { runtime.showToast('Boss Shield Broken!'); runtime.spawnDropText(runtime.boss.x, runtime.boss.y - 44, 'SHIELD BROKEN!', '#fde047'); }
                        };
                        const strikeEnemy = (targetEnt, dmg, isPrimary) => {
                            targetEnt.hp -= dmg; targetEnt.flashTimer = 0.14;
                            const a = Math.atan2(targetEnt.y - runtime.player.y, targetEnt.x - runtime.player.x);
                            const kb = targetEnt === runtime.boss ? KNOCKBACK_BY_KIND.boss : (targetEnt.isBossMinion ? KNOCKBACK_BY_KIND.bossMinion : KNOCKBACK_BY_KIND.slime);
                            applyKnockback(targetEnt, a, kb);
                            runtime.SFX.slimeHit(); runtime.spawnParticles(targetEnt.x, targetEnt.y, '#34d399', isPrimary ? 7 : 4);
                            runtime.spawnDropText(targetEnt.x, targetEnt.y - (targetEnt === runtime.boss ? 32 : 16), `-${dmg}`, isPrimary ? '#fef08a' : '#fde68a');
                            runtime.camera.shake = Math.max(runtime.camera.shake, isPrimary ? 3 : 2);
                            if (targetEnt === runtime.boss && shouldSpawnBossMinions(targetEnt)) { consumeBossSpawnThreshold(targetEnt); runtime.spawnBossMinions(); }
                            if (targetEnt.hp <= 0) {
                                if (targetEnt === runtime.boss) runtime.defeatBoss();
                                else killSlime(targetEnt, targetEnt.isBossMinion === true);
                            }
                        };
                        strikeEnemy(ent, pick.damage, true);
                        // Cleave secondaries: slimes inside the forward swing arc take reduced damage + tuned knockback.
                        const cleaveDmg = Math.max(1, Math.round(pick.damage * CLEAVE_DAMAGE_MULT));
                        const cleaveTargets = findCleaveTargets(runtime.player, ent, runtime.slimes, {
                            range: runtime.ATTACK_RANGE * runtime.TILE_SIZE,
                            arcDeg: CLEAVE_ARC_DEG,
                            maxTargets: CLEAVE_MAX_TARGETS
                        });
                        for (const sec of cleaveTargets) {
                            if (!runtime.slimes.includes(sec)) continue;
                            strikeEnemy(sec, cleaveDmg, false);
                        }
                    }
                }
            } else if (isMiningInput && target) {
                const tx = target.x, ty = target.y, type = runtime.map[ty][tx], data = runtime.TILE_DATA[type];
                if (!runtime.canMineTile(type)) {
                    runtime.player.swingTime = 0;
                    if (runtime.mineWarnCooldown <= 0) { runtime.mineWarnCooldown = 0.65; runtime.SFX.mineReject(); runtime.spawnDropText((tx + 0.5) * runtime.TILE_SIZE, (ty + 0.5) * runtime.TILE_SIZE, 'Pickaxe terlalu lemah!', '#f87171'); }
                } else {
                    const miningStats = getEffectiveMiningSpeed(runtime, { tileTier: data.tier, nowMs: Date.now() });
                    runtime.player.swingTime += dt * (miningStats.tierPenalty < 1 || miningStats.broken ? 10 : 14) * miningStats.multiplier;
                    runtime.tileHP[ty][tx] -= (95 * miningStats.effectiveDpsFactor) * dt;
                    if (miningStats.broken && runtime.mineWarnCooldown <= 0) {
                        runtime.mineWarnCooldown = 2.2;
                        runtime.showToast('Pickaxe worn (0 durability)! Mining slowed — repair at Blacksmith.');
                    }
                    if (runtime.mineSfxCooldown <= 0) { runtime.mineSfxCooldown = (miningStats.tierPenalty < 1 || miningStats.broken) ? 0.22 : 0.16; runtime.SFX.mineHit(); }
                    if (Math.random() < dt * 14) { runtime.spawnParticles((tx + 0.5) * runtime.TILE_SIZE, (ty + 0.5) * runtime.TILE_SIZE, data.oreColor || data.topColor, 2); runtime.camera.shake = Math.max(runtime.camera.shake, 1.8); }
                    if (runtime.tileHP[ty][tx] <= 0) {
                        const cx = (tx + 0.5) * runtime.TILE_SIZE, cy = (ty + 0.5) * runtime.TILE_SIZE;
                        const durRes = consumePickaxeDurability(runtime, runtime.player.pickaxeTier, DURABILITY_LOSS_PER_BREAK);
                        if (durRes.justBroke) {
                            runtime.showToast('Pickaxe durability hit 0! Slowed until repaired at Blacksmith.');
                        }
                        // Passive Crown rank + Core Fortune drop bonus: one extra bonus resource roll per break.
                        const dropChance = Math.min(0.9, getCrownDropChanceBonus(runtime) + getActiveBuffDropChanceBonus(runtime, Date.now()));
                        const gotBonusDrop = dropChance > 0 && Math.random() < dropChance;
                        const bonusSuffix = gotBonusDrop ? ' (+1 bonus)' : '';
                        if (type === runtime.TILE.DIRT || type === runtime.TILE.CLAY_WALL) {
                            runtime.inventory.dirt += gotBonusDrop ? 2 : 1;
                            runtime.spawnDropText(cx, cy, `${type === runtime.TILE.CLAY_WALL ? '+1 Clay' : '+1 Dirt'}${bonusSuffix}`, '#d6a27e');
                        } else if (type === runtime.TILE.STONE) {
                            runtime.inventory.stone += gotBonusDrop ? 2 : 1;
                            runtime.spawnDropText(cx, cy, `+1 Stone${bonusSuffix}`, '#cbd5e1');
                        } else if (type === runtime.TILE.COPPER || type === runtime.TILE.GOLD || type === runtime.TILE.CRYSTAL) {
                            runtime.inventory.ore += gotBonusDrop ? 2 : 1;
                            if (type === runtime.TILE.CRYSTAL) recordBountyProgress(runtime, 'crystal_ore', 1, Date.now());
                            runtime.spawnDropText(cx, cy, `${type === runtime.TILE.CRYSTAL ? '+1 Crystal Ore' : (type === runtime.TILE.GOLD ? '+1 Gold Ore' : '+1 Copper Ore')}${bonusSuffix}`, type === runtime.TILE.CRYSTAL ? '#38bdf8' : '#facc15');
                        }
                        runtime.SFX.mineBreak(); runtime.spawnParticles(cx, cy, data.oreColor || data.topColor, 14);
                        runtime.setTile(tx, ty, Math.hypot(tx - Math.floor(runtime.MAP_W / 2), ty - Math.floor(runtime.MAP_H / 2)) > runtime.BIOME2_RADIUS ? runtime.TILE.CLAY_FLOOR : runtime.TILE.FLOOR);
                        runtime.camera.shake = 4.2; runtime.updateHUD();
                    }
                }
            } else runtime.player.swingTime = 0;

            for (const s of runtime.slimes) {
                s.bouncePhase += dt * (s.isBossMinion ? 8 : 6);
                if (s.flashTimer > 0) s.flashTimer = Math.max(0, s.flashTimer - dt);
                const d = Math.hypot(runtime.player.x - s.x, runtime.player.y - s.y);
                let svx = 0, svy = 0;
                if (d < (s.isBossMinion ? runtime.TILE_SIZE * 14 : runtime.TILE_SIZE * 6)) {
                    const a = Math.atan2(runtime.player.y - s.y, runtime.player.x - s.x), sp = s.isBossMinion ? 86 : 62;
                    svx = Math.cos(a) * sp; svy = Math.sin(a) * sp;
                } else {
                    s.wanderTimer -= dt;
                    if (s.wanderTimer <= 0) { s.wanderAngle = Math.random() * Math.PI * 2; s.wanderTimer = 1.5 + Math.random() * 2.5; }
                    svx = Math.cos(s.wanderAngle) * 26; svy = Math.sin(s.wanderAngle) * 26;
                }
                runtime.moveEntityWithCollision(s, (svx + s.knockVx) * dt, (svy + s.knockVy) * dt);
                s.knockVx *= Math.pow(0.001, dt); s.knockVy *= Math.pow(0.001, dt);
                if (d < runtime.player.radius + s.radius + 2) runtime.damagePlayer(s.isBossMinion ? 10 : 14, s.x, s.y, 240);
            }

            runtime.updateBoss(dt);
            for (let i = runtime.shockwaves.length - 1; i >= 0; i--) { const sw = runtime.shockwaves[i]; sw.life -= dt; sw.r = sw.maxR * (1 - sw.life / sw.maxLife); if (sw.life <= 0) runtime.shockwaves.splice(i, 1); }
            for (let i = runtime.particles.length - 1; i >= 0; i--) { const p = runtime.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; if (p.life <= 0) runtime.particles.splice(i, 1); }
            for (let i = runtime.floatingDrops.length - 1; i >= 0; i--) { const f = runtime.floatingDrops[i]; f.y -= 28 * dt; f.life -= dt; if (f.life <= 0) runtime.floatingDrops.splice(i, 1); }
        } catch (err) { console.error('Update error:', err); }

    };

}
