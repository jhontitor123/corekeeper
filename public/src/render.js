export function installRender(runtime) {
    runtime.resizeCanvas = function() {
        const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
        const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
        runtime.canvas.width = w; runtime.canvas.height = h; runtime.lightCanvas.width = w; runtime.lightCanvas.height = h;
    };

    runtime.townArt = new Image();
    runtime.townArtReady = false;
    runtime.townArt.onload = () => { runtime.townArtReady = true; };
    runtime.townArt.onerror = () => console.error('Town artwork failed to load:', runtime.townArt.src);
    runtime.townArt.src = new URL('../assets/town-scene.png', import.meta.url).href;

    const STATUS_STYLES = {
        Ready: { text: '#6ee7b7', border: 'rgba(52, 211, 153, 0.75)' },
        Mining: { text: '#fcd34d', border: 'rgba(251, 191, 36, 0.75)' },
        AFK: { text: '#cbd5e1', border: 'rgba(148, 163, 184, 0.65)' }
    };

    function drawStatusBadge(ctx, cx, y, status) {
        const style = STATUS_STYLES[status];
        if (!style) return;
        ctx.save();
        ctx.font = 'bold 8px Inter, sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(status).width;
        const bw = Math.ceil(tw + 10);
        const bh = 12;
        const bx = Math.round(cx - bw / 2);
        const by = Math.round(y - 9);
        ctx.fillStyle = 'rgba(14, 22, 28, 0.84)';
        ctx.strokeStyle = style.border;
        ctx.lineWidth = 1;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = style.text;
        ctx.fillText(status, cx, by + 9);
        ctx.restore();
    }

    runtime.drawTown = function(offsetX, offsetY) {
        const ctx = runtime.ctx;
        const townW = runtime.TOWN_WORLD_W || (runtime.TOWN_W * runtime.TILE_SIZE);
        const townH = runtime.TOWN_WORLD_H || (townW * 9 / 16);
        if (runtime.townArtReady) {
            ctx.drawImage(runtime.townArt, offsetX, offsetY, townW, townH);
        } else {
            ctx.fillStyle = '#211b17';
            ctx.fillRect(offsetX, offsetY, townW, townH);
        }

        // Subtle animated ring on the portal entrance matching the illustrated arch.
        if (runtime.TOWN_PORTAL) {
            const pulse = 0.55 + 0.35 * Math.sin(runtime.globalTime * 3.5);
            const px = runtime.TOWN_PORTAL.x + offsetX;
            const py = runtime.TOWN_PORTAL.y + offsetY;
            ctx.save();
            ctx.strokeStyle = `rgba(196, 132, 252, ${pulse.toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(px, py + 4, 24 + pulse * 3, 10 + pulse * 1.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        if (runtime.mpState.scene === 'town' && runtime.drawTownBuildings) {
            runtime.drawTownBuildings(offsetX, offsetY);
        }

        Object.values(runtime.mpState.others).forEach(op => {
            op.x += (op.tx - op.x) * 0.25; op.y += (op.ty - op.y) * 0.25;
            const ox = Math.floor(op.x + offsetX), oy = Math.floor(op.y + offsetY);
            ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(ox, oy + 10, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#46bed1'; ctx.fillRect(ox - 8, oy - 4, 16, 13);
            ctx.fillStyle = '#f3dca8'; ctx.fillRect(ox - 7, oy - 15, 14, 11);
            ctx.fillStyle = '#34261c'; ctx.fillRect(ox - 4, oy - 10, 2, 3); ctx.fillRect(ox + 2, oy - 10, 2, 3);
            const status = op.status || '';
            const nameY = status ? oy - 36 : oy - 26;
            ctx.font = 'bold 11px Inter, sans-serif'; ctx.textAlign = 'center';
            ctx.fillStyle = '#17130f'; ctx.fillText(op.name || 'Player', ox + 1, nameY + 1);
            ctx.fillStyle = '#fff0c8'; ctx.fillText(op.name || 'Player', ox, nameY);
            if (status) drawStatusBadge(ctx, ox, oy - 23, status);
        });
    };

    runtime.drawPlayerSprite = function(offsetX, offsetY) {
        if (runtime.player.iFrames > 0 && Math.floor(runtime.globalTime * 16) % 2 === 0) runtime.ctx.globalAlpha = 0.55;
        const pxp = Math.floor(runtime.player.x + offsetX), pyp = Math.floor(runtime.player.y + offsetY), bob = Math.abs(Math.sin(runtime.player.walkTime)) * 3;
        // Subtle pulsing buff auras around the player
        const miningBuff = (runtime.buffs?.miningBoost?.remainingSec || 0) > 0;
        const vitalityBuff = (runtime.buffs?.vitality?.remainingSec || 0) > 0;
        if (miningBuff || vitalityBuff) {
            const p = 0.5 + 0.5 * Math.sin(runtime.globalTime * 4.5);
            runtime.ctx.save();
            if (vitalityBuff) {
                runtime.ctx.strokeStyle = `rgba(52, 211, 153, ${(0.32 + p * 0.25).toFixed(2)})`;
                runtime.ctx.lineWidth = 2;
                runtime.ctx.beginPath();
                runtime.ctx.ellipse(pxp, pyp + 9, 17 + p * 2.5, 8 + p * 1.2, 0, 0, Math.PI * 2);
                runtime.ctx.stroke();
            }
            if (miningBuff) {
                runtime.ctx.strokeStyle = `rgba(251, 191, 36, ${(0.38 + p * 0.28).toFixed(2)})`;
                runtime.ctx.lineWidth = 1.8;
                runtime.ctx.beginPath();
                runtime.ctx.ellipse(pxp, pyp + 9, 14 + p * 2, 6.5 + p, 0, 0, Math.PI * 2);
                runtime.ctx.stroke();
            }
            runtime.ctx.restore();
        }
        runtime.ctx.fillStyle = 'rgba(35,24,16,.5)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(pxp,pyp+10,12,5,0,0,Math.PI*2); runtime.ctx.fill();
        runtime.ctx.fillStyle = '#5a3928'; runtime.ctx.fillRect(pxp-8,pyp-bob-4,16,14);
        runtime.ctx.fillStyle = '#c99a63'; runtime.ctx.fillRect(pxp-7,pyp-bob-15,14,11);
        runtime.ctx.fillStyle = '#38261c'; runtime.ctx.fillRect(pxp-4,pyp-bob-10,2,3); runtime.ctx.fillRect(pxp+2,pyp-bob-10,2,3);
        runtime.ctx.fillStyle = '#843b24'; runtime.ctx.beginPath(); runtime.ctx.arc(pxp,pyp-bob-16,10,Math.PI,Math.PI*2); runtime.ctx.fill();
        runtime.ctx.fillStyle = '#d29852'; runtime.ctx.fillRect(pxp-10,pyp-bob-17,20,3);
        if (runtime.mpState.scene === 'town') {
            const myStatus = runtime.mpState.status || '';
            const nameY = myStatus ? pyp - bob - 37 : pyp - bob - 27;
            runtime.ctx.font = 'bold 11px Inter, sans-serif'; runtime.ctx.textAlign = 'center';
            runtime.ctx.fillStyle = '#000'; runtime.ctx.fillText(runtime.mpState.name, pxp + 1, nameY + 1);
            runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillText(runtime.mpState.name, pxp, nameY);
            if (myStatus) drawStatusBadge(runtime.ctx, pxp, pyp - bob - 24, myStatus);
        }
        if (runtime.mpState.scene === 'mine' && (runtime.mouse.leftDown || runtime.touchMine.canvasActive || runtime.touchMine.buttonHeld) && (runtime.getActiveMiningTarget() || runtime.findAttackableEnemy())) {
            runtime.ctx.save(); runtime.ctx.translate(pxp + 8, pyp - bob); runtime.ctx.rotate(Math.sin(runtime.player.swingTime) * 0.8 + 0.5);
            runtime.ctx.fillStyle = '#92400e'; runtime.ctx.fillRect(0, -2, 14, 3);
            runtime.ctx.fillStyle = { wood: '#d6a27e', stone: '#cbd5e1', copper: '#f59e0b', gold: '#facc15', crystal: '#38bdf8' }[runtime.player.pickaxeTier] || '#d6a27e';
            runtime.ctx.fillRect(11, -7, 4, 12); runtime.ctx.restore();
        }
        runtime.ctx.globalAlpha = 1;
    };

    const minimapEl = document.getElementById('town-minimap');
    const minimapCanvas = document.getElementById('town-minimap-canvas');
    const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    const MINIMAP_MARKERS = [
        { key: 'portal',     code: 'P', color: '#c084fc', bg: '#2e1065' },
        { key: 'blacksmith', code: 'B', color: '#fbbf24', bg: '#451a03' },
        { key: 'guild',      code: 'G', color: '#67e8f9', bg: '#083344' },
        { key: 'inn',        code: 'I', color: '#6ee7b7', bg: '#064e3b' },
        { key: 'shop',       code: 'S', color: '#fde047', bg: '#422006' }
    ];

    function drawTownMinimap() {
        if (!minimapEl) return;
        const inTown = runtime.mpState.scene === 'town';
        minimapEl.classList.toggle('hidden', !inTown);
        if (!inTown || !minimapCtx || !minimapCanvas) return;

        const townW = runtime.TOWN_WORLD_W || (runtime.TOWN_W * runtime.TILE_SIZE);
        const townH = runtime.TOWN_WORLD_H || (townW * 9 / 16);
        const mw = minimapCanvas.width;
        const mh = minimapCanvas.height;
        const sx = mw / townW;
        const sy = mh / townH;

        minimapCtx.clearRect(0, 0, mw, mh);
        if (runtime.townArtReady) {
            minimapCtx.globalAlpha = 0.88;
            minimapCtx.drawImage(runtime.townArt, 0, 0, mw, mh);
            minimapCtx.globalAlpha = 1;
            minimapCtx.fillStyle = 'rgba(10, 18, 24, 0.28)';
            minimapCtx.fillRect(0, 0, mw, mh);
        } else {
            minimapCtx.fillStyle = '#182126';
            minimapCtx.fillRect(0, 0, mw, mh);
        }

        // Draw 5 landmark markers (Portal + 4 Town buildings)
        const buildings = runtime.TOWN_BUILDINGS || [];
        const points = {};
        if (runtime.TOWN_PORTAL) points.portal = runtime.TOWN_PORTAL;
        for (const b of buildings) points[b.id] = b;

        minimapCtx.font = 'bold 8px Inter, sans-serif';
        minimapCtx.textAlign = 'center';
        minimapCtx.textBaseline = 'middle';
        for (const m of MINIMAP_MARKERS) {
            const pt = points[m.key];
            if (!pt) continue;
            const mx = Math.max(7, Math.min(mw - 7, pt.x * sx));
            const my = Math.max(7, Math.min(mh - 7, pt.y * sy));
            minimapCtx.fillStyle = m.bg;
            minimapCtx.strokeStyle = m.color;
            minimapCtx.lineWidth = 1.4;
            minimapCtx.beginPath();
            minimapCtx.arc(mx, my, 5.5, 0, Math.PI * 2);
            minimapCtx.fill();
            minimapCtx.stroke();
            minimapCtx.fillStyle = m.color;
            minimapCtx.fillText(m.code, mx, my + 0.5);
        }

        // Other online players
        Object.values(runtime.mpState.others || {}).forEach(op => {
            const ox = Math.max(2, Math.min(mw - 2, op.x * sx));
            const oy = Math.max(2, Math.min(mh - 2, op.y * sy));
            minimapCtx.fillStyle = '#67e8f9';
            minimapCtx.beginPath();
            minimapCtx.arc(ox, oy, 2.2, 0, Math.PI * 2);
            minimapCtx.fill();
        });

        // Local player pulsing dot
        const px = Math.max(3, Math.min(mw - 3, runtime.player.x * sx));
        const py = Math.max(3, Math.min(mh - 3, runtime.player.y * sy));
        const pulse = 0.5 + 0.5 * Math.sin(runtime.globalTime * 5.2);
        minimapCtx.strokeStyle = `rgba(254, 240, 138, ${(0.45 + pulse * 0.4).toFixed(2)})`;
        minimapCtx.lineWidth = 1.5;
        minimapCtx.beginPath();
        minimapCtx.arc(px, py, 4.2 + pulse * 1.4, 0, Math.PI * 2);
        minimapCtx.stroke();
        minimapCtx.fillStyle = '#fef08a';
        minimapCtx.beginPath();
        minimapCtx.arc(px, py, 2.5, 0, Math.PI * 2);
        minimapCtx.fill();
    }

    runtime.draw = function() {
        try {
            const w = runtime.canvas.width, h = runtime.canvas.height;
            if (runtime.mpState.scene === 'town' || runtime.mpState.scene === 'menu') {
                const townW = runtime.TOWN_WORLD_W || (runtime.TOWN_W * runtime.TILE_SIZE);
                const townH = runtime.TOWN_WORLD_H || (townW * 9 / 16);
                const townScale = Math.max(w / townW, h / townH);
                const viewW = w / townScale;
                const viewH = h / townScale;
                const camX = Math.max(viewW / 2, Math.min(townW - viewW / 2, runtime.camera.x));
                const camY = Math.max(viewH / 2, Math.min(townH - viewH / 2, runtime.camera.y));

                runtime.ctx.fillStyle = '#211b17';
                runtime.ctx.fillRect(0, 0, w, h);
                runtime.ctx.save();
                runtime.ctx.translate(w / 2, h / 2);
                runtime.ctx.scale(townScale, townScale);
                runtime.ctx.translate(-camX, -camY);
                runtime.drawTown(0, 0);
                if (runtime.mpState.scene === 'town') runtime.drawPlayerSprite(0, 0);
                runtime.ctx.restore();
                drawTownMinimap();
                return;
            }
            if (minimapEl && !minimapEl.classList.contains('hidden')) minimapEl.classList.add('hidden');

            const offsetX = Math.floor(w / 2 - runtime.camera.x + (Math.random() - 0.5) * runtime.camera.shake);
            const offsetY = Math.floor(h / 2 - runtime.camera.y + (Math.random() - 0.5) * runtime.camera.shake);
            runtime.ctx.fillStyle = '#120d0a'; runtime.ctx.fillRect(0, 0, runtime.canvas.width, runtime.canvas.height);
            const startX = Math.max(0, Math.floor(-offsetX / runtime.TILE_SIZE) - 1), endX = Math.min(runtime.MAP_W - 1, Math.ceil((runtime.canvas.width - offsetX) / runtime.TILE_SIZE) + 1);
            const startY = Math.max(0, Math.floor(-offsetY / runtime.TILE_SIZE) - 1), endY = Math.min(runtime.MAP_H - 1, Math.ceil((runtime.canvas.height - offsetY) / runtime.TILE_SIZE) + 1);

            for (let y = startY; y <= endY; y++) {
                for (let x = startX; x <= endX; x++) {
                    const t = runtime.map[y][x], d = runtime.TILE_DATA[t], px = x * runtime.TILE_SIZE + offsetX, py = y * runtime.TILE_SIZE + offsetY;
                    if (t === runtime.TILE.FLOOR) { runtime.ctx.fillStyle = (x + y) % 2 === 0 ? '#3a2c22' : '#35281f'; runtime.ctx.fillRect(px, py, runtime.TILE_SIZE, runtime.TILE_SIZE); if (runtime.tileSeed[y][x] > 0.85) { runtime.ctx.fillStyle = '#4a382b'; runtime.ctx.fillRect(px + 12, py + 16, 4, 4); } }
                    else if (t === runtime.TILE.CLAY_FLOOR) {
                        runtime.ctx.fillStyle = (x + y) % 2 === 0 ? '#5c3128' : '#532c24'; runtime.ctx.fillRect(px, py, runtime.TILE_SIZE, runtime.TILE_SIZE);
                        if (Math.hypot(x - runtime.arenaCenter.x, y - runtime.arenaCenter.y) < 5.2 && runtime.tileSeed[y][x] > 0.72) { runtime.ctx.fillStyle = 'rgba(16, 185, 129, 0.35)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(px + 20, py + 22, 12, 7, 0, 0, Math.PI * 2); runtime.ctx.fill(); }
                        else if (runtime.tileSeed[y][x] > 0.86) { runtime.ctx.fillStyle = '#753f34'; runtime.ctx.fillRect(px + 14, py + 12, 5, 4); }
                    } else if (t === runtime.TILE.CORE) {
                        runtime.ctx.fillStyle = '#0e7490'; runtime.ctx.fillRect(px, py, runtime.TILE_SIZE, runtime.TILE_SIZE);
                        const pulse = Math.sin(runtime.globalTime * 3.5) * 3;
                        runtime.ctx.fillStyle = '#22d3ee'; runtime.ctx.fillRect(px + 8 - pulse * 0.3, py + 8 - pulse * 0.3, 24 + pulse * 0.6, 24 + pulse * 0.6);
                        runtime.ctx.fillStyle = '#cffafe'; runtime.ctx.fillRect(px + 14, py + 14, 12, 12);
                    } else {
                        runtime.ctx.fillStyle = d.frontColor; runtime.ctx.fillRect(px, py, runtime.TILE_SIZE, runtime.TILE_SIZE);
                        runtime.ctx.fillStyle = d.topColor; runtime.ctx.fillRect(px, py, runtime.TILE_SIZE, runtime.TILE_SIZE - 8);
                        if (d.oreColor) { runtime.ctx.fillStyle = d.oreColor; runtime.ctx.fillRect(px + 8, py + 8, 8, 8); runtime.ctx.fillRect(px + 22, py + 16, 7, 7); runtime.ctx.fillRect(px + 14, py + 20, 5, 5); }
                        const ratio = runtime.tileHP[y][x] / d.hp;
                        if (ratio < 0.98) {
                            runtime.ctx.strokeStyle = 'rgba(0,0,0,0.7)'; runtime.ctx.lineWidth = 2; runtime.ctx.beginPath(); runtime.ctx.moveTo(px + 8, py + 6); runtime.ctx.lineTo(px + 20, py + 18);
                            if (ratio < 0.6) runtime.ctx.lineTo(px + 32, py + 12); if (ratio < 0.35) { runtime.ctx.moveTo(px + 20, py + 18); runtime.ctx.lineTo(px + 12, py + 32); } runtime.ctx.stroke();
                        }
                    }
                }
            }

            const target = runtime.getActiveMiningTarget();
            if (target) {
                const pTier = runtime.PICKAXES[runtime.player.pickaxeTier]?.tier ?? 0, tTier = runtime.TILE_DATA[runtime.map[target.y][target.x]]?.tier ?? 0;
                runtime.ctx.strokeStyle = tTier > pTier + 1 ? 'rgba(248, 113, 113, 0.9)' : (tTier === pTier + 1 ? 'rgba(251, 146, 60, 0.9)' : 'rgba(251, 191, 36, 0.85)');
                runtime.ctx.lineWidth = 2; runtime.ctx.strokeRect(target.x * runtime.TILE_SIZE + offsetX + 1, target.y * runtime.TILE_SIZE + offsetY + 1, runtime.TILE_SIZE - 2, runtime.TILE_SIZE - 2);
            }

            if (runtime.boss && (runtime.boss.state === 'telegraph' || runtime.boss.state === 'jump')) {
                const tx = runtime.boss.targetX + offsetX, ty = runtime.boss.targetY + offsetY, pulse = 0.75 + Math.sin(runtime.globalTime * 18) * 0.25;
                runtime.ctx.fillStyle = `rgba(244, 63, 94, ${0.18 * pulse})`; runtime.ctx.beginPath(); runtime.ctx.arc(tx, ty, 98, 0, Math.PI * 2); runtime.ctx.fill();
                // Inner countdown fill/ring for clearer slam timing without changing hitbox.
                const progress = runtime.boss.state === 'telegraph'
                    ? Math.max(0, Math.min(1, 1 - runtime.boss.stateTimer / 1.0))
                    : Math.max(0, Math.min(1, runtime.boss.jumpProgress || 0));
                if (runtime.boss.state === 'telegraph') {
                    runtime.ctx.fillStyle = `rgba(251, 113, 133, ${(0.08 + progress * 0.16).toFixed(2)})`;
                    runtime.ctx.beginPath(); runtime.ctx.arc(tx, ty, 12 + progress * 86, 0, Math.PI * 2); runtime.ctx.fill();
                } else {
                    const ringR = Math.max(14, 98 * (1 - progress * 0.78));
                    runtime.ctx.strokeStyle = `rgba(253, 224, 71, ${(0.45 + progress * 0.45).toFixed(2)})`;
                    runtime.ctx.lineWidth = 2.5;
                    runtime.ctx.beginPath(); runtime.ctx.arc(tx, ty, ringR, 0, Math.PI * 2); runtime.ctx.stroke();
                }
                runtime.ctx.strokeStyle = `rgba(251, 113, 133, ${0.9 * pulse})`; runtime.ctx.lineWidth = 3; runtime.ctx.setLineDash([8, 6]); runtime.ctx.beginPath(); runtime.ctx.arc(tx, ty, 98, 0, Math.PI * 2); runtime.ctx.stroke(); runtime.ctx.setLineDash([]);
            }

            for (const sw of runtime.shockwaves) { runtime.ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, sw.life / sw.maxLife)})`; runtime.ctx.lineWidth = 6 * (sw.life / sw.maxLife); runtime.ctx.beginPath(); runtime.ctx.arc(sw.x + offsetX, sw.y + offsetY, sw.r, 0, Math.PI * 2); runtime.ctx.stroke(); }
            for (const t of runtime.torches) {
                const tx = Math.floor(t.x + offsetX), ty = Math.floor(t.y + offsetY), f = Math.sin(runtime.globalTime * 12 + t.phase) * 1.5;
                runtime.ctx.fillStyle = '#78350f'; runtime.ctx.fillRect(tx - 3, ty - 4, 6, 12);
                runtime.ctx.fillStyle = '#fb923c'; runtime.ctx.fillRect(tx - 4, ty - 11 + f * 0.5, 8, 8);
                runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillRect(tx - 2, ty - 9 + f * 0.5, 4, 4);
            }
            for (const s of runtime.slimes) {
                const sxp = Math.floor(s.x + offsetX), syp = Math.floor(s.y + offsetY), sq = Math.sin(s.bouncePhase) * 2.5;
                const w = (s.isBossMinion ? 18 : 22) + sq, h = (s.isBossMinion ? 13 : 16) - sq * 0.7;
                runtime.ctx.fillStyle = 'rgba(0,0,0,0.35)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(sxp, syp + 8, s.isBossMinion ? 10 : 12, 5, 0, 0, Math.PI * 2); runtime.ctx.fill();
                if (s.flashTimer > 0) {
                    const fa = Math.min(1, s.flashTimer / 0.14);
                    runtime.ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * fa).toFixed(2)})`;
                    runtime.ctx.lineWidth = 2;
                    runtime.ctx.beginPath(); runtime.ctx.ellipse(sxp, syp + 1, w * 0.62, h * 0.62, 0, 0, Math.PI * 2); runtime.ctx.stroke();
                }
                runtime.ctx.fillStyle = s.flashTimer > 0 ? '#ffffff' : (s.isBossMinion ? '#34d399' : '#10b981'); runtime.ctx.fillRect(sxp - w / 2, syp + 6 - h, w, h);
                runtime.ctx.fillStyle = s.flashTimer > 0 ? '#fef9c3' : (s.isBossMinion ? '#a7f3d0' : '#34d399'); runtime.ctx.fillRect(sxp - w / 2 + 2, syp + 6 - h - 2, w - 4, 4);
                if (s.isBossMinion && s.flashTimer <= 0) { runtime.ctx.fillStyle = '#facc15'; runtime.ctx.fillRect(sxp - 4, syp + 6 - h - 6, 8, 4); runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillRect(sxp - 1, syp + 6 - h - 8, 2, 2); }
                if (s.flashTimer <= 0) { runtime.ctx.fillStyle = '#064e3b'; runtime.ctx.fillRect(sxp - 4, syp - 2, 3, 4); runtime.ctx.fillRect(sxp + 2, syp - 2, 3, 4); }
                if (s.hp < s.maxHp) { runtime.ctx.fillStyle = '#1c1917'; runtime.ctx.fillRect(sxp - 12, syp - h - 10, 24, 4); runtime.ctx.fillStyle = '#f43f5e'; runtime.ctx.fillRect(sxp - 11, syp - h - 9, 22 * Math.max(0, s.hp / s.maxHp), 2); }
            }
            if (runtime.boss) {
                const bx = Math.floor(runtime.boss.x + offsetX), byGround = Math.floor(runtime.boss.y + offsetY), by = byGround - Math.floor(runtime.boss.jumpHeight);
                const isTelegraph = runtime.boss.state === 'telegraph';
                const isEnraged = runtime.boss.maxHp > 0 && (runtime.boss.hp / runtime.boss.maxHp) <= 0.45;
                const sq = isTelegraph ? 10 + Math.sin(runtime.globalTime * 28) * 2.5 : Math.sin(runtime.boss.bouncePhase) * 5, w = 56 + sq, h = 42 - sq * 0.6;
                const shadowAlpha = isTelegraph ? 0.62 : 0.45;
                runtime.ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`; runtime.ctx.beginPath(); runtime.ctx.ellipse(bx, byGround + 16, Math.max(16, (isTelegraph ? 34 : 30) - runtime.boss.jumpHeight * 0.16), isTelegraph ? 13 : 11, 0, 0, Math.PI * 2); runtime.ctx.fill();
                if (isEnraged && runtime.boss.flashTimer <= 0) {
                    const ep = 0.5 + 0.5 * Math.sin(runtime.globalTime * 9);
                    runtime.ctx.save();
                    runtime.ctx.strokeStyle = `rgba(244, 63, 94, ${(0.35 + ep * 0.35).toFixed(2)})`;
                    runtime.ctx.lineWidth = 3;
                    runtime.ctx.beginPath(); runtime.ctx.ellipse(bx, byGround + 16, 36 + ep * 4, 15 + ep * 2, 0, 0, Math.PI * 2); runtime.ctx.stroke();
                    runtime.ctx.restore();
                }
                if (runtime.boss.flashTimer > 0) {
                    const ba = Math.min(1, runtime.boss.flashTimer / 0.14);
                    runtime.ctx.strokeStyle = `rgba(255, 255, 255, ${(0.65 * ba).toFixed(2)})`;
                    runtime.ctx.lineWidth = 3;
                    runtime.ctx.beginPath(); runtime.ctx.ellipse(bx, by - 4, w * 0.6, h * 0.65, 0, 0, Math.PI * 2); runtime.ctx.stroke();
                }
                const bodyBase = runtime.boss.flashTimer > 0 ? '#ffffff' : (isEnraged ? '#047857' : '#059669');
                const bodyTop = runtime.boss.flashTimer > 0 ? '#fef9c3' : (isEnraged ? '#059669' : '#10b981');
                const bodyShine = runtime.boss.flashTimer > 0 ? '#ffffff' : (isEnraged ? '#fda4af' : '#6ee7b7');
                runtime.ctx.fillStyle = bodyBase; runtime.ctx.fillRect(bx - w / 2, by + 16 - h, w, h);
                runtime.ctx.fillStyle = bodyTop; runtime.ctx.fillRect(bx - w / 2 + 4, by + 16 - h - 5, w - 8, h - 6);
                runtime.ctx.fillStyle = bodyShine; runtime.ctx.fillRect(bx - w / 2 + 8, by + 16 - h - 3, 14, 6);
                if (runtime.boss.flashTimer <= 0) {
                    runtime.ctx.fillStyle = isEnraged ? '#fecdd3' : '#fef08a'; runtime.ctx.fillRect(bx - 13, by - 4, 8, 9); runtime.ctx.fillRect(bx + 5, by - 4, 8, 9);
                    runtime.ctx.fillStyle = isEnraged ? '#e11d48' : '#f43f5e'; runtime.ctx.fillRect(bx - 11, by - 1, 4, 4); runtime.ctx.fillRect(bx + 7, by - 1, 4, 4);
                }
                const crownY = by + 16 - h - 18;
                runtime.ctx.fillStyle = '#eab308'; runtime.ctx.fillRect(bx - 16, crownY + 8, 32, 8); runtime.ctx.fillRect(bx - 16, crownY, 7, 10); runtime.ctx.fillRect(bx - 4, crownY - 3, 8, 13); runtime.ctx.fillRect(bx + 9, crownY, 7, 10);
                runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillRect(bx - 2, crownY + 3, 4, 4); runtime.ctx.fillStyle = '#f43f5e'; runtime.ctx.fillRect(bx - 13, crownY + 10, 4, 4); runtime.ctx.fillRect(bx + 9, crownY + 10, 4, 4);
                if (runtime.hasBossMinionsAlive()) {
                    const sp = 0.75 + Math.sin(runtime.globalTime * 10) * 0.25;
                    runtime.ctx.save(); runtime.ctx.strokeStyle = `rgba(34, 211, 238, ${sp})`; runtime.ctx.fillStyle = `rgba(52, 211, 153, ${0.14 * sp})`; runtime.ctx.lineWidth = 4;
                    runtime.ctx.beginPath(); runtime.ctx.arc(bx, by - 4, 44 + Math.sin(runtime.globalTime * 6) * 2, 0, Math.PI * 2); runtime.ctx.fill(); runtime.ctx.stroke(); runtime.ctx.restore();
                }
            }

            runtime.drawPlayerSprite(offsetX, offsetY);
            for (const p of runtime.particles) { runtime.ctx.globalAlpha = Math.max(0, p.life / p.maxLife); runtime.ctx.fillStyle = p.color; runtime.ctx.fillRect(p.x + offsetX - p.size / 2, p.y + offsetY - p.size / 2, p.size, p.size); }
            runtime.ctx.globalAlpha = 1;

            runtime.lightCtx.globalCompositeOperation = 'source-over'; runtime.lightCtx.clearRect(0, 0, runtime.lightCanvas.width, runtime.lightCanvas.height);
            runtime.lightCtx.fillStyle = 'rgba(12, 8, 6, 0.42)'; runtime.lightCtx.fillRect(0, 0, runtime.lightCanvas.width, runtime.lightCanvas.height);
            runtime.lightCtx.globalCompositeOperation = 'destination-out';
            const punchLight = (wx, wy, r) => {
                const lx = wx + offsetX, ly = wy + offsetY, g = runtime.lightCtx.createRadialGradient(lx, ly, r * 0.1, lx, ly, r);
                g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                runtime.lightCtx.fillStyle = g; runtime.lightCtx.beginPath(); runtime.lightCtx.arc(lx, ly, r, 0, Math.PI * 2); runtime.lightCtx.fill();
            };
            punchLight(runtime.player.x, runtime.player.y, 260 + Math.sin(runtime.globalTime * 4) * 8);
            punchLight((Math.floor(runtime.MAP_W / 2) + 0.5) * runtime.TILE_SIZE, (Math.floor(runtime.MAP_H / 2) + 0.5) * runtime.TILE_SIZE, 300);
            for (const t of runtime.torches) punchLight(t.x, t.y, 200 + Math.sin(runtime.globalTime * 10 + t.phase) * 8);
            if (runtime.boss) punchLight(runtime.boss.x, runtime.boss.y, 210);
            runtime.ctx.drawImage(runtime.lightCanvas, 0, 0);

            runtime.ctx.font = 'bold 12px Inter, sans-serif'; runtime.ctx.textAlign = 'center';
            for (const f of runtime.floatingDrops) { runtime.ctx.globalAlpha = Math.max(0, f.life / f.maxLife); runtime.ctx.fillStyle = '#000'; runtime.ctx.fillText(f.text, f.x + offsetX + 1, f.y + offsetY + 1); runtime.ctx.fillStyle = f.color; runtime.ctx.fillText(f.text, f.x + offsetX, f.y + offsetY); }
            runtime.ctx.globalAlpha = 1;
        } catch (err) { console.error('Draw error:', err); }

    };

    runtime.gameLoop = function(ts) {

        if (runtime.canvas.width <= 0 || runtime.canvas.height <= 0) runtime.resizeCanvas();
        const dt = Math.min(0.05, (ts - runtime.lastTime) / 1000 || 0); runtime.lastTime = ts;
        runtime.update(dt); runtime.draw(); requestAnimationFrame(runtime.gameLoop);

    };

    window.addEventListener('resize', runtime.resizeCanvas);
}
