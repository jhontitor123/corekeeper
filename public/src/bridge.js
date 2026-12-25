export function installBridge(runtime) {
    const ALLOWED_STATUS = { ready: 'Ready', mining: 'Mining', afk: 'AFK' };
    const normalizeStatus = (val) => {
        const clean = String(val || '').trim().slice(0, 12).toLowerCase();
        return ALLOWED_STATUS[clean] || '';
    };

    window.__GAME_BRIDGE__ = {
        getSavePayload(meta = {}) {
            const savedAt = Number.isFinite(meta?.savedAt) ? Math.round(meta.savedAt) : Date.now();
            const uid = (typeof meta?.uid === 'string' && meta.uid) ? meta.uid : (runtime.mpState.uid || null);
            return {
                version: 2, savedAt, uid, inventory: { ...runtime.inventory },
                player: {
                    x: Math.round(runtime.mpState.scene === 'mine' ? runtime.player.x : (runtime.mpState.mineBackupPos?.x ?? (runtime.MAP_W / 2) * runtime.TILE_SIZE)),
                    y: Math.round(runtime.mpState.scene === 'mine' ? runtime.player.y : (runtime.mpState.mineBackupPos?.y ?? (runtime.MAP_H / 2 + 2) * runtime.TILE_SIZE)),
                    hp: Math.round(runtime.player.hp), maxHp: runtime.player.maxHp, pickaxeTier: runtime.player.pickaxeTier
                },
                torches: runtime.torches.map(t => ({ x: Math.round(t.x), y: Math.round(t.y), phase: Number(t.phase.toFixed(2)) })),
                arenaCenter: { ...runtime.arenaCenter }, mapW: runtime.MAP_W, mapH: runtime.MAP_H,
                mapData: runtime.map.map(r => r.join('')).join(''),
                tileSeedData: JSON.stringify(runtime.tileSeed.map(r => r.map(v => Math.min(99, Math.floor(v * 100))))),
                boss: runtime.boss ? { alive: true, x: Math.round(runtime.boss.x), y: Math.round(runtime.boss.y), hp: Math.round(runtime.boss.hp), maxHp: runtime.boss.maxHp, nextSpawnHpPct: runtime.boss.nextSpawnHpPct } : { alive: false }
            };
        },
        applySavePayload(data) {
            if (!data || !data.mapData || data.mapData.length !== runtime.MAP_W * runtime.MAP_H) return false;
            try {
                runtime.map = []; runtime.tileHP = []; runtime.tileSeed = [];
                const parsedSeed = data.tileSeedData ? JSON.parse(data.tileSeedData) : null;
                for (let y = 0; y < runtime.MAP_H; y++) {
                    runtime.map[y] = []; runtime.tileHP[y] = []; runtime.tileSeed[y] = [];
                    for (let x = 0; x < runtime.MAP_W; x++) {
                        const t = parseInt(data.mapData[y * runtime.MAP_W + x], 10), safeT = Number.isNaN(t) ? runtime.TILE.DIRT : t;
                        runtime.map[y][x] = safeT; runtime.tileHP[y][x] = runtime.TILE_DATA[safeT] ? runtime.TILE_DATA[safeT].hp : 45;
                        runtime.tileSeed[y][x] = (parsedSeed && parsedSeed[y] && typeof parsedSeed[y][x] === 'number') ? parsedSeed[y][x] / 100 : Math.random();
                    }
                }
                if (data.inventory) { runtime.inventory.dirt = data.inventory.dirt || 0; runtime.inventory.stone = data.inventory.stone || 0; runtime.inventory.ore = data.inventory.ore || 0; runtime.inventory.gel = data.inventory.gel || 0; runtime.inventory.torches = data.inventory.torches ?? 4; runtime.inventory.crowns = data.inventory.crowns || 0; }
                if (data.player) {
                    const sx = data.player.x ?? (runtime.MAP_W / 2) * runtime.TILE_SIZE, sy = data.player.y ?? (runtime.MAP_H / 2 + 2) * runtime.TILE_SIZE;
                    runtime.mpState.mineBackupPos = { x: sx, y: sy };
                    if (runtime.mpState.scene === 'mine') { runtime.player.x = sx; runtime.player.y = sy; runtime.camera.x = runtime.player.x; runtime.camera.y = runtime.player.y; }
                    runtime.player.maxHp = data.player.maxHp || 100; runtime.player.hp = Math.max(1, Math.min(runtime.player.maxHp, data.player.hp ?? runtime.player.maxHp));
                    runtime.player.pickaxeTier = runtime.PICKAXES[data.player.pickaxeTier] ? data.player.pickaxeTier : 'wood';
                    runtime.player.knockVx = 0; runtime.player.knockVy = 0; runtime.player.iFrames = 0;
                }
                runtime.torches = Array.isArray(data.torches) ? data.torches : [];
                if (data.arenaCenter) runtime.arenaCenter = { ...data.arenaCenter };
                runtime.particles = []; runtime.shockwaves = []; runtime.floatingDrops = []; runtime.slimes = [];
                runtime.boss = (data.boss && data.boss.alive) ? {
                    x: data.boss.x ?? (runtime.arenaCenter.x + 0.5) * runtime.TILE_SIZE, y: data.boss.y ?? (runtime.arenaCenter.y + 0.5) * runtime.TILE_SIZE,
                    hp: data.boss.hp ?? 500, maxHp: data.boss.maxHp ?? 500, nextSpawnHpPct: data.boss.nextSpawnHpPct ?? 90, radius: 28,
                    state: 'hop', stateTimer: 2.2, targetX: data.boss.x ?? (runtime.arenaCenter.x + 0.5) * runtime.TILE_SIZE, targetY: data.boss.y ?? (runtime.arenaCenter.y + 0.5) * runtime.TILE_SIZE,
                    startX: data.boss.x ?? (runtime.arenaCenter.x + 0.5) * runtime.TILE_SIZE, startY: data.boss.y ?? (runtime.arenaCenter.y + 0.5) * runtime.TILE_SIZE,
                    jumpProgress: 0, jumpHeight: 0, bouncePhase: 0, flashTimer: 0, knockVx: 0, knockVy: 0
                } : null;
                runtime.updateHUD(); return true;
            } catch (err) { console.error('Apply save error:', err); return false; }
        },
        showToast: runtime.showToast,
        enterTownFromAuth() {
            runtime.mainMenuEl.classList.add('hidden');
            runtime.switchScene('town');
        },
        setSaveStatus(text) { if (runtime.saveStatusEl) runtime.saveStatusEl.textContent = text; },
        updateTownOthers(data, myUid) {
            const now = Date.now();
            const staleAfterMs = 20000;
            let count = 0;
            const safeData = data || {};
            const activeIds = new Set();
            Object.keys(safeData).forEach(uid => {
                const p = safeData[uid];
                if (!p || typeof p.t !== 'number' || !Number.isFinite(p.t) || (now - p.t) > staleAfterMs) return;
                count++;
                activeIds.add(uid);
                if (uid === myUid) return;
                const safeX = Number.isFinite(Number(p.x)) ? Math.round(Number(p.x)) : 0;
                const safeY = Number.isFinite(Number(p.y)) ? Math.round(Number(p.y)) : 0;
                const safeName = String(p.name || 'Player').trim().slice(0, 16) || 'Player';
                const safeStatus = normalizeStatus(p.status);
                if (!runtime.mpState.others[uid]) runtime.mpState.others[uid] = { x: safeX, y: safeY, tx: safeX, ty: safeY, name: safeName, status: safeStatus, t: p.t };
                else {
                    runtime.mpState.others[uid].tx = safeX;
                    runtime.mpState.others[uid].ty = safeY;
                    runtime.mpState.others[uid].name = safeName;
                    runtime.mpState.others[uid].status = safeStatus;
                    runtime.mpState.others[uid].t = p.t;
                }
            });
            Object.keys(runtime.mpState.others).forEach(uid => {
                if (!activeIds.has(uid)) delete runtime.mpState.others[uid];
            });
            runtime.mpState.townOnlineCount = Math.max(1, count);
            if (runtime.mpState.scene === 'town') runtime.hudSceneBadge.textContent = `TOWN (Online: ${runtime.mpState.townOnlineCount})`;
        },
        getPlayerState() { return { x: runtime.player.x, y: runtime.player.y, name: runtime.mpState.name, scene: runtime.mpState.scene, status: normalizeStatus(runtime.mpState.status) }; },
        setPlayerName(newName) {
            const clean = String(newName || '').trim().slice(0, 16);
            if (!clean) return;
            runtime.mpState.name = clean;
            localStorage.setItem('ck_nickname', clean);
            if (runtime.mpState.scene === 'town' && window.syncMyTownPos) window.syncMyTownPos(runtime.player.x, runtime.player.y, clean, true);
        }
    };
}
