export function installRender(runtime) {
    runtime.resizeCanvas = function() {

        const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
        const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
        runtime.canvas.width = w; runtime.canvas.height = h; runtime.lightCanvas.width = w; runtime.lightCanvas.height = h;

    };

    runtime.drawTown = function(offsetX, offsetY) {

        const ctx = runtime.ctx, T = runtime.TILE_SIZE;
        ctx.fillStyle = '#211b17'; ctx.fillRect(0, 0, runtime.canvas.width, runtime.canvas.height);
        // Deep cave backdrop, with warm mineral strata and cool crystal seams.
        for (let i = 0; i < 26; i++) {
            const x = ((i * 173) % 997) / 997 * runtime.canvas.width;
            const y = ((i * 97) % 613) / 613 * runtime.canvas.height;
            ctx.fillStyle = i % 3 ? 'rgba(78,61,49,.42)' : 'rgba(26,91,112,.38)';
            ctx.beginPath(); ctx.ellipse(x, y, 95 + i % 4 * 18, 42 + i % 3 * 12, i * .2, 0, Math.PI * 2); ctx.fill();
        }
        for (let y = 0; y < runtime.TOWN_H; y++) {
            for (let x = 0; x < runtime.TOWN_W; x++) {
                const px = x * T + offsetX, py = y * T + offsetY;
                const isBorder = x === 0 || y === 0 || x === runtime.TOWN_W - 1 || y === runtime.TOWN_H - 1;
                const isPlaza = Math.abs(x - runtime.TOWN_W / 2) <= 4 && Math.abs(y - runtime.TOWN_H / 2) <= 4;
                const isRoad = Math.abs(x - runtime.PORTAL_TILE.x) <= 1 && y >= runtime.PORTAL_TILE.y && y <= runtime.TOWN_H / 2;
                ctx.fillStyle = isBorder ? '#554536' : isPlaza ? ((x+y)%2 ? '#77776d' : '#666b64') : isRoad ? '#a58b5e' : ((x+y)%2 ? '#826b43' : '#76613e');
                ctx.fillRect(px, py, T, T);
                ctx.strokeStyle = isPlaza ? 'rgba(36,40,38,.35)' : 'rgba(32,24,18,.28)'; ctx.lineWidth = 1;
                ctx.strokeRect(px + 1, py + 1, T - 2, T - 2);
                if (!isPlaza && !isRoad && !isBorder && (x * 7 + y * 11) % 9 === 0) {
                    ctx.fillStyle = 'rgba(38,31,24,.45)'; ctx.beginPath(); ctx.ellipse(px+T*.35,py+T*.7,5,2, -.3,0,Math.PI*2);ctx.fill();
                }
            }
        }

        // Four water channels frame the central stone island and bridges.
        ctx.fillStyle = '#164c5a';
        ctx.fillRect(offsetX + T*8, offsetY + T*3, T*8, T*2);
        ctx.fillRect(offsetX + T*8, offsetY + T*19, T*8, T*2);
        ctx.fillRect(offsetX + T*3, offsetY + T*8, T*2, T*8);
        ctx.fillRect(offsetX + T*19, offsetY + T*8, T*2, T*8);
        for (let i=0;i<34;i++) { const x=offsetX+((i*83)% (T*24)), y=offsetY+((i*47)%(T*24)); ctx.fillStyle='rgba(100,220,222,.26)';ctx.fillRect(x,y,8+(i%3)*4,2); }
        const bridge=(tx,ty,horiz=true)=>{const x=offsetX+tx*T,y=offsetY+ty*T;ctx.fillStyle='#473321';ctx.fillRect(x,y,T*(horiz?2:1),T*(horiz?1:2));for(let k=0;k<5;k++){ctx.fillStyle=k%2?'#b28a54':'#c39a61';ctx.fillRect(x+(horiz?k*T*.38:5),y+(horiz?5:k*T*.38),horiz?T*.34:T-10,horiz?T-10:T*.34);}ctx.strokeStyle='#392719';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(horiz?T*2:0),y+(horiz?0:T*2));ctx.stroke();};
        bridge(5,10); bridge(17,10); bridge(10,5,false); bridge(10,17,false);

        const cx = (runtime.TOWN_W / 2) * runtime.TILE_SIZE + offsetX, cy = (runtime.TOWN_H / 2) * runtime.TILE_SIZE + offsetY;
        ctx.fillStyle = 'rgba(12,25,29,.45)'; ctx.beginPath();ctx.ellipse(cx,cy+16,104,38,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle = '#58645d'; ctx.beginPath(); ctx.arc(cx, cy, 100, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle='#a5a08a';ctx.lineWidth=7;ctx.beginPath();ctx.arc(cx,cy,94,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle='rgba(93,220,235,.75)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx,cy,77,0,Math.PI*2);ctx.stroke();
        for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.save();ctx.translate(cx+Math.cos(a)*80,cy+Math.sin(a)*80);ctx.rotate(a);ctx.fillStyle='#6be7f5';ctx.fillRect(-6,-3,12,6);ctx.restore();}
        const coreGlow=ctx.createRadialGradient(cx,cy,5,cx,cy,74);coreGlow.addColorStop(0,'rgba(123,244,255,.85)');coreGlow.addColorStop(1,'rgba(26,163,202,0)');ctx.fillStyle=coreGlow;ctx.beginPath();ctx.arc(cx,cy,74,0,Math.PI*2);ctx.fill();
        ctx.fillStyle = '#145f73'; ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4de1f0'; ctx.beginPath(); ctx.arc(cx, cy, 22 + Math.sin(runtime.globalTime * 3) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d9ffff'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();

        const drawBuilding = (tx, ty, wT, hT, roof, trim, wall, door, sign) => {
            const bx = tx * runtime.TILE_SIZE + offsetX, by = ty * runtime.TILE_SIZE + offsetY, bw = wT * runtime.TILE_SIZE, bh = hT * runtime.TILE_SIZE;
            ctx.fillStyle = 'rgba(0,0,0,0.48)'; ctx.fillRect(bx + 8, by + 14, bw, bh);
            ctx.fillStyle = wall; ctx.fillRect(bx + 2, by + Math.floor(bh * 0.42), bw - 4, Math.floor(bh * 0.58));
            ctx.fillStyle = '#3b2a1b';ctx.fillRect(bx-8,by+bh*.36,bw+16,bh*.12);
            ctx.fillStyle = roof; ctx.beginPath();ctx.moveTo(bx-8,by+bh*.42);ctx.lineTo(bx+bw*.5,by-18);ctx.lineTo(bx+bw+8,by+bh*.42);ctx.closePath();ctx.fill();
            ctx.strokeStyle='#d2a66c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(bx-4,by+bh*.4);ctx.lineTo(bx+bw*.5,by-14);ctx.lineTo(bx+bw+4,by+bh*.4);ctx.stroke();
            ctx.strokeStyle='rgba(54,34,21,.55)';ctx.lineWidth=2;for(let ry=by+8;ry<by+bh*.36;ry+=11){ctx.beginPath();ctx.moveTo(bx,ry);ctx.lineTo(bx+bw,ry);ctx.stroke();}
            const dw = 20, dh = 26, dx = bx + bw / 2 - dw / 2, dy = by + bh - dh;
            runtime.ctx.fillStyle = '#1e140e'; runtime.ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
            runtime.ctx.fillStyle = door; runtime.ctx.fillRect(dx, dy, dw, dh);
            runtime.ctx.fillStyle = '#fbbf24'; runtime.ctx.fillRect(dx + dw - 6, dy + 12, 3, 3);
            runtime.ctx.fillStyle = '#fde68a'; runtime.ctx.fillRect(bx + 14, by + Math.floor(bh * 0.58), 16, 14); runtime.ctx.fillRect(bx + bw - 30, by + Math.floor(bh * 0.58), 16, 14);
            runtime.ctx.fillStyle = 'rgba(0,0,0,0.3)'; runtime.ctx.fillRect(bx + 21, by + Math.floor(bh * 0.58), 2, 14); runtime.ctx.fillRect(bx + bw - 23, by + Math.floor(bh * 0.58), 2, 14);
            if (sign) { ctx.fillStyle='#4b351f';ctx.fillRect(bx+bw*.18,by+bh*.47,bw*.64,17);ctx.strokeStyle='#d8b678';ctx.strokeRect(bx+bw*.18,by+bh*.47,bw*.64,17);ctx.font = 'bold 10px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f8e5b8'; ctx.fillText(sign, bx + bw / 2, by+bh*.47+12); }
        };
        const drawLantern = (tx, ty) => {
            const lx = tx * runtime.TILE_SIZE + offsetX + runtime.TILE_SIZE / 2, ly = ty * runtime.TILE_SIZE + offsetY + runtime.TILE_SIZE / 2;
            runtime.ctx.fillStyle = '#475569'; runtime.ctx.fillRect(lx - 2, ly - 10, 4, 22);
            runtime.ctx.fillStyle = '#fb923c'; runtime.ctx.beginPath(); runtime.ctx.arc(lx, ly - 12, 5, 0, Math.PI * 2); runtime.ctx.fill();
            runtime.ctx.fillStyle = 'rgba(251, 146, 60, 0.22)'; runtime.ctx.beginPath(); runtime.ctx.arc(lx, ly - 12, 22 + Math.sin(runtime.globalTime * 5 + tx) * 3, 0, Math.PI * 2); runtime.ctx.fill();
        };
        const drawTree = (tx, ty) => {
            const rx = tx * runtime.TILE_SIZE + offsetX + runtime.TILE_SIZE / 2, ry = ty * runtime.TILE_SIZE + offsetY + runtime.TILE_SIZE / 2;
            runtime.ctx.fillStyle = 'rgba(0,0,0,0.35)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(rx, ry + 14, 16, 7, 0, 0, Math.PI * 2); runtime.ctx.fill();
            runtime.ctx.fillStyle = '#5c3a21'; runtime.ctx.fillRect(rx - 5, ry, 10, 14);
            runtime.ctx.fillStyle = '#15803d'; runtime.ctx.beginPath(); runtime.ctx.arc(rx, ry - 8, 18, 0, Math.PI * 2); runtime.ctx.fill();
            runtime.ctx.fillStyle = '#22c55e'; runtime.ctx.beginPath(); runtime.ctx.arc(rx - 5, ry - 13, 10, 0, Math.PI * 2); runtime.ctx.fill();
        };

        drawBuilding(2, 5, 4, 3, '#a64d2e', '#d38a4a', '#9a805c', '#432a1d', 'BLACKSMITH');
        drawBuilding(17, 4, 4, 3, '#4f514c', '#9c8d6d', '#988568', '#432a1d', 'MINER GUILD');
        drawBuilding(1, 15, 4, 3, '#87432d', '#c47a48', '#ab916b', '#432a1d', 'INN & REST');
        drawBuilding(18, 14, 4, 3, '#a04e2f', '#dc9c54', '#a88e64', '#432a1d', 'SUPPLY SHOP');
        // Timber fences, stairs, crates and barrels make the square feel inhabited.
        for(const [x,y] of [[2,9],[3,9],[4,9],[18,9],[19,9],[20,9],[2,13],[3,13],[18,13],[19,13],[20,13]]){const fx=offsetX+x*T,fy=offsetY+y*T;ctx.fillStyle='#593a25';ctx.fillRect(fx,fy,4,20);ctx.fillRect(fx+22,fy,4,20);ctx.fillStyle='#bd925b';ctx.fillRect(fx,fy+5,26,4);ctx.fillRect(fx,fy+13,26,4);}
        for(const [x,y] of [[6,6],[16,6],[6,16],[16,16]]){const sx=offsetX+x*T,sy=offsetY+y*T;ctx.fillStyle='#746d60';for(let n=0;n<4;n++)ctx.fillRect(sx+n*8,sy+n*7,T-n*10,7);}
        for(const [x,y] of [[5,7],[16,8],[5,17],[17,16],[20,18]]){const bx=offsetX+x*T,by=offsetY+y*T;ctx.fillStyle='#714829';ctx.fillRect(bx+5,by+8,24,24);ctx.strokeStyle='#c39254';ctx.strokeRect(bx+5,by+8,24,24);ctx.fillStyle='#9a6a39';ctx.fillRect(bx+8,by+11,18,18);ctx.strokeStyle='#5a3c26';ctx.beginPath();ctx.moveTo(bx+9,by+12);ctx.lineTo(bx+25,by+27);ctx.moveTo(bx+25,by+12);ctx.lineTo(bx+9,by+27);ctx.stroke();}
        drawLantern(9, 7); drawLantern(15, 7); drawLantern(9, 15); drawLantern(15, 15);
        drawTree(2, 2); drawTree(6, 2); drawTree(18, 2); drawTree(21, 2); drawTree(2, 11); drawTree(21, 11); drawTree(2, 20); drawTree(10, 21); drawTree(14, 21); drawTree(21, 20);

        const cxC = 7.4 * runtime.TILE_SIZE + offsetX, cyC = 7.2 * runtime.TILE_SIZE + offsetY;
        runtime.ctx.fillStyle = '#78350f'; runtime.ctx.fillRect(cxC, cyC, 18, 16);
        runtime.ctx.fillStyle = '#f59e0b'; runtime.ctx.fillRect(cxC + 3, cyC + 3, 5, 5);
        runtime.ctx.fillStyle = '#38bdf8'; runtime.ctx.fillRect(cxC + 10, cyC + 4, 5, 5);

        const porX = (runtime.PORTAL_TILE.x + 0.5) * runtime.TILE_SIZE + offsetX, porY = (runtime.PORTAL_TILE.y + 0.5) * runtime.TILE_SIZE + offsetY;
        const pGlow = 0.75 + Math.sin(runtime.globalTime * 6) * 0.25;
        runtime.ctx.fillStyle = `rgba(168, 85, 247, ${0.28 * pGlow})`; runtime.ctx.beginPath(); runtime.ctx.arc(porX, porY, 34, 0, Math.PI * 2); runtime.ctx.fill();
        runtime.ctx.fillStyle = `rgba(192, 132, 252, ${0.9 * pGlow})`; runtime.ctx.beginPath(); runtime.ctx.arc(porX, porY, 20 + Math.sin(runtime.globalTime * 8) * 2, 0, Math.PI * 2); runtime.ctx.fill();
        runtime.ctx.fillStyle = '#faf5ff'; runtime.ctx.beginPath(); runtime.ctx.arc(porX, porY, 9, 0, Math.PI * 2); runtime.ctx.fill();
        runtime.ctx.font = 'bold 11px Inter, sans-serif'; runtime.ctx.textAlign = 'center';
        runtime.ctx.fillStyle = '#000'; runtime.ctx.fillText('PORTAL TO MINE', porX + 1, porY - 30);
        runtime.ctx.fillStyle = '#e9d5ff'; runtime.ctx.fillText('PORTAL TO MINE', porX, porY - 31);

        Object.values(runtime.mpState.others).forEach(op => {
            op.x += (op.tx - op.x) * 0.25; op.y += (op.ty - op.y) * 0.25;
            const ox = Math.floor(op.x + offsetX), oy = Math.floor(op.y + offsetY);
            runtime.ctx.fillStyle = 'rgba(0,0,0,0.35)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(ox, oy + 10, 11, 5, 0, 0, Math.PI * 2); runtime.ctx.fill();
            runtime.ctx.fillStyle = '#06b6d4'; runtime.ctx.fillRect(ox - 8, oy - 4, 16, 13);
            runtime.ctx.fillStyle = '#fde68a'; runtime.ctx.fillRect(ox - 7, oy - 15, 14, 11);
            runtime.ctx.fillStyle = '#1e293b'; runtime.ctx.fillRect(ox - 4, oy - 10, 2, 3); runtime.ctx.fillRect(ox + 2, oy - 10, 2, 3);
            runtime.ctx.fillStyle = '#a855f7'; runtime.ctx.fillRect(ox - 9, oy - 20, 18, 7);
            runtime.ctx.font = 'bold 11px Inter, sans-serif'; runtime.ctx.textAlign = 'center';
            runtime.ctx.fillStyle = '#000'; runtime.ctx.fillText(op.name || 'Player', ox + 1, oy - 25);
            runtime.ctx.fillStyle = '#a5f3fc'; runtime.ctx.fillText(op.name || 'Player', ox, oy - 26);
        });

    };

    runtime.drawPlayerSprite = function(offsetX, offsetY) {

        if (runtime.player.iFrames > 0 && Math.floor(runtime.globalTime * 16) % 2 === 0) runtime.ctx.globalAlpha = 0.55;
        const pxp = Math.floor(runtime.player.x + offsetX), pyp = Math.floor(runtime.player.y + offsetY), bob = Math.abs(Math.sin(runtime.player.walkTime)) * 3;
        runtime.ctx.fillStyle = 'rgba(0,0,0,0.4)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(pxp, pyp + 10, 11, 5, 0, 0, Math.PI * 2); runtime.ctx.fill();
        runtime.ctx.fillStyle = '#3b82f6'; runtime.ctx.fillRect(pxp - 8, pyp - bob - 4, 16, 13);
        runtime.ctx.fillStyle = '#78350f'; runtime.ctx.fillRect(pxp - 8, pyp - bob + 4, 16, 3);
        runtime.ctx.fillStyle = '#fde68a'; runtime.ctx.fillRect(pxp - 7, pyp - bob - 15, 14, 11);
        runtime.ctx.fillStyle = '#1e293b'; runtime.ctx.fillRect(pxp - 4, pyp - bob - 10, 2, 3); runtime.ctx.fillRect(pxp + 2, pyp - bob - 10, 2, 3);
        runtime.ctx.fillStyle = '#f59e0b'; runtime.ctx.fillRect(pxp - 9, pyp - bob - 20, 18, 7);
        runtime.ctx.fillStyle = '#fbbf24'; runtime.ctx.fillRect(pxp - 7, pyp - bob - 22, 14, 3);
        runtime.ctx.fillStyle = '#fef9c3'; runtime.ctx.fillRect(pxp - 3, pyp - bob - 19, 6, 4);
        if (runtime.mpState.scene === 'town') { runtime.ctx.font = 'bold 11px Inter, sans-serif'; runtime.ctx.textAlign = 'center'; runtime.ctx.fillStyle = '#000'; runtime.ctx.fillText(runtime.mpState.name, pxp + 1, pyp - bob - 26); runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillText(runtime.mpState.name, pxp, pyp - bob - 27); }
        if (runtime.mpState.scene === 'mine' && (runtime.mouse.leftDown || runtime.touchMine.canvasActive || runtime.touchMine.buttonHeld) && (runtime.getActiveMiningTarget() || runtime.findAttackableEnemy())) {
            runtime.ctx.save(); runtime.ctx.translate(pxp + 8, pyp - bob); runtime.ctx.rotate(Math.sin(runtime.player.swingTime) * 0.8 + 0.5);
            runtime.ctx.fillStyle = '#92400e'; runtime.ctx.fillRect(0, -2, 14, 3);
            runtime.ctx.fillStyle = { wood: '#d6a27e', stone: '#cbd5e1', copper: '#f59e0b', gold: '#facc15', crystal: '#38bdf8' }[runtime.player.pickaxeTier] || '#d6a27e';
            runtime.ctx.fillRect(11, -7, 4, 12); runtime.ctx.restore();
        }
        runtime.ctx.globalAlpha = 1;

    };

    runtime.draw = function() {

        try {
            const offsetX = Math.floor(runtime.canvas.width / 2 - runtime.camera.x + (Math.random() - 0.5) * runtime.camera.shake);
            const offsetY = Math.floor(runtime.canvas.height / 2 - runtime.camera.y + (Math.random() - 0.5) * runtime.camera.shake);
            if (runtime.mpState.scene === 'town' || runtime.mpState.scene === 'menu') {
                const townScale = Math.min(1, runtime.canvas.width / (runtime.TOWN_W * runtime.TILE_SIZE * .9), runtime.canvas.height / (runtime.TOWN_H * runtime.TILE_SIZE * .9));
                runtime.ctx.save(); runtime.ctx.translate(runtime.canvas.width / 2, runtime.canvas.height / 2); runtime.ctx.scale(townScale, townScale); runtime.ctx.translate(-runtime.canvas.width / 2, -runtime.canvas.height / 2);
                runtime.drawTown(offsetX, offsetY); if (runtime.mpState.scene === 'town') runtime.drawPlayerSprite(offsetX, offsetY); runtime.ctx.restore(); return;
            }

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
                runtime.ctx.fillStyle = s.flashTimer > 0 ? '#ffffff' : (s.isBossMinion ? '#34d399' : '#10b981'); runtime.ctx.fillRect(sxp - w / 2, syp + 6 - h, w, h);
                runtime.ctx.fillStyle = s.flashTimer > 0 ? '#ffffff' : (s.isBossMinion ? '#a7f3d0' : '#34d399'); runtime.ctx.fillRect(sxp - w / 2 + 2, syp + 6 - h - 2, w - 4, 4);
                if (s.isBossMinion && s.flashTimer <= 0) { runtime.ctx.fillStyle = '#facc15'; runtime.ctx.fillRect(sxp - 4, syp + 6 - h - 6, 8, 4); runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillRect(sxp - 1, syp + 6 - h - 8, 2, 2); }
                if (s.flashTimer <= 0) { runtime.ctx.fillStyle = '#064e3b'; runtime.ctx.fillRect(sxp - 4, syp - 2, 3, 4); runtime.ctx.fillRect(sxp + 2, syp - 2, 3, 4); }
                if (s.hp < s.maxHp) { runtime.ctx.fillStyle = '#1c1917'; runtime.ctx.fillRect(sxp - 12, syp - h - 10, 24, 4); runtime.ctx.fillStyle = '#f43f5e'; runtime.ctx.fillRect(sxp - 11, syp - h - 9, 22 * Math.max(0, s.hp / s.maxHp), 2); }
            }
            if (runtime.boss) {
                const bx = Math.floor(runtime.boss.x + offsetX), byGround = Math.floor(runtime.boss.y + offsetY), by = byGround - Math.floor(runtime.boss.jumpHeight);
                const sq = runtime.boss.state === 'telegraph' ? 10 : Math.sin(runtime.boss.bouncePhase) * 5, w = 56 + sq, h = 42 - sq * 0.6;
                runtime.ctx.fillStyle = 'rgba(0,0,0,0.45)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(bx, byGround + 16, Math.max(16, 30 - runtime.boss.jumpHeight * 0.16), 11, 0, 0, Math.PI * 2); runtime.ctx.fill();
                runtime.ctx.fillStyle = runtime.boss.flashTimer > 0 ? '#ffffff' : '#059669'; runtime.ctx.fillRect(bx - w / 2, by + 16 - h, w, h);
                runtime.ctx.fillStyle = runtime.boss.flashTimer > 0 ? '#ffffff' : '#10b981'; runtime.ctx.fillRect(bx - w / 2 + 4, by + 16 - h - 5, w - 8, h - 6);
                runtime.ctx.fillStyle = runtime.boss.flashTimer > 0 ? '#ffffff' : '#6ee7b7'; runtime.ctx.fillRect(bx - w / 2 + 8, by + 16 - h - 3, 14, 6);
                if (runtime.boss.flashTimer <= 0) {
                    runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillRect(bx - 13, by - 4, 8, 9); runtime.ctx.fillRect(bx + 5, by - 4, 8, 9);
                    runtime.ctx.fillStyle = '#f43f5e'; runtime.ctx.fillRect(bx - 11, by - 1, 4, 4); runtime.ctx.fillRect(bx + 7, by - 1, 4, 4);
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
