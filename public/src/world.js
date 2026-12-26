import { createBossEntity, registerBossMinion, pruneBossMinions } from './combat/kingSlime.js';
import { BOSS_CONFIG } from './config/mechanics.js';

export function installWorld(runtime) {
    runtime.setTile = function(x, y, type) {
     if (x < 0 || y < 0 || x >= runtime.MAP_W || y >= runtime.MAP_H) return; runtime.map[y][x] = type; runtime.tileHP[y][x] = runtime.TILE_DATA[type].hp;
    };

    runtime.isFloorTile = function(t) {
     return t === runtime.TILE.FLOOR || t === runtime.TILE.CLAY_FLOOR;
    };

    runtime.hasBossMinionsAlive = function() {
        return pruneBossMinions(runtime.boss, runtime.slimes);
    };

    runtime.spawnBossMinions = function() {

        if (!runtime.boss) return;
        const count = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
            const dist = 36 + Math.random() * 18;
            const mx = runtime.boss.x + Math.cos(angle) * dist, my = runtime.boss.y + Math.sin(angle) * dist;
            const minion = {
                x: mx, y: my, hp: BOSS_CONFIG.minionHp, maxHp: BOSS_CONFIG.minionHp, radius: BOSS_CONFIG.minionRadius, isBossMinion: true,
                wanderAngle: angle, wanderTimer: 1.0, bouncePhase: Math.random() * Math.PI * 2,
                flashTimer: 0, knockVx: Math.cos(angle) * 140, knockVy: Math.sin(angle) * 140
            };
            registerBossMinion(runtime.boss, minion);
            runtime.slimes.push(minion);
            runtime.spawnParticles(mx, my, '#6ee7b7', 8);
        }
        runtime.SFX.slimeDefeat(); runtime.spawnDropText(runtime.boss.x, runtime.boss.y - 48, 'MINIONS SPAWNED!', '#67e8f9');
        runtime.showToast('King Slime shielded! Kill its minions!');

    };

    runtime.generateMap = function() {

        runtime.map = []; runtime.tileHP = []; runtime.tileSeed = []; runtime.torches = []; runtime.slimes = [];
        runtime.particles = []; runtime.shockwaves = []; runtime.floatingDrops = []; runtime.boss = null;
        if (runtime.clearMineInteractables) runtime.clearMineInteractables(); else { runtime.mineProps = []; runtime.hazardTiles = []; }
        const cx = Math.floor(runtime.MAP_W / 2), cy = Math.floor(runtime.MAP_H / 2);

        for (let y = 0; y < runtime.MAP_H; y++) {
            runtime.map[y] = []; runtime.tileHP[y] = []; runtime.tileSeed[y] = [];
            for (let x = 0; x < runtime.MAP_W; x++) {
                runtime.tileSeed[y][x] = Math.random();
                const dist = Math.hypot(x - cx, y - cy), inBiome2 = dist > runtime.BIOME2_RADIUS;
                let type = inBiome2 ? runtime.TILE.CLAY_WALL : runtime.TILE.DIRT;
                if (x === 0 || y === 0 || x === runtime.MAP_W - 1 || y === runtime.MAP_H - 1) type = runtime.TILE.STONE;
                else if (dist < 4.5) type = runtime.TILE.FLOOR;
                else if (inBiome2) {
                    const r = Math.random();
                    if (r < 0.085) type = runtime.TILE.CRYSTAL;
                    else if (r < 0.14) type = runtime.TILE.COPPER;
                    else if (r < 0.30) type = runtime.TILE.CLAY_FLOOR;
                } else {
                    const r = Math.random();
                    if (dist > 8 && r < 0.18) type = runtime.TILE.STONE;
                    if (type === runtime.TILE.STONE || r < 0.08) {
                        const oreRoll = Math.random();
                        if (oreRoll < 0.14) type = runtime.TILE.GOLD;
                        else if (oreRoll < 0.38) type = runtime.TILE.COPPER;
                    }
                }
                runtime.map[y][x] = type; runtime.tileHP[y][x] = runtime.TILE_DATA[type].hp;
            }
        }

        for (let i = 0; i < 20; i++) {
            let wx = cx + Math.floor((Math.random() - 0.5) * 6), wy = cy + Math.floor((Math.random() - 0.5) * 6);
            for (let step = 0; step < 34; step++) {
                if (wx > 2 && wx < runtime.MAP_W - 3 && wy > 2 && wy < runtime.MAP_H - 3) {
                    const ft = Math.hypot(wx - cx, wy - cy) > runtime.BIOME2_RADIUS ? runtime.TILE.CLAY_FLOOR : runtime.TILE.FLOOR;
                    runtime.setTile(wx, wy, ft);
                    if (Math.random() < 0.55) runtime.setTile(wx + 1, wy, ft);
                }
                const dir = Math.floor(Math.random() * 4);
                if (dir === 0) wx++; else if (dir === 1) wx--; else if (dir === 2) wy++; else wy--;
            }
        }

        const arenaAngle = Math.random() * Math.PI * 2, arenaDist = 18 + Math.random() * 4;
        const ax = Math.max(8, Math.min(runtime.MAP_W - 9, Math.round(cx + Math.cos(arenaAngle) * arenaDist)));
        const ay = Math.max(8, Math.min(runtime.MAP_H - 9, Math.round(cy + Math.sin(arenaAngle) * arenaDist)));
        runtime.arenaCenter = { x: ax, y: ay };
        for (let y = ay - 6; y <= ay + 6; y++) {
            for (let x = ax - 6; x <= ax + 6; x++) {
                if (x > 1 && y > 1 && x < runtime.MAP_W - 2 && y < runtime.MAP_H - 2 && Math.hypot(x - ax, y - ay) <= 5.5) runtime.setTile(x, y, runtime.TILE.CLAY_FLOOR);
            }
        }

        let px = ax, py = ay;
        for (let s = 0; s < 40; s++) {
            if (Math.hypot(px - cx, py - cy) < 3) break;
            runtime.setTile(px, py, Math.hypot(px - cx, py - cy) > runtime.BIOME2_RADIUS ? runtime.TILE.CLAY_FLOOR : runtime.TILE.FLOOR);
            if (Math.abs(cx - px) > Math.abs(cy - py)) px += Math.sign(cx - px); else py += Math.sign(cy - py);
        }

        runtime.setTile(cx, cy, runtime.TILE.CORE);
        runtime.torches.push({ x: (cx - 2 + 0.5) * runtime.TILE_SIZE, y: (cy + 0.5) * runtime.TILE_SIZE, phase: 0 });
        runtime.torches.push({ x: (cx + 2 + 0.5) * runtime.TILE_SIZE, y: (cy + 0.5) * runtime.TILE_SIZE, phase: 2.1 });
        runtime.torches.push({ x: (ax - 3.5 + 0.5) * runtime.TILE_SIZE, y: (ay - 3.5 + 0.5) * runtime.TILE_SIZE, phase: 0.7 });
        runtime.torches.push({ x: (ax + 3.5 + 0.5) * runtime.TILE_SIZE, y: (ay - 3.5 + 0.5) * runtime.TILE_SIZE, phase: 1.9 });
        runtime.torches.push({ x: (ax - 3.5 + 0.5) * runtime.TILE_SIZE, y: (ay + 3.5 + 0.5) * runtime.TILE_SIZE, phase: 3.1 });
        runtime.torches.push({ x: (ax + 3.5 + 0.5) * runtime.TILE_SIZE, y: (ay + 3.5 + 0.5) * runtime.TILE_SIZE, phase: 4.3 });

        runtime.boss = createBossEntity({ x: ax, y: ay }, runtime.TILE_SIZE);

        runtime.mpState.mineBackupPos = { x: (cx + 0.5) * runtime.TILE_SIZE, y: (cy + 2.5) * runtime.TILE_SIZE };
        if (runtime.mpState.scene === 'mine') { runtime.player.x = runtime.mpState.mineBackupPos.x; runtime.player.y = runtime.mpState.mineBackupPos.y; runtime.camera.x = runtime.player.x; runtime.camera.y = runtime.player.y; }
        runtime.player.hp = runtime.player.maxHp; runtime.player.iFrames = 0; runtime.player.knockVx = 0; runtime.player.knockVy = 0;

        let attempts = 0;
        while (runtime.slimes.length < 9 && attempts < 450) {
            attempts++;
            const sx = Math.floor(3 + Math.random() * (runtime.MAP_W - 6)), sy = Math.floor(3 + Math.random() * (runtime.MAP_H - 6));
            if (runtime.isFloorTile(runtime.map[sy][sx]) && Math.hypot(sx - cx, sy - cy) > 6.5 && Math.hypot(sx - ax, sy - ay) > 6) {
                const wx = (sx + 0.5) * runtime.TILE_SIZE, wy = (sy + 0.5) * runtime.TILE_SIZE;
                if (!runtime.slimes.some(s => Math.hypot(s.x - wx, s.y - wy) < runtime.TILE_SIZE * 2)) {
                    runtime.slimes.push({ x: wx, y: wy, hp: 50, maxHp: 50, radius: 12, isBossMinion: false, wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 1 + Math.random() * 2, bouncePhase: Math.random() * Math.PI * 2, flashTimer: 0, knockVx: 0, knockVy: 0 });
                }
            }
        }
        if (runtime.inventory.torches < 2) runtime.inventory.torches = 4;
        // Mine props & telegraphed hazards exist only inside mine instances (never Town Lobby / menu).
        if (runtime.mpState.scene === 'mine') {
            if (runtime.spawnMineProps) runtime.spawnMineProps();
            if (runtime.spawnHazardTiles) runtime.spawnHazardTiles();
        }
        runtime.updateHUD();

    };

}
