export function installRender(runtime) {
    // ------------------------------------------------------------------
    // Offscreen procedural tile cache for the Mine scene (4 variants/tile)
    // ------------------------------------------------------------------
    const tileCache = new Map();
    const MINE_VARIANTS = 4;

    function seeded(x, y, salt = 0) {
        let n = Math.imul(x + salt * 37, 374761393) + Math.imul(y + salt * 17, 668265263);
        n = (n ^ (n >>> 13)) >>> 0;
        n = Math.imul(n, 1274126177) >>> 0;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }

    function makeOffscreen(w, h) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
    }

    function drawPixelRect(g, x, y, w, h, color) {
        g.fillStyle = color;
        g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    function buildFloorVariant(T, variant, isClay) {
        const c = makeOffscreen(T, T);
        const g = c.getContext('2d');
        const baseA = isClay ? '#5c3329' : '#4a382c';
        const baseB = isClay ? '#532d24' : '#433227';
        const speckleHi = isClay ? '#794639' : '#634c3b';
        const speckleLo = isClay ? '#3d201a' : '#2f221a';
        const moss = isClay ? '#3d5e43' : '#4a5c39';

        drawPixelRect(g, 0, 0, T, T, variant % 2 === 0 ? baseA : baseB);

        // Subtle stone/earth tile border & beveled inner edge
        g.fillStyle = 'rgba(20, 13, 10, 0.24)';
        g.fillRect(0, T - 1, T, 1);
        g.fillRect(T - 1, 0, 1, T);
        g.fillStyle = 'rgba(255, 224, 180, 0.05)';
        g.fillRect(0, 0, T, 1);
        g.fillRect(0, 0, 1, T);

        // Hand-crafted soil patches / worn cobbles
        for (let i = 0; i < 9; i++) {
            const rx = Math.floor(seeded(variant, i, 1) * (T - 6)) + 2;
            const ry = Math.floor(seeded(variant, i, 2) * (T - 6)) + 2;
            const rw = 3 + Math.floor(seeded(variant, i, 3) * 5);
            const rh = 2 + Math.floor(seeded(variant, i, 4) * 3);
            drawPixelRect(g, rx, ry, rw, rh, i % 3 === 0 ? speckleHi : speckleLo);
        }

        // Occasional tiny pebble or hairline crack
        if (variant === 1 || variant === 3) {
            drawPixelRect(g, 9 + variant * 2, 14, 4, 3, '#6b5647');
            drawPixelRect(g, 10 + variant * 2, 14, 2, 1, '#947a66');
            drawPixelRect(g, 24, 27, 5, 3, '#33251d');
            drawPixelRect(g, 25, 26, 3, 2, '#5c493b');
        }
        if (variant === 2) {
            g.strokeStyle = speckleLo;
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(6, 20);
            g.lineTo(14, 23);
            g.lineTo(19, 19);
            g.stroke();
        }
        if (!isClay && variant === 3) {
            drawPixelRect(g, 3, 3, 4, 2, moss);
            drawPixelRect(g, 5, 5, 2, 2, moss);
        }
        return c;
    }

    function buildWallVariant(T, tileType, variant, d) {
        const c = makeOffscreen(T, T);
        const g = c.getContext('2d');
        const faceH = 12;
        const topH = T - faceH;

        const isClay = tileType === runtime.TILE.CLAY_WALL || tileType === runtime.TILE.CRYSTAL;
        const isDirt = tileType === runtime.TILE.DIRT;
        const isStone = tileType === runtime.TILE.STONE || tileType === runtime.TILE.COPPER || tileType === runtime.TILE.GOLD;

        const topBase = isDirt ? '#6d472f' : (isClay ? '#813f30' : '#4d5056');
        const topLight = isDirt ? '#8e5e3d' : (isClay ? '#a15340' : '#696e75');
        const topDark = isDirt ? '#4d301e' : (isClay ? '#59291f' : '#35383e');
        const frontBase = isDirt ? '#4a2e1d' : (isClay ? '#54261c' : '#31343a');
        const frontDark = isDirt ? '#2e1b11' : (isClay ? '#331510' : '#1e2024');
        const rimHi = isDirt ? '#a8744e' : (isClay ? '#bc6c54' : '#858b94');

        // Front cliff face (layered subterranean rock strata)
        drawPixelRect(g, 0, topH, T, faceH, frontBase);
        drawPixelRect(g, 0, T - 3, T, 3, frontDark);
        for (let i = 0; i < 6; i++) {
            const sx = Math.floor(seeded(variant, i, 11) * (T - 7)) + 1;
            const sy = topH + 2 + Math.floor(seeded(variant, i, 12) * 6);
            const sw = 4 + Math.floor(seeded(variant, i, 13) * 6);
            drawPixelRect(g, sx, sy, sw, 2, i % 2 === 0 ? frontDark : topDark);
        }

        // Top plateau with organic chiseled edge
        drawPixelRect(g, 0, 0, T, topH, topBase);
        // Dark border outline on top edges
        drawPixelRect(g, 0, 0, T, 2, topDark);
        drawPixelRect(g, 0, 0, 2, topH, topDark);
        drawPixelRect(g, T - 2, 0, 2, topH, topDark);

        // Chiseled stone/earth blocks across plateau
        for (let i = 0; i < 7; i++) {
            const bx = 3 + Math.floor(seeded(variant, i, 21) * (T - 12));
            const by = 3 + Math.floor(seeded(variant, i, 22) * (topH - 10));
            const bw = 6 + Math.floor(seeded(variant, i, 23) * 8);
            const bh = 4 + Math.floor(seeded(variant, i, 24) * 5);
            drawPixelRect(g, bx, by, bw, bh, i % 3 === 0 ? topLight : topDark);
            if (i % 3 === 0) drawPixelRect(g, bx, by, bw - 1, 1, rimHi);
        }

        // Warm clay/earth overhanging lip along top/front seam
        drawPixelRect(g, 0, topH - 2, T, 2, rimHi);
        drawPixelRect(g, 0, topH, T, 2, '#1f1410');
        for (let x = 2; x < T - 2; x += 6) {
            const h = 1 + Math.floor(seeded(variant, x, 31) * 2);
            drawPixelRect(g, x, topH - 1, 4, h, rimHi);
        }

        // Subtle dirt/clay moss & pebbles on top rim
        if (isDirt && variant % 2 === 0) {
            drawPixelRect(g, 5, 4, 5, 2, '#5a6e41');
            drawPixelRect(g, 28, 12, 4, 2, '#5a6e41');
        }
        if (isStone && variant === 2) {
            g.strokeStyle = frontDark;
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(10, 6);
            g.lineTo(18, 12);
            g.lineTo(16, 19);
            g.stroke();
        }

        // Ore veins & crystal spires
        if (tileType === runtime.TILE.COPPER) {
            const spots = [[8, 8, 7, 6], [23, 13, 8, 7], [15, 22, 6, 5], [27, 29, 5, 4]];
            for (const [ox, oy, ow, oh] of spots) {
                drawPixelRect(g, ox - 1, oy - 1, ow + 2, oh + 2, '#451a03');
                drawPixelRect(g, ox, oy, ow, oh, '#d97706');
                drawPixelRect(g, ox + 1, oy + 1, ow - 2, 2, '#fbbf24');
                drawPixelRect(g, ox + 1, oy + 1, 2, 1, '#fef08a');
            }
        } else if (tileType === runtime.TILE.GOLD) {
            const spots = [[7, 9, 8, 7], [22, 8, 7, 6], [14, 19, 8, 6], [26, 28, 6, 4]];
            for (const [ox, oy, ow, oh] of spots) {
                drawPixelRect(g, ox - 1, oy - 1, ow + 2, oh + 2, '#713f12');
                drawPixelRect(g, ox, oy, ow, oh, '#eab308');
                drawPixelRect(g, ox + 1, oy + 1, ow - 2, 2, '#fde047');
                drawPixelRect(g, ox + 1, oy + 1, 2, 2, '#fefce8');
            }
        } else if (tileType === runtime.TILE.CRYSTAL) {
            // Faceted glowing blue crystal cluster emerging from clay rock
            const drawShard = (cx, baseY, sw, sh, main, hi, lo) => {
                g.fillStyle = lo;
                g.beginPath();
                g.moveTo(cx, baseY - sh);
                g.lineTo(cx + sw, baseY - sh * 0.3);
                g.lineTo(cx + sw * 0.7, baseY);
                g.lineTo(cx - sw * 0.7, baseY);
                g.lineTo(cx - sw, baseY - sh * 0.3);
                g.closePath();
                g.fill();
                g.fillStyle = main;
                g.beginPath();
                g.moveTo(cx, baseY - sh);
                g.lineTo(cx + sw * 0.55, baseY - sh * 0.3);
                g.lineTo(cx, baseY);
                g.lineTo(cx - sw * 0.7, baseY - sh * 0.3);
                g.closePath();
                g.fill();
                g.fillStyle = hi;
                g.beginPath();
                g.moveTo(cx, baseY - sh + 2);
                g.lineTo(cx - sw * 0.35, baseY - sh * 0.35);
                g.lineTo(cx, baseY - sh * 0.25);
                g.closePath();
                g.fill();
            };
            drawShard(11, 24, 5, 13, '#38bdf8', '#e0f2fe', '#0369a1');
            drawShard(28, 25, 4.5, 11, '#22d3ee', '#cffafe', '#0e7490');
            drawShard(20, 27, 6.5, 18, '#38bdf8', '#f0f9ff', '#0284c7');
        }

        // Outer hairline dark frame on front wall side
        g.fillStyle = 'rgba(0, 0, 0, 0.28)';
        g.fillRect(0, T - 1, T, 1);
        return c;
    }

    function getMineTileSprite(tileType, variant) {
        const T = runtime.TILE_SIZE;
        const key = `${T}:${tileType}:${variant}`;
        let c = tileCache.get(key);
        if (!c) {
            if (tileType === runtime.TILE.FLOOR) c = buildFloorVariant(T, variant, false);
            else if (tileType === runtime.TILE.CLAY_FLOOR) c = buildFloorVariant(T, variant, true);
            else c = buildWallVariant(T, tileType, variant, runtime.TILE_DATA[tileType] || {});
            tileCache.set(key, c);
        }
        return c;
    }

    function isSolidAt(tx, ty) {
        if (tx < 0 || ty < 0 || tx >= runtime.MAP_W || ty >= runtime.MAP_H) return true;
        const t = runtime.map[ty][tx];
        return !!runtime.TILE_DATA[t]?.solid;
    }

    // Cached 1px dark silhouette outline helpers for crisp entity readability (zero hitbox change)
    const outlinedCache = new Map();
    function getOutlinedSprite(img, cacheKey, color = '#181114') {
        const key = `${cacheKey}:${color}`;
        if (outlinedCache.has(key)) return outlinedCache.get(key);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return img;
        const sil = makeOffscreen(w, h);
        const sg = sil.getContext('2d');
        sg.imageSmoothingEnabled = false;
        sg.drawImage(img, 0, 0);
        sg.globalCompositeOperation = 'source-in';
        sg.fillStyle = color;
        sg.fillRect(0, 0, w, h);
        const out = makeOffscreen(w + 2, h + 2);
        const og = out.getContext('2d');
        og.imageSmoothingEnabled = false;
        og.drawImage(sil, 0, 1);
        og.drawImage(sil, 2, 1);
        og.drawImage(sil, 1, 0);
        og.drawImage(sil, 1, 2);
        og.drawImage(img, 1, 1);
        outlinedCache.set(key, out);
        return out;
    }

    function getSilhouetteSheet(img, cacheKey, color = '#181114') {
        const key = `sil:${cacheKey}:${color}`;
        if (outlinedCache.has(key)) return outlinedCache.get(key);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return null;
        const sil = makeOffscreen(w, h);
        const sg = sil.getContext('2d');
        sg.imageSmoothingEnabled = false;
        sg.drawImage(img, 0, 0);
        sg.globalCompositeOperation = 'source-in';
        sg.fillStyle = color;
        sg.fillRect(0, 0, w, h);
        outlinedCache.set(key, sil);
        return sil;
    }

    function isOpenPropFloor(tx, ty) {
        if (tx <= 0 || ty <= 0 || tx >= runtime.MAP_W - 1 || ty >= runtime.MAP_H - 1) return false;
        const t = runtime.map[ty][tx];
        if (t !== runtime.TILE.FLOOR && t !== runtime.TILE.CLAY_FLOOR) return false;
        const coreDist = Math.hypot(tx - runtime.MAP_W / 2, ty - runtime.MAP_H / 2);
        const arenaDist = Math.hypot(tx - runtime.arenaCenter.x, ty - runtime.arenaCenter.y);
        return coreDist > 3.2 && arenaDist > 4.6;
    }

    // Coherent horizontal rail run (3-5 contiguous open-floor tiles, never a lone 1-tile rail)
    function getHorizontalRailRun(tx, ty) {
        if (ty % 6 !== 2 || !isOpenPropFloor(tx, ty)) return null;
        const bucket = Math.floor(tx / 6);
        if (seeded(bucket, ty, 83) <= 0.62) return null;
        const minX = bucket * 6;
        const maxX = Math.min(runtime.MAP_W - 2, minX + 4);
        if (tx < minX || tx > maxX) return null;
        let runStart = tx;
        while (runStart > minX && isOpenPropFloor(runStart - 1, ty)) runStart--;
        let runEnd = tx;
        while (runEnd < maxX && isOpenPropFloor(runEnd + 1, ty)) runEnd++;
        if (runEnd - runStart + 1 < 3) return null;
        const cartTx = runStart + Math.floor((runEnd - runStart) / 2);
        return { isStart: tx === runStart, isEnd: tx === runEnd, hasCart: tx === cartTx };
    }

    // Coherent decorative Mine prop clusters (strictly non-blocking & deterministic)
    function drawMineProp(ctx, tx, ty, px, py, T, seed, time) {
        const wallN = isSolidAt(tx, ty - 1);
        const wallS = isSolidAt(tx, ty + 1);
        const wallW = isSolidAt(tx - 1, ty);
        const wallE = isSolidAt(tx + 1, ty);
        const wallAdj = wallN || wallS || wallW || wallE;

        // 1) Connected 3-5 tile horizontal minecart rail segments with bumpers & ore cart
        const rail = getHorizontalRailRun(tx, ty);
        if (rail) {
            // Subtle contact shadow strip under timber ties
            ctx.fillStyle = 'rgba(20, 15, 14, 0.36)';
            ctx.fillRect(px, py + 13, T, 17);
            const rPng = getMinePng('prop-rail-h');
            if (rPng) ctx.drawImage(rPng, Math.round(px), Math.round(py), T, T);
            else {
                for (let rx = 2; rx < T; rx += 8) {
                    ctx.fillStyle = '#241914'; ctx.fillRect(px + rx - 1, py + 11, 6, 18);
                    ctx.fillStyle = '#4a2f1c'; ctx.fillRect(px + rx, py + 12, 4, 16);
                    ctx.fillStyle = '#784c29'; ctx.fillRect(px + rx, py + 12, 3, 14);
                    ctx.fillStyle = '#9e6b3e'; ctx.fillRect(px + rx, py + 12, 2, 2);
                }
                ctx.fillStyle = '#282b33'; ctx.fillRect(px, py + 13, T, 4); ctx.fillRect(px, py + 23, T, 4);
                ctx.fillStyle = '#464b54'; ctx.fillRect(px, py + 14, T, 2); ctx.fillRect(px, py + 24, T, 2);
                ctx.fillStyle = '#6f7782'; ctx.fillRect(px, py + 14, T, 1); ctx.fillRect(px, py + 24, T, 1);
            }
            if (rail.isStart) {
                ctx.fillStyle = '#140f0e'; ctx.fillRect(px, py + 10, 5, 20);
                ctx.fillStyle = '#4a2f1c'; ctx.fillRect(px + 1, py + 11, 3, 18);
                ctx.fillStyle = '#9e6b3e'; ctx.fillRect(px + 1, py + 11, 2, 16);
            }
            if (rail.isEnd) {
                ctx.fillStyle = '#140f0e'; ctx.fillRect(px + T - 5, py + 10, 5, 20);
                ctx.fillStyle = '#4a2f1c'; ctx.fillRect(px + T - 4, py + 11, 3, 18);
                ctx.fillStyle = '#9e6b3e'; ctx.fillRect(px + T - 3, py + 11, 2, 16);
            }
            if (rail.hasCart) {
                ctx.fillStyle = 'rgba(20, 15, 14, 0.48)';
                ctx.beginPath(); ctx.ellipse(px + 20, py + 29, 14, 4.5, 0, 0, Math.PI * 2); ctx.fill();
                const mcPng = getMinePng('prop-minecart');
                if (mcPng) {
                    const mcOut = getOutlinedSprite(mcPng, 'prop-minecart', '#141218');
                    ctx.drawImage(mcOut, Math.round(px + 3), Math.round(py + 4), 34, 30);
                } else {
                    ctx.fillStyle = '#141218'; ctx.fillRect(px + 6, py + 10, 28, 17);
                    ctx.fillStyle = '#464b54'; ctx.fillRect(px + 7, py + 11, 26, 15);
                    ctx.fillStyle = '#6f7782'; ctx.fillRect(px + 8, py + 12, 24, 3);
                    ctx.fillStyle = '#282b33'; ctx.fillRect(px + 8, py + 25, 6, 4); ctx.fillRect(px + 26, py + 25, 6, 4);
                }
                // Dark-inked ore chunks heaped inside cart
                ctx.fillStyle = '#140f0e'; ctx.fillRect(px + 11, py + 7, 18, 7);
                ctx.fillStyle = '#464b54'; ctx.fillRect(px + 12, py + 8, 16, 5);
                ctx.fillStyle = '#6f7782'; ctx.fillRect(px + 13, py + 8, 5, 3);
                ctx.fillStyle = '#e8641f'; ctx.fillRect(px + 19, py + 8, 5, 4);
                ctx.fillStyle = '#ffb638'; ctx.fillRect(px + 20, py + 8, 3, 2);
                ctx.fillStyle = '#fff6c4'; ctx.fillRect(px + 21, py + 8, 1, 1);
            }
            return;
        }

        // 2) Underground mossy water pool paired with olive moss, red mushrooms or timber bridge
        if (seed > 0.968 && !isSolidAt(tx, ty)) {
            const wave = Math.sin(time * 2.4 + tx * 0.9 + ty * 0.7) * 1.2;
            // Crisp dark shoreline ink rim matching Town moat edges
            ctx.fillStyle = '#141218';
            ctx.beginPath(); ctx.ellipse(px + 20, py + 22, 19, 11.5, 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#31461d';
            ctx.beginPath(); ctx.ellipse(px + 20, py + 22, 17.5, 10.2, 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#123344';
            ctx.beginPath(); ctx.ellipse(px + 20, py + 22, 15, 8.6, 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1e5b73';
            ctx.beginPath(); ctx.ellipse(px + 20, py + 21, 12, 6.4, 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(82, 236, 255, 0.34)';
            ctx.fillRect(Math.round(px + 12 + wave), py + 18, 7, 1.5);
            ctx.fillRect(Math.round(px + 21 - wave * 0.6), py + 23, 5, 1.5);
            // Olive shore moss tufts
            ctx.fillStyle = '#31461d'; ctx.fillRect(px + 4, py + 15, 6, 4); ctx.fillRect(px + 29, py + 24, 6, 4);
            ctx.fillStyle = '#506b2c'; ctx.fillRect(px + 5, py + 15, 4, 2); ctx.fillRect(px + 30, py + 24, 4, 2);
            ctx.fillStyle = '#6f8c3c'; ctx.fillRect(px + 5, py + 15, 2, 1); ctx.fillRect(px + 30, py + 24, 2, 1);
            if (seed > 0.982) {
                const brPng = getMinePng('prop-bridge');
                if (brPng) {
                    const brOut = getOutlinedSprite(brPng, 'prop-bridge', '#140f0e');
                    ctx.drawImage(brOut, Math.round(px - 1), Math.round(py + 5), 42, 30);
                } else {
                    ctx.fillStyle = '#140f0e'; ctx.fillRect(px + 7, py + 10, 26, 20);
                    ctx.fillStyle = '#4a2f1c'; ctx.fillRect(px + 8, py + 11, 24, 18);
                    for (let i = 0; i < 4; i++) {
                        ctx.fillStyle = '#784c29'; ctx.fillRect(px + 9 + i * 6, py + 13, 4, 14);
                        ctx.fillStyle = '#9e6b3e'; ctx.fillRect(px + 9 + i * 6, py + 13, 4, 2);
                    }
                }
            } else {
                // Paired red-capped mushroom cluster on shore
                drawRedMushroomPair(ctx, Math.round(px + 2), Math.round(py + 6));
            }
            return;
        }

        // 3) Paired crystal + moss micro-cluster anchored near cliff walls (Town Hub cyan/amber accents)
        if (wallAdj && seed > 0.905 && seed <= 0.968) {
            const pick = (tx + ty) % 3;
            const cName = pick === 0 ? 'prop-crystal-amber' : (pick === 1 ? 'prop-crystal-blue' : 'prop-crystal-green');
            const glowCol = pick === 0 ? '255,182,56' : (pick === 1 ? '82,236,255' : '111,140,60');
            const pulse = 0.14 + 0.06 * Math.sin(time * 2.4 + tx + ty);
            ctx.fillStyle = `rgba(${glowCol},${pulse.toFixed(2)})`;
            ctx.beginPath(); ctx.ellipse(px + 20, py + 27, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
            // Grounded olive moss base
            ctx.fillStyle = '#31461d'; ctx.fillRect(px + 5, py + 24, 11, 5); ctx.fillRect(px + 24, py + 26, 9, 4);
            ctx.fillStyle = '#506b2c'; ctx.fillRect(px + 6, py + 24, 8, 3); ctx.fillRect(px + 25, py + 26, 6, 2);
            ctx.fillStyle = '#6f8c3c'; ctx.fillRect(px + 7, py + 24, 4, 1);
            const cPng = getMinePng(cName);
            if (cPng && pick !== 1) {
                const cOut = getOutlinedSprite(cPng, cName, '#141218');
                ctx.drawImage(cOut, Math.round(px + 2), Math.round(py + 2), 26, 30);
                ctx.drawImage(cOut, Math.round(px + 19), Math.round(py + 12), 18, 22);
                return;
            }
            // Crisp dark-inked faceted crystal pair (matches Town Hub cyan core crystals)
            const pal = pick === 1
                ? { ink: '#141218', dark: '#2b44b0', mid: '#2582ff', bright: '#52ecff', core: '#dffeff' }
                : (pick === 0
                    ? { ink: '#140f0e', dark: '#782c24', mid: '#e8641f', bright: '#ffb638', core: '#fff6c4' }
                    : { ink: '#141218', dark: '#214020', mid: '#3a7d3a', bright: '#6f8c3c', core: '#d8f5a2' });
            const drawFacetShard = (bx, by, w, h, lean) => {
                const tx0 = bx + lean;
                ctx.fillStyle = pal.ink;
                ctx.beginPath();
                ctx.moveTo(tx0, by - h - 1);
                ctx.lineTo(bx + w + 1, by - h * 0.34);
                ctx.lineTo(bx + w * 0.72 + 1, by + 1);
                ctx.lineTo(bx - w * 0.72 - 1, by + 1);
                ctx.lineTo(bx - w - 1, by - h * 0.34);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = pal.dark;
                ctx.beginPath();
                ctx.moveTo(tx0, by - h);
                ctx.lineTo(bx + w, by - h * 0.35);
                ctx.lineTo(bx + w * 0.68, by);
                ctx.lineTo(bx - w * 0.68, by);
                ctx.lineTo(bx - w, by - h * 0.35);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = pal.mid;
                ctx.beginPath();
                ctx.moveTo(tx0, by - h);
                ctx.lineTo(bx + w * 0.35, by - h * 0.3);
                ctx.lineTo(bx - w * 0.2, by);
                ctx.lineTo(bx - w, by - h * 0.35);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = pal.bright;
                ctx.beginPath();
                ctx.moveTo(tx0, by - h + 1);
                ctx.lineTo(bx - w * 0.15, by - h * 0.35);
                ctx.lineTo(bx - w * 0.62, by - h * 0.35);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = pal.core;
                ctx.fillRect(Math.round(tx0 - 1), Math.round(by - h + 3), 2, 4);
            };
            drawFacetShard(px + 26, py + 28, 4.5, 11, 3);
            drawFacetShard(px + 15, py + 28, 6.2, 18, -1.5);
            return;
        }

        // 4) Wall-base alcove cluster: crisp dark-inked timber crate + terracotta jar pair
        if (wallN && seed > 0.82 && seed <= 0.905) {
            ctx.fillStyle = 'rgba(20, 15, 14, 0.48)';
            ctx.beginPath(); ctx.ellipse(px + 20, py + 28, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
            const cratePng = getMinePng('prop-crate');
            if (((tx + ty) & 1) === 0) {
                if (cratePng) {
                    const crOut = getOutlinedSprite(cratePng, 'prop-crate', '#140f0e');
                    ctx.drawImage(crOut, Math.round(px + 2), Math.round(py + 7), 22, 22);
                } else {
                    ctx.fillStyle = '#140f0e'; ctx.fillRect(px + 3, py + 9, 19, 19);
                    ctx.fillStyle = '#4a2f1c'; ctx.fillRect(px + 4, py + 10, 17, 17);
                    ctx.fillStyle = '#784c29'; ctx.fillRect(px + 5, py + 11, 15, 11);
                    ctx.fillStyle = '#9e6b3e'; ctx.fillRect(px + 5, py + 11, 15, 3);
                    ctx.fillStyle = '#4a2f1c'; ctx.fillRect(px + 5, py + 17, 15, 2);
                }
                drawTerracottaJar(ctx, Math.round(px + 24), Math.round(py + 14), 10, 13);
                return;
            }
            drawTerracottaJar(ctx, Math.round(px + 8), Math.round(py + 12), 12, 15);
            drawTerracottaJar(ctx, Math.round(px + 22), Math.round(py + 16), 9, 11);
            return;
        }

        // 5) Red-capped mushroom cluster nestled beside cliff corners/roots
        if (wallAdj && seed > 0.76 && seed <= 0.82) {
            ctx.fillStyle = '#31461d'; ctx.fillRect(px + 6, py + 25, 24, 4);
            ctx.fillStyle = '#506b2c'; ctx.fillRect(px + 8, py + 25, 19, 2);
            if (seed > 0.79) {
                const mPng = getMinePng('prop-mushrooms-glow');
                if (mPng) {
                    const mOut = getOutlinedSprite(mPng, 'prop-mushrooms-glow', '#141218');
                    ctx.drawImage(mOut, Math.round(px + 3), Math.round(py + 8), 24, 21);
                    drawRedMushroomPair(ctx, Math.round(px + 19), Math.round(py + 15));
                    return;
                }
            }
            drawRedMushroomPair(ctx, Math.round(px + 6), Math.round(py + 11));
            drawRedMushroomPair(ctx, Math.round(px + 18), Math.round(py + 15));
            return;
        }
    }

    function drawTerracottaJar(ctx, x, y, w, h) {
        ctx.fillStyle = '#140f0e';
        ctx.fillRect(x, y + 2, w, h - 2);
        ctx.fillRect(x + 1, y, w - 2, 4);
        ctx.fillStyle = '#782c24';
        ctx.fillRect(x + 1, y + 3, w - 2, h - 4);
        ctx.fillStyle = '#a84534';
        ctx.fillRect(x + 1, y + 3, Math.max(2, w - 5), h - 6);
        ctx.fillStyle = '#e8d4b0';
        ctx.fillRect(x + 2, y + 4, 2, Math.max(2, h - 9));
        // Flared terracotta rim
        ctx.fillStyle = '#140f0e'; ctx.fillRect(x + 1, y - 1, w - 2, 4);
        ctx.fillStyle = '#a84534'; ctx.fillRect(x + 2, y, w - 4, 2);
        ctx.fillStyle = '#e8d4b0'; ctx.fillRect(x + 2, y, Math.max(2, Math.floor((w - 4) / 2)), 1);
    }

    function drawRedMushroomPair(ctx, x, y) {
        // Larger mushroom (Town Hub palette: #a84534/#782c24 cap, #e8d4b0 spots, #8c5637/#5e3824 stem)
        ctx.fillStyle = '#140f0e';
        ctx.fillRect(x + 3, y + 7, 5, 6);
        ctx.fillRect(x, y + 2, 11, 6);
        ctx.fillRect(x + 2, y, 7, 3);
        ctx.fillStyle = '#5e3824'; ctx.fillRect(x + 4, y + 8, 3, 4);
        ctx.fillStyle = '#8c5637'; ctx.fillRect(x + 4, y + 8, 2, 3);
        ctx.fillStyle = '#782c24'; ctx.fillRect(x + 1, y + 3, 9, 4);
        ctx.fillStyle = '#a84534'; ctx.fillRect(x + 2, y + 1, 7, 4);
        ctx.fillStyle = '#e8d4b0';
        ctx.fillRect(x + 3, y + 2, 2, 2);
        ctx.fillRect(x + 7, y + 4, 2, 1);
        // Smaller companion mushroom
        ctx.fillStyle = '#140f0e';
        ctx.fillRect(x + 11, y + 9, 4, 5);
        ctx.fillRect(x + 9, y + 6, 8, 4);
        ctx.fillStyle = '#5e3824'; ctx.fillRect(x + 12, y + 10, 2, 3);
        ctx.fillStyle = '#782c24'; ctx.fillRect(x + 10, y + 7, 6, 2);
        ctx.fillStyle = '#a84534'; ctx.fillRect(x + 11, y + 6, 4, 2);
        ctx.fillStyle = '#e8d4b0'; ctx.fillRect(x + 11, y + 7, 1, 1);
    }

    function isWallTile(x, y) {
        if (x < 0 || y < 0 || x >= runtime.MAP_W || y >= runtime.MAP_H) return true;
        const t = runtime.map[y][x];
        return t !== runtime.TILE.FLOOR && t !== runtime.TILE.CLAY_FLOOR && t !== runtime.TILE.CORE;
    }

    // Shared Town Hub palette tokens (warm brown-ochre cliff rock, cool slate stone, clay, olive moss)
    function getWallPalette(tileType) {
        if (tileType === runtime.TILE.DIRT) {
            return {
                cap: '#4e392c', capHi: '#5a4435', capLo: '#36271f', rim: '#745238',
                cliff: '#3e2f26', cliffLo: '#271e1a', ink: '#140f0e',
                moss: '#506b2c', mossHi: '#6f8c3c', mossLo: '#31461d'
            };
        }
        if (tileType === runtime.TILE.CLAY_WALL) {
            return {
                cap: '#6f4835', capHi: '#8c5637', capLo: '#4f3728', rim: '#a0784e',
                cliff: '#5e3824', cliffLo: '#3a2217', ink: '#241914',
                moss: '#506b2c', mossHi: '#6f8c3c', mossLo: '#31461d'
            };
        }
        if (tileType === runtime.TILE.CRYSTAL) {
            return {
                cap: '#424854', capHi: '#555c66', capLo: '#2d313d', rim: '#6b737d',
                cliff: '#383b48', cliffLo: '#252630', ink: '#141218',
                moss: '#31461d', mossHi: '#506b2c', mossLo: '#1d2d14'
            };
        }
        return {
            cap: '#555c66', capHi: '#6b737d', capLo: '#383b48', rim: '#828a94',
            cliff: '#424854', cliffLo: '#252630', ink: '#141218',
            moss: '#506b2c', mossHi: '#6f8c3c', mossLo: '#31461d'
        };
    }

    function getSeamlessFloor(T, isClay, variant) {
        const key = `sfloor_${isClay ? 'c' : 'd'}_${variant}`;
        if (tileCache.has(key)) return tileCache.get(key);
        const c = makeOffscreen(T, T);
        const g = c.getContext('2d');
        // Calm, low-contrast warm earth/packed dirt harmonized with Town Hub (#c29b6c/#a0784e/#745238/#4f3728/#241914)
        // Kept slightly deeper underground for crisp figure-ground separation with walls, ores & actors
        const baseA = isClay ? '#5e3e2c' : '#574130';
        const baseB = isClay ? '#573928' : '#513c2c';
        const hi = isClay ? '#745238' : '#6c503a';
        const lo = isClay ? '#452d20' : '#402f22';
        const pebble = isClay ? '#784c29' : '#6b5340';
        const pebbleHi = '#a0784e';
        const ink = '#241914';
        const mossMid = '#506b2c';
        const mossLo = '#31461d';
        drawPixelRect(g, 0, 0, T, T, variant % 2 === 0 ? baseA : baseB);
        for (let i = 0; i < 8; i++) {
            const rx = Math.floor(seeded(variant, i, 41) * (T - 7)) + 1;
            const ry = Math.floor(seeded(variant, i, 42) * (T - 7)) + 1;
            const rw = 4 + Math.floor(seeded(variant, i, 43) * 6);
            const rh = 2 + Math.floor(seeded(variant, i, 44) * 3);
            drawPixelRect(g, rx, ry, rw, rh, i % 3 === 0 ? hi : lo);
        }
        // Subtle grounded pebbles with crisp 1px dark shadow underside
        if (variant === 1 || variant === 3) {
            const px0 = 8 + variant * 3;
            drawPixelRect(g, px0, 14, 4, 2, ink);
            drawPixelRect(g, px0, 13, 4, 2, pebble);
            drawPixelRect(g, px0, 13, 2, 1, pebbleHi);
            drawPixelRect(g, 25, 28, 4, 2, ink);
            drawPixelRect(g, 25, 27, 4, 2, pebble);
        }
        if (variant === 2) {
            g.strokeStyle = lo; g.lineWidth = 1;
            g.beginPath(); g.moveTo(7, 19); g.lineTo(15, 22); g.lineTo(20, 18); g.stroke();
        }
        if (variant === 3) {
            drawPixelRect(g, 4, 6, 5, 2, mossLo);
            drawPixelRect(g, 5, 5, 4, 2, mossMid);
            drawPixelRect(g, 29, 9, 4, 2, mossLo);
            drawPixelRect(g, 30, 8, 2, 1, mossMid);
        }
        tileCache.set(key, c);
        return c;
    }

    function getAutotileCap(T, tileType, variant) {
        const key = `wcap_${tileType}_${variant}`;
        if (tileCache.has(key)) return tileCache.get(key);
        const c = makeOffscreen(T, T);
        const g = c.getContext('2d');
        const pal = getWallPalette(tileType);
        drawPixelRect(g, 0, 0, T, T, pal.cap);
        // Chunky multi-step faceted rock plates inside plateau (ZERO outer border grid lines)
        for (let i = 0; i < 6; i++) {
            const bx = 2 + Math.floor(seeded(variant + tileType * 3, i, 51) * (T - 13));
            const by = 2 + Math.floor(seeded(variant + tileType * 3, i, 52) * (T - 13));
            const bw = 7 + Math.floor(seeded(variant + tileType * 3, i, 53) * 9);
            const bh = 5 + Math.floor(seeded(variant + tileType * 3, i, 54) * 6);
            if (i % 3 === 0) {
                drawPixelRect(g, bx, by + bh, bw, 1, pal.capLo);
                drawPixelRect(g, bx, by, bw, bh, pal.capHi);
                drawPixelRect(g, bx + 1, by, bw - 3, 1, pal.rim);
            } else {
                drawPixelRect(g, bx, by, bw, bh, pal.capLo);
                drawPixelRect(g, bx + 1, by + 1, bw - 2, 1, pal.cap);
            }
        }
        // Subtle dark ink rock fissure inside cap
        if (variant === 2 || variant === 0) {
            const fx = 9 + variant * 4;
            drawPixelRect(g, fx, 9, 1, 6, pal.ink);
            drawPixelRect(g, fx + 1, 14, 5, 1, pal.ink);
            drawPixelRect(g, fx + 5, 15, 1, 4, pal.ink);
        }
        tileCache.set(key, c);
        return c;
    }

    function getAutotileCliff(T, tileType, variant) {
        const key = `wcliff_${tileType}_${variant}`;
        if (tileCache.has(key)) return tileCache.get(key);
        const faceH = 16;
        const c = makeOffscreen(T, faceH);
        const g = c.getContext('2d');
        const pal = getWallPalette(tileType);
        // Deep rock strata face
        drawPixelRect(g, 0, 0, T, faceH, pal.cliff);
        drawPixelRect(g, 0, faceH - 4, T, 3, pal.cliffLo);
        // Jagged overhanging rim with crisp dark-ink underside
        for (let lx = 0; lx < T; lx += 5) {
            const drop = seeded(variant + tileType, lx, 59) > 0.45 ? 2 : 1;
            drawPixelRect(g, lx, 0, 5, drop, pal.rim);
            drawPixelRect(g, lx + 1, 0, 3, 1, pal.capHi);
            drawPixelRect(g, lx, drop, 5, 2, pal.ink);
        }
        // Multi-band chunky rock facets & vertical bevel cracks
        for (let i = 0; i < 6; i++) {
            const sx = 1 + Math.floor(seeded(variant + tileType * 5, i, 61) * (T - 10));
            const sy = 4 + Math.floor(seeded(variant + tileType * 5, i, 62) * 7);
            const sw = 6 + Math.floor(seeded(variant + tileType * 5, i, 63) * 6);
            drawPixelRect(g, sx, sy, sw, 3, i % 2 === 0 ? pal.cliffLo : pal.capLo);
            if (i % 2 === 1) drawPixelRect(g, sx, sy, sw - 2, 1, pal.cap);
        }
        for (let k = 0; k < 2; k++) {
            const fx = 7 + Math.floor(seeded(variant, k, 67) * (T - 14));
            drawPixelRect(g, fx, 4, 1, 10, pal.ink);
            drawPixelRect(g, fx + 1, 8, 1, 6, pal.ink);
            drawPixelRect(g, fx + 2, 5, 1, 4, pal.capLo);
        }
        // Hanging olive moss & tiny root tendrils draping over cliff lip
        if (variant % 2 === 0 || tileType === runtime.TILE.DIRT) {
            const mx = 4 + Math.floor(seeded(variant, tileType, 69) * (T - 14));
            drawPixelRect(g, mx - 1, 0, 8, 4, pal.ink);
            drawPixelRect(g, mx, 0, 6, 3, pal.moss);
            drawPixelRect(g, mx + 1, 0, 4, 1, pal.mossHi);
            drawPixelRect(g, mx + 2, 3, 2, 3, pal.mossLo);
            drawPixelRect(g, mx + 2, 3, 1, 2, pal.moss);
        }
        // Crisp dark ground-contact ink edge at base of South cliff face
        drawPixelRect(g, 0, faceH - 1, T, 1, pal.ink);
        tileCache.set(key, c);
        return c;
    }

    function drawOreCluster(ctx, px, py, tileType, seed, time) {
        const isCopper = tileType === runtime.TILE.COPPER;
        const isGold = tileType === runtime.TILE.GOLD;
        const isCrystal = tileType === runtime.TILE.CRYSTAL;
        if (!isCopper && !isGold && !isCrystal) return;

        const glint = Math.sin(time * 2.8 + seed * 19) > 0.80;
        if (isCrystal) {
            // Crisp dark-inked faceted cyan crystal cluster matching Town Core palette
            const drawShard = (cx, by, sw, sh, lean) => {
                const tx = cx + lean;
                ctx.fillStyle = '#141218';
                ctx.beginPath();
                ctx.moveTo(tx, by - sh - 1);
                ctx.lineTo(cx + sw + 1, by - sh * 0.32);
                ctx.lineTo(cx + sw * 0.72 + 1, by + 1);
                ctx.lineTo(cx - sw * 0.72 - 1, by + 1);
                ctx.lineTo(cx - sw - 1, by - sh * 0.32);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#2b44b0';
                ctx.beginPath();
                ctx.moveTo(tx, by - sh);
                ctx.lineTo(cx + sw, by - sh * 0.32);
                ctx.lineTo(cx + sw * 0.65, by);
                ctx.lineTo(cx - sw * 0.65, by);
                ctx.lineTo(cx - sw, by - sh * 0.32);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#2582ff';
                ctx.beginPath();
                ctx.moveTo(tx, by - sh);
                ctx.lineTo(cx + sw * 0.3, by - sh * 0.3);
                ctx.lineTo(cx - sw * 0.15, by);
                ctx.lineTo(cx - sw, by - sh * 0.32);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#52ecff';
                ctx.beginPath();
                ctx.moveTo(tx, by - sh + 1);
                ctx.lineTo(cx - sw * 0.2, by - sh * 0.35);
                ctx.lineTo(cx - sw * 0.62, by - sh * 0.35);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#dffeff';
                ctx.fillRect(Math.round(tx - 1), Math.round(by - sh + 2), 2, 3);
            };
            drawShard(px + 12, py + 23, 4, 11, -1);
            drawShard(px + 26, py + 22, 3.8, 9, 2);
            drawShard(px + 19, py + 25, 5, 14, 0);
            if (glint) {
                ctx.fillStyle = '#dffeff';
                ctx.fillRect(Math.round(px + 18), Math.round(py + 12), 2, 2);
            }
            return;
        }

        // Crisp dark-inked faceted copper / gold ore nuggets (no outer grid seams)
        const ink  = isCopper ? '#140f0e' : '#1d160c';
        const deep = isCopper ? '#6b3014' : '#7d520e';
        const mid  = isCopper ? '#c26a1c' : '#d99e1a';
        const hi   = isCopper ? '#ffb638' : '#ffe066';
        const spec = '#fff6c4';
        const spots = [
            [8, 7, 8, 6],
            [21, 10, 9, 7],
            [13, 17, 7, 5]
        ];
        if (seed > 0.52) spots.push([25, 20, 6, 5]);
        for (let i = 0; i < spots.length; i++) {
            const [ox0, oy0, ow, oh] = spots[i];
            const ox = Math.round(px + ox0 + (seeded(i, Math.round(seed * 97), 71) - 0.5) * 3);
            const oy = Math.round(py + oy0 + (seeded(i, Math.round(seed * 97), 72) - 0.5) * 3);
            ctx.fillStyle = ink;
            ctx.fillRect(ox - 1, oy, ow + 2, oh);
            ctx.fillRect(ox, oy - 1, ow, oh + 2);
            ctx.fillStyle = deep;
            ctx.fillRect(ox, oy, ow, oh);
            ctx.fillStyle = mid;
            ctx.fillRect(ox, oy, ow - 1, oh - 1);
            ctx.fillStyle = hi;
            ctx.fillRect(ox + 1, oy, Math.max(2, ow - 3), 2);
            if (i === 0 || glint) {
                ctx.fillStyle = spec;
                ctx.fillRect(ox + 1, oy, 2, 1);
            }
        }
    }

    function drawLeaningLadder(ctx, px, py, T) {
        const lx = px + 11;
        const topY = py + T - 22;
        ctx.fillStyle = 'rgba(20, 15, 14, 0.45)';
        ctx.fillRect(lx, py + T - 2, 18, 4);
        // Side rails with crisp dark ink outline
        ctx.fillStyle = '#140f0e';
        ctx.fillRect(lx - 1, topY - 1, 6, 23);
        ctx.fillRect(lx + 12, topY - 1, 6, 23);
        ctx.fillStyle = '#4a2f1c';
        ctx.fillRect(lx, topY, 4, 21);
        ctx.fillRect(lx + 13, topY, 4, 21);
        ctx.fillStyle = '#784c29';
        ctx.fillRect(lx + 1, topY + 1, 2, 19);
        ctx.fillRect(lx + 14, topY + 1, 2, 19);
        ctx.fillStyle = '#9e6b3e';
        ctx.fillRect(lx + 1, topY + 1, 1, 17);
        // Rungs
        for (let ry = topY + 3; ry < py + T - 2; ry += 5) {
            ctx.fillStyle = '#140f0e';
            ctx.fillRect(lx + 2, ry - 1, 13, 4);
            ctx.fillStyle = '#784c29';
            ctx.fillRect(lx + 2, ry, 13, 2);
            ctx.fillStyle = '#9e6b3e';
            ctx.fillRect(lx + 2, ry, 12, 1);
        }
    }

    function drawCampfire(ctx, fx, fy, time) {
        const flk = Math.sin(time * 13) * 1.6;
        const flk2 = Math.cos(time * 17) * 1.2;
        // Ash ring & contact shadow
        ctx.fillStyle = 'rgba(20, 15, 14, 0.58)';
        ctx.beginPath(); ctx.ellipse(fx, fy + 4, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
        // Cool slate-blue stone fire pit ring matching Town Hub palette
        const stones = [[-11, 2], [-7, 7], [0, 8], [7, 7], [11, 2], [-8, -3], [8, -3], [0, -5]];
        for (const [sx, sy] of stones) {
            ctx.fillStyle = '#141218'; ctx.fillRect(fx + sx - 3, fy + sy - 2, 7, 6);
            ctx.fillStyle = '#424854'; ctx.fillRect(fx + sx - 2, fy + sy - 1, 5, 4);
            ctx.fillStyle = '#6b737d'; ctx.fillRect(fx + sx - 2, fy + sy - 1, 3, 2);
        }
        // Crossed timber logs
        ctx.fillStyle = '#140f0e'; ctx.fillRect(fx - 10, fy - 1, 20, 6);
        ctx.fillStyle = '#4a2f1c'; ctx.fillRect(fx - 9, fy, 18, 4);
        ctx.fillStyle = '#784c29'; ctx.fillRect(fx - 8, fy + 1, 16, 2);
        ctx.fillStyle = '#9e6b3e'; ctx.fillRect(fx - 5, fy - 2, 10, 4);
        // Layered pixel flames (Town Hub palette: #e8641f / #ffb638 / #fff6c4)
        ctx.fillStyle = '#e8641f';
        ctx.beginPath();
        ctx.moveTo(fx - 7, fy + 1);
        ctx.lineTo(fx - 2 + flk2 * 0.5, fy - 12 + flk);
        ctx.lineTo(fx + 2 + flk * 0.4, fy - 9 - flk2 * 0.5);
        ctx.lineTo(fx + 7, fy + 1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffb638';
        ctx.beginPath();
        ctx.moveTo(fx - 5, fy + 1);
        ctx.lineTo(fx + flk * 0.5, fy - 10 + flk2);
        ctx.lineTo(fx + 5, fy + 1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff6c4';
        ctx.fillRect(fx - 2, fy - 5 + Math.round(flk * 0.4), 4, 5);
        ctx.fillRect(fx - 1, fy - 3, 2, 2);
        // Rising embers
        for (let i = 0; i < 3; i++) {
            const p = ((time * 0.95 + i * 0.33) % 1);
            const ex = fx + Math.sin(time * 3.8 + i * 2.4) * (5 + p * 4);
            const ey = fy - 10 - p * 22;
            ctx.fillStyle = `rgba(255, 246, 196, ${(1 - p) * 0.85})`;
            ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
        }
    }

    function drawTimberSupport(ctx, px, py, T) {
        // Crisp dark-inked timber beam archway on exposed South cliff face
        ctx.fillStyle = 'rgba(20, 15, 14, 0.42)';
        ctx.fillRect(px + 2, py - 2, 8, 5);
        ctx.fillRect(px + T - 10, py - 2, 8, 5);
        ctx.fillStyle = '#140f0e';
        ctx.fillRect(px + 3, py - 15, 7, 17);
        ctx.fillRect(px + T - 10, py - 15, 7, 17);
        ctx.fillRect(px + 1, py - 17, T - 2, 6);
        ctx.fillStyle = '#4a2f1c';
        ctx.fillRect(px + 4, py - 14, 5, 15);
        ctx.fillRect(px + T - 9, py - 14, 5, 15);
        ctx.fillRect(px + 2, py - 16, T - 4, 4);
        ctx.fillStyle = '#784c29';
        ctx.fillRect(px + 5, py - 13, 3, 13);
        ctx.fillRect(px + T - 8, py - 13, 3, 13);
        ctx.fillRect(px + 3, py - 15, T - 6, 2);
        ctx.fillStyle = '#9e6b3e';
        ctx.fillRect(px + 3, py - 15, T - 6, 1);
    }

    function drawWallRoots(ctx, px, py, T, seed) {
        // Dark-inked gnarled roots draped down an exposed South cliff face
        ctx.strokeStyle = '#140f0e';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + T - 14);
        ctx.quadraticCurveTo(px + 12, py + T - 5, px + 10, py + T + 3);
        ctx.moveTo(px + 28, py + T - 13);
        ctx.quadraticCurveTo(px + 24, py + T - 4, px + 26, py + T + 4);
        ctx.stroke();
        ctx.strokeStyle = seed > 0.5 ? '#784c29' : '#4a2f1c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + T - 14);
        ctx.quadraticCurveTo(px + 12, py + T - 5, px + 10, py + T + 3);
        ctx.moveTo(px + 28, py + T - 13);
        ctx.quadraticCurveTo(px + 24, py + T - 4, px + 26, py + T + 4);
        ctx.stroke();
        ctx.strokeStyle = '#9e6b3e';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + T - 14);
        ctx.quadraticCurveTo(px + 11, py + T - 6, px + 10, py + T + 1);
        ctx.stroke();
    }

    runtime.getMineZoom = function() {
        const w = runtime.canvas?.width || window.innerWidth || 1280;
        return w < 640 ? 1.75 : 2;
    };

    runtime.syncMinePointer = function() {
        if (typeof runtime.mouse.rawScreenX !== 'number' || typeof runtime.mouse.rawScreenY !== 'number') return;
        const zoom = runtime.mpState.scene === 'mine' ? runtime.getMineZoom() : 1;
        const hw = runtime.canvas.width / 2;
        const hh = runtime.canvas.height / 2;
        runtime.mouse.screenX = (runtime.mouse.rawScreenX - hw) / zoom + hw;
        runtime.mouse.screenY = (runtime.mouse.rawScreenY - hh) / zoom + hh;
    };

    runtime.resizeCanvas = function() {
        const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
        const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
        runtime.canvas.width = w; runtime.canvas.height = h; runtime.lightCanvas.width = w; runtime.lightCanvas.height = h;
        runtime.syncMinePointer();
    };

    runtime.townArt = new Image();
    runtime.townArtReady = false;
    runtime.townArt.onload = () => { runtime.townArtReady = true; };
    runtime.townArt.onerror = () => console.error('Town artwork failed to load:', runtime.townArt.src);
    runtime.townArt.src = new URL('../assets/town-scene.png', import.meta.url).href;

    // ------------------------------------------------------------------
    // Preloaded pixel-art PNG sprites for the Mine scene (safe fallback)
    // ------------------------------------------------------------------
    const MINE_ASSET_NAMES = [
        'floor-dirt-0', 'floor-dirt-1', 'floor-dirt-2', 'floor-dirt-3',
        'floor-clay-0', 'floor-clay-1', 'floor-clay-2', 'floor-clay-3',
        'wall-dirt-top', 'wall-dirt-cliff',
        'wall-stone-top', 'wall-stone-cliff',
        'wall-copper-top', 'wall-copper-cliff',
        'wall-gold-top', 'wall-gold-cliff',
        'wall-clay-top', 'wall-clay-cliff',
        'wall-crystal-top', 'wall-crystal-cliff',
        'prop-support-beam', 'prop-roots', 'prop-rail-h', 'prop-rail-v',
        'prop-minecart', 'prop-crate', 'prop-jar', 'prop-bridge',
        'prop-crystal-blue', 'prop-crystal-amber', 'prop-crystal-green',
        'prop-mushrooms', 'prop-mushrooms-glow', 'prop-torch',
        'core-cube', 'player', 'player-miner',
        'slime-green', 'slime-blue', 'slime-minion', 'king-slime'
    ];
    const mineSprites = {};
    for (const name of MINE_ASSET_NAMES) {
        const entry = { img: new Image(), ready: false };
        entry.img.onload = () => { entry.ready = true; };
        entry.img.onerror = () => { entry.ready = false; };
        entry.img.src = new URL(`../assets/mine/${name}.png`, import.meta.url).href;
        mineSprites[name] = entry;
    }
    const getMinePng = (name) => {
        const e = mineSprites[name];
        return (e && e.ready) ? e.img : null;
    };
    const WALL_KEY_BY_TILE = {
        [runtime.TILE.DIRT]: 'dirt',
        [runtime.TILE.STONE]: 'stone',
        [runtime.TILE.COPPER]: 'copper',
        [runtime.TILE.GOLD]: 'gold',
        [runtime.TILE.CLAY_WALL]: 'clay',
        [runtime.TILE.CRYSTAL]: 'crystal'
    };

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

    // Dynamic Town Hub animation state (never baked into a static offscreen canvas)
    const townGlowCache = {};
    function getTownGlowSprite(key, innerRgba, midRgba) {
        if (townGlowCache[key]) return townGlowCache[key];
        const size = 64;
        const c = makeOffscreen(size, size);
        const g = c.getContext('2d');
        const half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, innerRgba);
        grad.addColorStop(0.42, midRgba);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        townGlowCache[key] = c;
        return c;
    }

    const TOWN_WATERFALLS = [
        { x: 220, topY: 261, bottomY: 292, w: 14, phase: 0.0 },
        { x: 728, topY: 259, bottomY: 287, w: 14, phase: 2.1 }
    ];
    const TOWN_WATER_RIPPLES = [
        // Portal lagoon (left & right)
        { x: 406, y: 128, rx: 14, ry: 5, phase: 0.2 },
        { x: 552, y: 128, rx: 14, ry: 5, phase: 1.7 },
        { x: 388, y: 106, rx: 11, ry: 4, phase: 3.1 },
        { x: 570, y: 106, rx: 11, ry: 4, phase: 4.5 },
        // Core moat pockets
        { x: 220, y: 294, rx: 12, ry: 4.5, phase: 0.9 },
        { x: 728, y: 290, rx: 12, ry: 4.5, phase: 2.6 },
        { x: 252, y: 368, rx: 13, ry: 5, phase: 1.3 },
        { x: 702, y: 368, rx: 13, ry: 5, phase: 3.8 },
        { x: 368, y: 444, rx: 16, ry: 5.5, phase: 2.0 },
        { x: 590, y: 444, rx: 16, ry: 5.5, phase: 4.1 }
    ];
    const TOWN_WATER_STREAKS = [
        { x: 220, y: 312, len: 22, speed: 9, phase: 0.4 },
        { x: 244, y: 344, len: 18, speed: 8, phase: 1.8 },
        { x: 342, y: 432, len: 20, speed: 7, phase: 2.9 },
        { x: 402, y: 452, len: 16, speed: 6, phase: 0.7 },
        { x: 556, y: 452, len: 16, speed: 6, phase: 3.5 },
        { x: 616, y: 432, len: 20, speed: 7, phase: 1.2 },
        { x: 716, y: 346, len: 18, speed: 8, phase: 4.2 },
        { x: 732, y: 308, len: 22, speed: 9, phase: 2.3 },
        { x: 404, y: 118, len: 14, speed: 6, phase: 1.0 },
        { x: 556, y: 118, len: 14, speed: 6, phase: 3.1 }
    ];
    const TOWN_LANTERNS = [
        { x: 414, y: 179, r: 28, phase: 0.3 },
        { x: 546, y: 181, r: 28, phase: 1.8 },
        { x: 260, y: 371, r: 26, phase: 2.9 },
        { x: 704, y: 368, r: 26, phase: 4.1 },
        { x: 617, y: 105, r: 24, phase: 0.9 },
        { x: 677, y: 128, r: 24, phase: 2.2 },
        { x: 878, y: 142, r: 28, phase: 3.5 }
    ];

    function makeTownEmber(ox, oy, spreadX, maxLife) {
        return {
            ox, oy, spreadX, maxLife,
            x: ox + (Math.random() - 0.5) * spreadX,
            y: oy - Math.random() * 18,
            vx: (Math.random() - 0.5) * 9,
            vy: -(16 + Math.random() * 20),
            life: Math.random() * maxLife,
            size: Math.random() < 0.4 ? 2 : 1.5
        };
    }

    const townEmbers = [];
    for (let i = 0; i < 14; i++) townEmbers.push(makeTownEmber(799, 456, 18, 1.3 + (i % 5) * 0.22)); // campfire
    for (let i = 0; i < 8; i++) townEmbers.push(makeTownEmber(294, 152, 16, 1.1 + (i % 4) * 0.2));   // forge
    for (let i = 0; i < 6; i++) townEmbers.push(makeTownEmber(68, 164, 12, 1.2 + (i % 3) * 0.25));   // cave fire

    let townAnimTime = 0;
    let lastTownAnimTs = 0;

    function stepTownAnimation() {
        const now = performance.now();
        const dt = lastTownAnimTs ? Math.min(0.05, Math.max(0, (now - lastTownAnimTs) / 1000)) : 0;
        lastTownAnimTs = now;
        townAnimTime += dt;
        if (dt <= 0) return;

        for (let i = 0; i < townEmbers.length; i++) {
            const e = townEmbers[i];
            e.life += dt;
            if (e.life >= e.maxLife) {
                e.life = 0;
                e.x = e.ox + (Math.random() - 0.5) * e.spreadX;
                e.y = e.oy;
                e.vx = (Math.random() - 0.5) * 10;
                e.vy = -(16 + Math.random() * 20);
            } else {
                e.x += (e.vx + Math.sin(townAnimTime * 5 + i * 1.3) * 6) * dt;
                e.y += e.vy * dt;
            }
        }
    }

    function drawTownAmbientFX(ctx, offsetX, offsetY, viewMinX, viewMaxX, viewMinY, viewMaxY) {
        const t = townAnimTime;
        const inView = (x, y, pad) => (x + pad >= viewMinX && x - pad <= viewMaxX && y + pad >= viewMinY && y - pad <= viewMaxY);

        const warmGlow = getTownGlowSprite('warm', 'rgba(255, 196, 92, 0.52)', 'rgba(234, 88, 12, 0.18)');
        const cyanGlow = getTownGlowSprite('cyan', 'rgba(103, 232, 249, 0.50)', 'rgba(14, 165, 233, 0.18)');
        const violetGlow = getTownGlowSprite('violet', 'rgba(216, 180, 254, 0.48)', 'rgba(147, 51, 234, 0.18)');

        // 1) Animated moat water drift streaks & expanding ripple rings
        ctx.save();
        for (let i = 0; i < TOWN_WATER_STREAKS.length; i++) {
            const s = TOWN_WATER_STREAKS[i];
            if (!inView(s.x, s.y, s.len + 8)) continue;
            const drift = Math.sin(t * 1.15 + s.phase) * 5;
            const alpha = 0.20 + 0.16 * Math.sin(t * 2.2 + s.phase * 1.7);
            const sx = s.x + offsetX + drift;
            const sy = s.y + offsetY;
            ctx.strokeStyle = `rgba(165, 243, 252, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(sx - s.len * 0.45, sy);
            ctx.quadraticCurveTo(sx, sy + Math.sin(t * 3 + s.phase) * 1.6, sx + s.len * 0.45, sy);
            ctx.stroke();
        }
        for (let i = 0; i < TOWN_WATER_RIPPLES.length; i++) {
            const r = TOWN_WATER_RIPPLES[i];
            if (!inView(r.x, r.y, r.rx + 8)) continue;
            const p = (t * 0.48 + r.phase * 0.25) % 1;
            const alpha = (1 - p) * 0.34;
            ctx.strokeStyle = `rgba(207, 250, 254, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(r.x + offsetX, r.y + offsetY, r.rx * (0.35 + p * 0.8), r.ry * (0.35 + p * 0.8), 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 2) Animated waterfalls (scrolling foam streaks, lip shimmer, plunge spray)
        for (let i = 0; i < TOWN_WATERFALLS.length; i++) {
            const wf = TOWN_WATERFALLS[i];
            if (!inView(wf.x, (wf.topY + wf.bottomY) * 0.5, 32)) continue;
            const fx = wf.x + offsetX;
            const h = wf.bottomY - wf.topY;
            for (let s = 0; s < 4; s++) {
                const frac = ((t * 1.45 + wf.phase + s * 0.25) % 1);
                const sy = wf.topY + offsetY + frac * h;
                const sx = fx + (s - 1.5) * 3.1;
                const segH = Math.min(7, wf.bottomY + offsetY - sy);
                if (segH > 1) {
                    ctx.fillStyle = s % 2 === 0 ? 'rgba(224, 242, 254, 0.72)' : 'rgba(125, 211, 252, 0.55)';
                    ctx.fillRect(sx - 0.9, sy, 1.8, segH);
                }
            }
            // Lip crest shimmer
            const lipAlpha = 0.42 + 0.25 * Math.sin(t * 7 + wf.phase);
            ctx.fillStyle = `rgba(240, 249, 255, ${lipAlpha.toFixed(2)})`;
            ctx.fillRect(fx - wf.w * 0.5, wf.topY + offsetY - 1, wf.w, 2.2);
            // Plunge splash foam ring
            const sp = (t * 1.15 + wf.phase * 0.4) % 1;
            ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - sp) * 0.58).toFixed(2)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(fx, wf.bottomY + offsetY + 1, 5 + sp * 9, 2 + sp * 3.2, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();

        // 3) Core ground dais rune ring shimmer (stays underneath all players) + Portal vortex arcs
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (inView(479, 275, 110)) {
            ctx.globalAlpha = 0.22 + 0.14 * Math.sin(t * 2.4);
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(479 + offsetX, 313 + offsetY, 92 + Math.sin(t * 1.8) * 2, 34 + Math.sin(t * 1.8) * 0.8, 0, t * 0.45, t * 0.45 + Math.PI * 0.55);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(479 + offsetX, 313 + offsetY, 92 + Math.sin(t * 1.8) * 2, 34 + Math.sin(t * 1.8) * 0.8, 0, t * 0.45 + Math.PI, t * 0.45 + Math.PI * 1.55);
            ctx.stroke();
        }

        if (inView(478, 113, 64)) {
            const pPulse = 0.34 + 0.14 * Math.sin(t * 3.8);
            ctx.globalAlpha = pPulse;
            const pr = 44 + Math.sin(t * 3.2) * 3.5;
            ctx.drawImage(violetGlow, 478 + offsetX - pr, 113 + offsetY - pr, pr * 2, pr * 2);

            ctx.globalAlpha = 0.45;
            ctx.strokeStyle = '#d8b4fe';
            ctx.lineWidth = 1.6;
            const spin = t * 1.7;
            ctx.beginPath();
            ctx.arc(478 + offsetX, 113 + offsetY, 17, spin, spin + 1.5);
            ctx.stroke();
            ctx.strokeStyle = '#a5f3fc';
            ctx.beginPath();
            ctx.arc(478 + offsetX, 113 + offsetY, 12, -spin * 1.2, -spin * 1.2 + 1.3);
            ctx.stroke();
        }

        // 4) Fire & Lantern warm flickering glow halos (cached radial sprites)
        const flickFire = (spd, ph) => Math.sin(t * spd + ph) * 0.5 + Math.sin(t * (spd * 1.73) + ph) * 0.5;

        // Campfire (799, 456)
        if (inView(799, 456, 75)) {
            const ff = flickFire(10.5, 0.2);
            ctx.globalAlpha = 0.50 + ff * 0.12;
            const r = 56 + ff * 5;
            ctx.drawImage(warmGlow, 799 + offsetX - r, 454 + offsetY - r, r * 2, r * 2);
        }
        // Blacksmith Forge (294, 154)
        if (inView(294, 154, 70)) {
            const ff = flickFire(9.2, 1.4);
            ctx.globalAlpha = 0.42 + ff * 0.11;
            const r = 46 + ff * 4;
            ctx.drawImage(warmGlow, 294 + offsetX - r, 154 + offsetY - r, r * 2, r * 2);
        }
        // Cave-wall Fire / Brazier (68, 167)
        if (inView(68, 167, 60)) {
            const ff = flickFire(11.4, 2.7);
            ctx.globalAlpha = 0.46 + ff * 0.12;
            const r = 42 + ff * 3.5;
            ctx.drawImage(warmGlow, 68 + offsetX - r, 164 + offsetY - r, r * 2, r * 2);
        }
        // Hanging Town Lanterns
        for (let i = 0; i < TOWN_LANTERNS.length; i++) {
            const l = TOWN_LANTERNS[i];
            if (!inView(l.x, l.y, l.r + 4)) continue;
            const ff = flickFire(6.5, l.phase);
            ctx.globalAlpha = 0.32 + ff * 0.08;
            const r = l.r + ff * 2;
            ctx.drawImage(warmGlow, l.x + offsetX - r, l.y + offsetY - r, r * 2, r * 2);
        }
        ctx.restore();

        // 5) Crisp flickering flame tongues & rising ember sparks
        ctx.save();
        const drawFlameTongue = (fx, fy, w, h, ph) => {
            const s1 = Math.sin(t * 14 + ph) * 2.2;
            const s2 = Math.cos(t * 19 + ph * 1.4) * 1.6;
            ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
            ctx.beginPath();
            ctx.moveTo(fx - w * 0.5, fy);
            ctx.quadraticCurveTo(fx + s2, fy - h * 0.9, fx + s1 * 0.6, fy - h);
            ctx.quadraticCurveTo(fx + w * 0.35, fy - h * 0.55, fx + w * 0.5, fy);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
            ctx.beginPath();
            ctx.moveTo(fx - w * 0.25, fy);
            ctx.quadraticCurveTo(fx + s1 * 0.4, fy - h * 0.58, fx + s2 * 0.3, fy - h * 0.64);
            ctx.quadraticCurveTo(fx + w * 0.2, fy - h * 0.36, fx + w * 0.25, fy);
            ctx.closePath();
            ctx.fill();
        };
        if (inView(799, 456, 36)) drawFlameTongue(799 + offsetX, 463 + offsetY, 13, 18 + Math.sin(t * 12) * 2.5, 0.0);
        if (inView(294, 154, 36)) drawFlameTongue(294 + offsetX, 160 + offsetY, 11, 13 + Math.sin(t * 11 + 1.2) * 2, 1.2);
        if (inView(68, 167, 30)) drawFlameTongue(68 + offsetX, 170 + offsetY, 8, 11 + Math.sin(t * 13 + 2.4) * 1.8, 2.4);

        for (let i = 0; i < townEmbers.length; i++) {
            const e = townEmbers[i];
            if (!inView(e.x, e.y, 8)) continue;
            const alpha = Math.max(0, 1 - e.life / e.maxLife) * 0.9;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
            ctx.fillRect(e.x + offsetX, e.y + offsetY, e.size, e.size);
        }
        ctx.restore();
    }

    // Town Core depth-sort anchor (aligned visually where the crystal meets the dais pedestal)
    const TOWN_CORE_ANCHOR_Y = 308;
    const TOWN_CORE_BOUNDS = { x0: 420, y0: 198, x1: 536, y1: 324 };
    let townCoreOverlayCache = null;
    let townCoreOverlayFailed = false;

    // Tight solid silhouette polygon traced to the crisp dark pixel-art outline of the
    // Core crystal + wrapping roots down to TOWN_CORE_ANCHOR_Y (308). Zero interior holes,
    // zero diagonal root cutouts, and zero outer blue halo wisps.
    const TOWN_CORE_POLY = [
        [478.0, 203.0], [482.5, 204.5], [486.5, 208.0], [493.0, 212.5],
        [498.0, 217.5], [503.5, 222.0], [507.5, 227.5], [511.5, 234.0],
        [514.0, 241.0], [516.5, 247.5], [519.0, 255.0], [520.2, 263.5],
        [519.5, 270.0], [517.5, 276.0], [514.5, 281.0], [512.0, 287.0],
        [509.5, 293.5], [507.0, 300.0], [504.0, 305.5], [497.0, 308.0],
        [488.0, 309.5], [478.0, 310.0], [468.0, 309.5], [459.0, 308.0],
        [452.0, 305.5], [447.0, 300.5], [443.5, 294.0], [440.5, 287.5],
        [438.5, 281.5], [436.0, 275.5], [435.5, 268.0], [436.5, 259.5],
        [437.0, 248.0], [439.5, 242.5], [443.5, 236.0], [446.5, 229.0],
        [450.0, 223.0], [455.5, 217.5], [461.5, 213.5], [466.5, 210.0],
        [470.5, 206.5], [474.5, 203.8]
    ];

    function getTownCoreOverlay() {
        if (townCoreOverlayCache || townCoreOverlayFailed) return townCoreOverlayCache;
        if (!runtime.townArtReady || !runtime.townArt) return null;
        try {
            const img = runtime.townArt;
            const W = img.naturalWidth || img.width;
            const H = img.naturalHeight || img.height;
            const townW = runtime.TOWN_WORLD_W || (runtime.TOWN_W * runtime.TILE_SIZE);
            const townH = runtime.TOWN_WORLD_H || (townW * 9 / 16);
            if (!W || !H) return null;
            const sx = W / townW, sy = H / townH;
            const { x0: wx0, y0: wy0, x1: wx1, y1: wy1 } = TOWN_CORE_BOUNDS;
            const px0 = Math.floor(wx0 * sx), py0 = Math.floor(wy0 * sy);
            const px1 = Math.ceil(wx1 * sx), py1 = Math.ceil(wy1 * sy);
            const cw = px1 - px0, ch = py1 - py0;

            const c = makeOffscreen(cw, ch);
            const g = c.getContext('2d');
            g.save();
            g.beginPath();
            for (let i = 0; i < TOWN_CORE_POLY.length; i++) {
                const lx = TOWN_CORE_POLY[i][0] * sx - px0;
                const ly = TOWN_CORE_POLY[i][1] * sy - py0;
                if (i === 0) g.moveTo(lx, ly);
                else g.lineTo(lx, ly);
            }
            g.closePath();
            g.clip();
            g.drawImage(img, px0, py0, cw, ch, 0, 0, cw, ch);
            g.restore();

            townCoreOverlayCache = {
                canvas: c,
                dx: px0 / sx,
                dy: py0 / sy,
                dw: cw / sx,
                dh: ch / sy
            };
            return townCoreOverlayCache;
        } catch (err) {
            console.warn('Town Core overlay extraction skipped:', err);
            townCoreOverlayFailed = true;
            return null;
        }
    }

    function drawTownCoreFX(ctx, offsetX, offsetY, viewMinX, viewMaxX, viewMinY, viewMaxY) {
        const t = townAnimTime;
        if (479 + 110 < viewMinX || 479 - 110 > viewMaxX || 275 + 110 < viewMinY || 275 - 110 > viewMaxY) return;
        const cyanGlow = getTownGlowSprite('cyan', 'rgba(103, 232, 249, 0.50)', 'rgba(14, 165, 233, 0.18)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const corePulse = 0.42 + 0.16 * Math.sin(t * 3.2);
        ctx.globalAlpha = corePulse;
        const cr = 72 + Math.sin(t * 2.6) * 5;
        ctx.drawImage(cyanGlow, 479 + offsetX - cr, 270 + offsetY - cr, cr * 2, cr * 2);

        for (let m = 0; m < 5; m++) {
            const mp = (t * 0.42 + m * 0.2) % 1;
            const mx = 479 + offsetX + Math.sin(t * 1.6 + m * 2.1) * 22;
            const my = 304 + offsetY - mp * 58;
            ctx.globalAlpha = (1 - mp) * 0.65;
            ctx.fillStyle = m % 2 === 0 ? '#a5f3fc' : '#ffffff';
            ctx.fillRect(mx - 1, my - 1, 2, 2);
        }
        ctx.restore();
    }

    function drawRemoteTownPlayer(ctx, op, offsetX, offsetY) {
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
    }

    runtime.drawTown = function(offsetX, offsetY, viewMinX = -9999, viewMaxX = 9999, viewMinY = -9999, viewMaxY = 9999) {
        stepTownAnimation();
        const ctx = runtime.ctx;
        const townW = runtime.TOWN_WORLD_W || (runtime.TOWN_W * runtime.TILE_SIZE);
        const townH = runtime.TOWN_WORLD_H || (townW * 9 / 16);
        if (runtime.townArtReady) {
            ctx.drawImage(runtime.townArt, offsetX, offsetY, townW, townH);
        } else {
            ctx.fillStyle = '#211b17';
            ctx.fillRect(offsetX, offsetY, townW, townH);
        }

        drawTownAmbientFX(ctx, offsetX, offsetY, viewMinX, viewMaxX, viewMinY, viewMaxY);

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

        // Depth/Y-sort local & remote players against the central Core crystal (footY = y + 10)
        const behindCore = [];
        const frontCore = [];
        Object.values(runtime.mpState.others).forEach(op => {
            op.x += (op.tx - op.x) * 0.25; op.y += (op.ty - op.y) * 0.25;
            const entry = { isLocal: false, op, footY: op.y + 10 };
            if (entry.footY < TOWN_CORE_ANCHOR_Y) behindCore.push(entry);
            else frontCore.push(entry);
        });
        if (runtime.mpState.scene === 'town') {
            const localEntry = { isLocal: true, footY: runtime.player.y + 10 };
            if (localEntry.footY < TOWN_CORE_ANCHOR_Y) behindCore.push(localEntry);
            else frontCore.push(localEntry);
        }
        const byFootY = (a, b) => a.footY - b.footY;
        behindCore.sort(byFootY);
        frontCore.sort(byFootY);

        for (let i = 0; i < behindCore.length; i++) {
            const e = behindCore[i];
            if (e.isLocal) runtime.drawPlayerSprite(offsetX, offsetY);
            else drawRemoteTownPlayer(ctx, e.op, offsetX, offsetY);
        }

        // Tall Core crystal + gnarled base roots occlude players with footY < TOWN_CORE_ANCHOR_Y
        const coreOverlay = getTownCoreOverlay();
        if (coreOverlay) {
            ctx.drawImage(coreOverlay.canvas, coreOverlay.dx + offsetX, coreOverlay.dy + offsetY, coreOverlay.dw, coreOverlay.dh);
        }
        drawTownCoreFX(ctx, offsetX, offsetY, viewMinX, viewMaxX, viewMinY, viewMaxY);

        for (let i = 0; i < frontCore.length; i++) {
            const e = frontCore[i];
            if (e.isLocal) runtime.drawPlayerSprite(offsetX, offsetY);
            else drawRemoteTownPlayer(ctx, e.op, offsetX, offsetY);
        }
    };

    runtime.drawPlayerSprite = function(offsetX, offsetY) {
        if (runtime.player.iFrames > 0 && Math.floor(runtime.globalTime * 16) % 2 === 0) runtime.ctx.globalAlpha = 0.55;
        const pxp = Math.floor(runtime.player.x + offsetX), pyp = Math.floor(runtime.player.y + offsetY), bob = Math.abs(Math.sin(runtime.player.walkTime)) * 3;
        // Subtle pulsing buff auras around the player
        const miningBuff = (runtime.buffs?.miningBoost?.remainingSec || 0) > 0;
        const vitalityBuff = (runtime.buffs?.vitality?.remainingSec || 0) > 0;
        const timedBuffs = Object.values(runtime.ACTIVE_BUFF_DEFS || {}).filter(def => (Number(runtime.activeBuffs?.[def.id]?.expiresAt) || 0) > Date.now());
        if (miningBuff || vitalityBuff || timedBuffs.length) {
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
            for (const def of timedBuffs) {
                runtime.ctx.strokeStyle = `rgba(${def.auraColor || '250, 204, 21'}, ${(0.24 + p * 0.2).toFixed(2)})`;
                runtime.ctx.lineWidth = 1.5;
                runtime.ctx.beginPath();
                runtime.ctx.ellipse(pxp, pyp + 9, 20 + p * 3, 10 + p * 1.6, 0, 0, Math.PI * 2);
                runtime.ctx.stroke();
            }
            runtime.ctx.restore();
        }
        const playerSheet = getMinePng('player');
        const isMiningSwing = runtime.mpState.scene === 'mine' && (runtime.mouse.leftDown || runtime.touchMine.canvasActive || runtime.touchMine.buttonHeld) && (runtime.getActiveMiningTarget() || runtime.findAttackableEnemy());
        const minerPng = !playerSheet && runtime.mpState.scene === 'mine' ? getMinePng('player-miner') : null;
        if (playerSheet) {
            const dx = runtime.player.dir?.x || 0;
            const dy = runtime.player.dir?.y ?? 1;
            const row = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 3 : 2) : (dy < 0 ? 1 : 0);
            let col = Math.floor(runtime.globalTime * 2.2) % 2; // idle (cols 0-1)
            if (isMiningSwing && runtime.player.swingTime > 0) {
                col = 6 + (Math.floor(runtime.player.swingTime * 0.9) % 4); // mining swing (cols 6-9)
            } else if (runtime.player.walkTime > 0) {
                col = 2 + (Math.floor(runtime.player.walkTime * 1.1) % 4); // walk loop (cols 2-5)
            }
            runtime.ctx.fillStyle = 'rgba(10, 6, 8, 0.54)';
            runtime.ctx.beginPath();
            runtime.ctx.ellipse(pxp, pyp + 10, 12, 5, 0, 0, Math.PI * 2);
            runtime.ctx.fill();
            runtime.ctx.imageSmoothingEnabled = false;
            const playerSil = getSilhouetteSheet(playerSheet, 'player-sheet', '#140d10');
            if (playerSil) {
                runtime.ctx.drawImage(playerSil, col * 48, row * 48, 48, 48, pxp - 25, pyp - 29, 48, 48);
                runtime.ctx.drawImage(playerSil, col * 48, row * 48, 48, 48, pxp - 23, pyp - 29, 48, 48);
                runtime.ctx.drawImage(playerSil, col * 48, row * 48, 48, 48, pxp - 24, pyp - 30, 48, 48);
                runtime.ctx.drawImage(playerSil, col * 48, row * 48, 48, 48, pxp - 24, pyp - 28, 48, 48);
            }
            runtime.ctx.drawImage(playerSheet, col * 48, row * 48, 48, 48, pxp - 24, pyp - 29, 48, 48);
        } else if (minerPng) {
            runtime.ctx.imageSmoothingEnabled = false;
            runtime.ctx.drawImage(minerPng, pxp - 16, pyp - bob - 25, 32, 36);
        } else {
            runtime.ctx.fillStyle = 'rgba(18,12,8,.55)'; runtime.ctx.beginPath(); runtime.ctx.ellipse(pxp,pyp+10,12,5,0,0,Math.PI*2); runtime.ctx.fill();
            // Boots & legs
            runtime.ctx.fillStyle = '#2d1c12';
            runtime.ctx.fillRect(pxp-6, pyp-bob+6, 5, 5);
            runtime.ctx.fillRect(pxp+1, pyp-bob+6, 5, 5);
            // Explorer tunic with dark outline & leather belt
            runtime.ctx.fillStyle = '#2b1b13'; runtime.ctx.fillRect(pxp-9, pyp-bob-5, 18, 13);
            runtime.ctx.fillStyle = '#6c422c'; runtime.ctx.fillRect(pxp-8, pyp-bob-4, 16, 11);
            runtime.ctx.fillStyle = '#8b5739'; runtime.ctx.fillRect(pxp-7, pyp-bob-4, 6, 8);
            runtime.ctx.fillStyle = '#3b2416'; runtime.ctx.fillRect(pxp-8, pyp-bob+3, 16, 3);
            runtime.ctx.fillStyle = '#f59e0b'; runtime.ctx.fillRect(pxp-2, pyp-bob+3, 4, 3);
            // Subtle purple scarf accent (matches reference explorer feel)
            runtime.ctx.fillStyle = '#7e22ce'; runtime.ctx.fillRect(pxp-7, pyp-bob-5, 14, 3);
            runtime.ctx.fillStyle = '#a855f7'; runtime.ctx.fillRect(pxp-5, pyp-bob-5, 8, 2);
            // Head & warm skin shading
            runtime.ctx.fillStyle = '#2b1b13'; runtime.ctx.fillRect(pxp-8, pyp-bob-16, 16, 12);
            runtime.ctx.fillStyle = '#f3d0a4'; runtime.ctx.fillRect(pxp-7, pyp-bob-15, 14, 10);
            runtime.ctx.fillStyle = '#dfa977'; runtime.ctx.fillRect(pxp-7, pyp-bob-8, 14, 3);
            // Side hair tufts
            runtime.ctx.fillStyle = '#6b21a8';
            runtime.ctx.fillRect(pxp-8, pyp-bob-13, 3, 6);
            runtime.ctx.fillRect(pxp+5, pyp-bob-13, 3, 6);
            // Eyes
            runtime.ctx.fillStyle = '#2b1b13';
            runtime.ctx.fillRect(pxp-4, pyp-bob-11, 2, 3);
            runtime.ctx.fillRect(pxp+2, pyp-bob-11, 2, 3);
            runtime.ctx.fillStyle = '#fff';
            runtime.ctx.fillRect(pxp-4, pyp-bob-11, 1, 1);
            runtime.ctx.fillRect(pxp+2, pyp-bob-11, 1, 1);
            // Miner helmet with rim & glowing brass headlamp
            runtime.ctx.fillStyle = '#92400e';
            runtime.ctx.beginPath(); runtime.ctx.arc(pxp, pyp-bob-16, 10.5, Math.PI, Math.PI*2); runtime.ctx.fill();
            runtime.ctx.fillStyle = '#d97706';
            runtime.ctx.beginPath(); runtime.ctx.arc(pxp, pyp-bob-16, 9, Math.PI, Math.PI*2); runtime.ctx.fill();
            runtime.ctx.fillStyle = '#fde68a'; runtime.ctx.fillRect(pxp-6, pyp-bob-22, 6, 2);
            runtime.ctx.fillStyle = '#78350f'; runtime.ctx.fillRect(pxp-11, pyp-bob-17, 22, 3.5);
            runtime.ctx.fillStyle = '#f59e0b'; runtime.ctx.fillRect(pxp-10, pyp-bob-16.5, 20, 2);
            // Headlamp lens
            runtime.ctx.fillStyle = '#451a03'; runtime.ctx.fillRect(pxp-3, pyp-bob-21, 6, 5);
            runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillRect(pxp-2, pyp-bob-20, 4, 3);
        }
        if (runtime.mpState.scene === 'town') {
            const myStatus = runtime.mpState.status || '';
            const nameY = myStatus ? pyp - bob - 37 : pyp - bob - 27;
            runtime.ctx.font = 'bold 11px Inter, sans-serif'; runtime.ctx.textAlign = 'center';
            runtime.ctx.fillStyle = '#000'; runtime.ctx.fillText(runtime.mpState.name, pxp + 1, nameY + 1);
            runtime.ctx.fillStyle = '#fef08a'; runtime.ctx.fillText(runtime.mpState.name, pxp, nameY);
            if (myStatus) drawStatusBadge(runtime.ctx, pxp, pyp - bob - 24, myStatus);
        }
        if (!playerSheet && isMiningSwing) {
            const pickColor = { wood: '#d6a27e', stone: '#cbd5e1', copper: '#f59e0b', gold: '#facc15', crystal: '#38bdf8' }[runtime.player.pickaxeTier] || '#d6a27e';
            const pickHi = { wood: '#f5d0a9', stone: '#f8fafc', copper: '#fef08a', gold: '#fefce8', crystal: '#e0f2fe' }[runtime.player.pickaxeTier] || '#f5d0a9';
            const swing = Math.sin(runtime.player.swingTime);
            runtime.ctx.save(); runtime.ctx.translate(pxp + 8, pyp - bob); runtime.ctx.rotate(swing * 0.85 + 0.45);
            runtime.ctx.fillStyle = '#451a03'; runtime.ctx.fillRect(-1, -3, 16, 5);
            runtime.ctx.fillStyle = '#92400e'; runtime.ctx.fillRect(0, -2, 14, 3);
            runtime.ctx.fillStyle = '#1c1917'; runtime.ctx.fillRect(10, -8, 6, 14);
            runtime.ctx.fillStyle = pickColor; runtime.ctx.fillRect(11, -7, 4, 12);
            runtime.ctx.fillStyle = pickHi; runtime.ctx.fillRect(12, -7, 2, 10);
            if (swing > 0.65) {
                runtime.ctx.fillStyle = '#fef9c3';
                runtime.ctx.fillRect(14, -9, 3, 3);
                runtime.ctx.fillRect(16, -6, 2, 2);
            }
            runtime.ctx.restore();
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
                runtime.drawTown(0, 0, camX - viewW / 2, camX + viewW / 2, camY - viewH / 2, camY + viewH / 2);
                runtime.ctx.restore();
                drawTownMinimap();
                return;
            }
            if (minimapEl && !minimapEl.classList.contains('hidden')) minimapEl.classList.add('hidden');

            const zoom = runtime.getMineZoom();
            const halfW = w / 2;
            const halfH = h / 2;
            const viewW = w / zoom;
            const viewH = h / zoom;
            const shakeX = (Math.random() - 0.5) * runtime.camera.shake;
            const shakeY = (Math.random() - 0.5) * runtime.camera.shake;
            const offsetX = Math.round(-runtime.camera.x + shakeX);
            const offsetY = Math.round(-runtime.camera.y + shakeY);
            const ctx = runtime.ctx;
            const T = runtime.TILE_SIZE;
            ctx.imageSmoothingEnabled = false;
            ctx.fillStyle = '#0d0907'; ctx.fillRect(0, 0, w, h);
            ctx.save();
            ctx.translate(halfW, halfH);
            ctx.scale(zoom, zoom);
            const startX = Math.max(0, Math.floor((runtime.camera.x - viewW / 2) / T) - 1), endX = Math.min(runtime.MAP_W - 1, Math.ceil((runtime.camera.x + viewW / 2) / T) + 1);
            const startY = Math.max(0, Math.floor((runtime.camera.y - viewH / 2) / T) - 1), endY = Math.min(runtime.MAP_H - 1, Math.ceil((runtime.camera.y + viewH / 2) / T) + 1);

            const coreDistCheck = (tx, ty) => Math.hypot(tx - runtime.MAP_W / 2, ty - runtime.MAP_H / 2);
            const arenaDistCheck = (tx, ty) => Math.hypot(tx - runtime.arenaCenter.x, ty - runtime.arenaCenter.y);

            for (let y = startY; y <= endY; y++) {
                for (let x = startX; x <= endX; x++) {
                    const t = runtime.map[y][x], d = runtime.TILE_DATA[t], px = x * T + offsetX, py = y * T + offsetY;
                    const seed = runtime.tileSeed[y][x];
                    const variant = Math.floor(seeded(x, y, 5) * MINE_VARIANTS);

                    if (t === runtime.TILE.FLOOR || t === runtime.TILE.CLAY_FLOOR) {
                        // Seamless offscreen floor variant (no repeating tile-box gridlines)
                        ctx.drawImage(getSeamlessFloor(T, t === runtime.TILE.CLAY_FLOOR, variant), px, py, T, T);

                        // Ambient occlusion contact shadows cast onto floors by adjacent solid walls
                        if (isWallTile(x, y - 1)) {
                            ctx.fillStyle = 'rgba(20, 15, 14, 0.56)'; ctx.fillRect(px, py, T, 3);
                            ctx.fillStyle = 'rgba(20, 15, 14, 0.28)'; ctx.fillRect(px, py + 3, T, 4);
                            ctx.fillStyle = 'rgba(20, 15, 14, 0.11)'; ctx.fillRect(px, py + 7, T, 4);
                        }
                        if (isWallTile(x - 1, y)) {
                            ctx.fillStyle = 'rgba(20, 15, 14, 0.30)'; ctx.fillRect(px, py, 3, T);
                            ctx.fillStyle = 'rgba(20, 15, 14, 0.12)'; ctx.fillRect(px + 3, py, 3, T);
                        }
                        if (isWallTile(x + 1, y)) {
                            ctx.fillStyle = 'rgba(20, 15, 14, 0.26)'; ctx.fillRect(px + T - 3, py, 3, T);
                        }

                        // Slime arena glowing puddles on clay floor
                        if (t === runtime.TILE.CLAY_FLOOR && arenaDistCheck(x, y) < 5.2 && seed > 0.72) {
                            const sp = 0.26 + 0.08 * Math.sin(runtime.globalTime * 2.2 + x + y);
                            ctx.fillStyle = `rgba(16, 185, 129, ${sp.toFixed(2)})`;
                            ctx.beginPath(); ctx.ellipse(px + 20, py + 22, 13, 7, 0.1, 0, Math.PI * 2); ctx.fill();
                            ctx.fillStyle = 'rgba(167, 243, 208, 0.35)';
                            ctx.fillRect(px + 14, py + 19, 6, 2);
                        } else if (arenaDistCheck(x, y) > 4.6 && coreDistCheck(x, y) > 3.2) {
                            // Sparse non-blocking cave props outside the core dais & boss center
                            drawMineProp(ctx, x, y, px, py, T, seed, runtime.globalTime);
                        }
                    } else if (t === runtime.TILE.CORE) {
                        const corePng = getMinePng('core-cube');
                        const pulse = Math.sin(runtime.globalTime * 3.5) * 3;
                        if (corePng) {
                            const floorBg = getMinePng('floor-dirt-0');
                            if (floorBg) ctx.drawImage(floorBg, px, py, T, T);
                            ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
                            ctx.beginPath(); ctx.arc(px + 20, py + 18, 20 + pulse, 0, Math.PI * 2); ctx.fill();
                            ctx.drawImage(corePng, px, py, T, T);
                        } else {
                            // Ancient carved stone plinth + pulsing cyan core
                            ctx.fillStyle = '#24292e'; ctx.fillRect(px, py, T, T);
                            ctx.fillStyle = '#3f4750'; ctx.fillRect(px + 2, py + 2, T - 4, T - 4);
                            ctx.fillStyle = '#155e75'; ctx.fillRect(px + 5, py + 5, T - 10, T - 10);
                            ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
                            ctx.beginPath(); ctx.arc(px + 20, py + 20, 20 + pulse, 0, Math.PI * 2); ctx.fill();
                            ctx.fillStyle = '#22d3ee'; ctx.fillRect(px + 8 - pulse * 0.3, py + 8 - pulse * 0.3, 24 + pulse * 0.6, 24 + pulse * 0.6);
                            ctx.fillStyle = '#cffafe'; ctx.fillRect(px + 13, py + 13, 14, 14);
                            ctx.fillStyle = '#f0f9ff'; ctx.fillRect(px + 16, py + 16, 6, 6);
                            // Corner brass/stone rivets
                            ctx.fillStyle = '#94a3b8';
                            ctx.fillRect(px + 3, py + 3, 4, 4); ctx.fillRect(px + T - 7, py + 3, 4, 4);
                            ctx.fillRect(px + 3, py + T - 7, 4, 4); ctx.fillRect(px + T - 7, py + T - 7, 4, 4);
                        }
                    } else {
                        // 4-bit N/S/E/W autotiling: merge adjacent walls continuously with zero box borders
                        const wN = isWallTile(x, y - 1);
                        const wS = isWallTile(x, y + 1);
                        const wW = isWallTile(x - 1, y);
                        const wE = isWallTile(x + 1, y);
                        const pal = getWallPalette(t);

                        ctx.drawImage(getAutotileCap(T, t, variant), px, py, T, T);

                        // Exposed N / W / E crisp dark-inked cliff rims (ONLY on edges facing open floor!)
                        if (!wN) {
                            ctx.fillStyle = pal.ink; ctx.fillRect(px, py, T, 2);
                            ctx.fillStyle = pal.rim; ctx.fillRect(px + (wW ? 0 : 2), py + 2, T - (wW ? 0 : 2) - (wE ? 0 : 2), 1);
                            if (variant % 2 === 1) {
                                ctx.fillStyle = pal.mossLo; ctx.fillRect(px + 7, py + 2, 7, 3);
                                ctx.fillStyle = pal.moss; ctx.fillRect(px + 8, py + 2, 5, 2);
                                ctx.fillStyle = pal.mossHi; ctx.fillRect(px + 9, py + 2, 2, 1);
                            }
                        }
                        if (!wW) {
                            ctx.fillStyle = pal.ink; ctx.fillRect(px, py, 2, T);
                            ctx.fillStyle = pal.capHi; ctx.fillRect(px + 2, py + (wN ? 0 : 2), 1, T - (wN ? 0 : 2));
                        }
                        if (!wE) {
                            ctx.fillStyle = pal.ink; ctx.fillRect(px + T - 2, py, 2, T);
                            ctx.fillStyle = pal.capLo; ctx.fillRect(px + T - 3, py + (wN ? 0 : 2), 1, T - (wN ? 0 : 2));
                        }

                        // Crisp dark-inked faceted ore vein clusters blended onto continuous cliff cap
                        drawOreCluster(ctx, px, py, t, seed, runtime.globalTime);

                        // Detailed stratified South-facing cliff bevel ONLY when overlooking open floor
                        if (!wS) {
                            ctx.drawImage(getAutotileCliff(T, t, variant), px, py + T - 16, T, 16);
                            // Hanging roots / vines along south cliff faces
                            if (seed > 0.76 && seed <= 0.87) {
                                const rootsPng = getMinePng('prop-roots');
                                if (rootsPng) ctx.drawImage(rootsPng, px, py + T - 18, T, 24);
                                else drawWallRoots(ctx, px, py, T, seed);
                            }
                            // Wooden mine support beam archway or leaning ladder on cliff edges
                            if ((t === runtime.TILE.STONE || t === runtime.TILE.DIRT) && seed > 0.94) {
                                const beamPng = getMinePng('prop-support-beam');
                                if (beamPng) ctx.drawImage(beamPng, px, py + T - 18, T, 24);
                                else drawTimberSupport(ctx, px, py + T, T);
                            } else if ((t === runtime.TILE.DIRT || t === runtime.TILE.CLAY_WALL) && seed > 0.87 && seed <= 0.895) {
                                drawLeaningLadder(ctx, px, py, T);
                            }
                        }

                        // Mining crack overlay when damaged
                        const ratio = runtime.tileHP[y][x] / d.hp;
                        if (ratio < 0.98) {
                            ctx.strokeStyle = 'rgba(12, 8, 6, 0.85)'; ctx.lineWidth = 2.2; ctx.beginPath();
                            ctx.moveTo(px + 8, py + 6); ctx.lineTo(px + 20, py + 18);
                            if (ratio < 0.6) ctx.lineTo(px + 32, py + 12);
                            if (ratio < 0.35) { ctx.moveTo(px + 20, py + 18); ctx.lineTo(px + 12, py + 32); ctx.moveTo(px + 20, py + 18); ctx.lineTo(px + 29, py + 28); }
                            ctx.stroke();
                            ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)'; ctx.lineWidth = 1; ctx.beginPath();
                            ctx.moveTo(px + 9, py + 6); ctx.lineTo(px + 21, py + 18); ctx.stroke();
                        }
                    }
                }
            }

            // Carved stone dais around central Core pedestal + crackling campfire (non-blocking)
            {
                const cxCore = (Math.floor(runtime.MAP_W / 2) + 0.5) * T;
                const cyCore = (Math.floor(runtime.MAP_H / 2) + 0.5) * T;
                const scx = cxCore + offsetX, scy = cyCore + offsetY;
                if (scx > -viewW / 2 - 140 && scx < viewW / 2 + 140 && scy > -viewH / 2 - 140 && scy < viewH / 2 + 140) {
                    ctx.save();
                    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
                    ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.ellipse(scx, scy + 2, 56, 40, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.ellipse(scx, scy + 2, 36, 26, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.restore();
                    // Rising glowing cyan motes around the Core
                    for (let m = 0; m < 4; m++) {
                        const p = ((runtime.globalTime * 0.55 + m * 0.25) % 1);
                        const mx = scx + Math.sin(runtime.globalTime * 1.8 + m * 1.7) * 18;
                        const my = scy + 8 - p * 36;
                        ctx.fillStyle = `rgba(186, 230, 253, ${(1 - p) * 0.78})`;
                        ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
                    }
                    // Cozy crackling campfire flanking the Core dais
                    drawCampfire(ctx, Math.round(scx + 62), Math.round(scy + 22), runtime.globalTime);
                }
            }

            // Carved stone circular dais around King Slime arena center (subtle, non-blocking)
            {
                const acx = (runtime.arenaCenter.x + 0.5) * T + offsetX;
                const acy = (runtime.arenaCenter.y + 0.5) * T + offsetY;
                if (acx > -viewW / 2 - 180 && acx < viewW / 2 + 180 && acy > -viewH / 2 - 180 && acy < viewH / 2 + 180) {
                    ctx.save();
                    ctx.strokeStyle = 'rgba(168, 162, 158, 0.24)';
                    ctx.lineWidth = 6;
                    ctx.beginPath(); ctx.ellipse(acx, acy, 118, 92, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.strokeStyle = 'rgba(41, 24, 18, 0.45)';
                    ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.ellipse(acx, acy, 112, 86, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath(); ctx.ellipse(acx, acy, 68, 52, 0, 0, Math.PI * 2); ctx.stroke();
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2;
                        ctx.beginPath();
                        ctx.moveTo(acx + Math.cos(a) * 68, acy + Math.sin(a) * 52);
                        ctx.lineTo(acx + Math.cos(a) * 112, acy + Math.sin(a) * 86);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }

            const target = runtime.getActiveMiningTarget();
            if (target) {
                const pTier = runtime.PICKAXES[runtime.player.pickaxeTier]?.tier ?? 0, tTier = runtime.TILE_DATA[runtime.map[target.y][target.x]]?.tier ?? 0;
                const tx = target.x * T + offsetX + 1, ty = target.y * T + offsetY + 1;
                const selColor = tTier > pTier + 1 ? 'rgba(248, 113, 113, 0.92)' : (tTier === pTier + 1 ? 'rgba(251, 146, 60, 0.92)' : 'rgba(253, 224, 71, 0.92)');
                ctx.strokeStyle = selColor; ctx.lineWidth = 2; ctx.strokeRect(tx, ty, T - 2, T - 2);
                ctx.fillStyle = selColor;
                ctx.fillRect(tx - 1, ty - 1, 6, 2); ctx.fillRect(tx - 1, ty - 1, 2, 6);
                ctx.fillRect(tx + T - 7, ty - 1, 6, 2); ctx.fillRect(tx + T - 3, ty - 1, 2, 6);
                ctx.fillRect(tx - 1, ty + T - 3, 6, 2); ctx.fillRect(tx - 1, ty + T - 7, 2, 6);
                ctx.fillRect(tx + T - 7, ty + T - 3, 6, 2); ctx.fillRect(tx + T - 3, ty + T - 7, 2, 6);
            }

            if (runtime.boss && (runtime.boss.state === 'telegraph' || runtime.boss.state === 'jump')) {
                const tx = runtime.boss.targetX + offsetX, ty = runtime.boss.targetY + offsetY, pulse = 0.75 + Math.sin(runtime.globalTime * 18) * 0.25;
                ctx.fillStyle = `rgba(244, 63, 94, ${0.18 * pulse})`; ctx.beginPath(); ctx.arc(tx, ty, 98, 0, Math.PI * 2); ctx.fill();
                const progress = runtime.boss.state === 'telegraph'
                    ? Math.max(0, Math.min(1, 1 - runtime.boss.stateTimer / 1.0))
                    : Math.max(0, Math.min(1, runtime.boss.jumpProgress || 0));
                if (runtime.boss.state === 'telegraph') {
                    ctx.fillStyle = `rgba(251, 113, 133, ${(0.08 + progress * 0.16).toFixed(2)})`;
                    ctx.beginPath(); ctx.arc(tx, ty, 12 + progress * 86, 0, Math.PI * 2); ctx.fill();
                } else {
                    const ringR = Math.max(14, 98 * (1 - progress * 0.78));
                    ctx.strokeStyle = `rgba(253, 224, 71, ${(0.45 + progress * 0.45).toFixed(2)})`;
                    ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(tx, ty, ringR, 0, Math.PI * 2); ctx.stroke();
                }
                ctx.strokeStyle = `rgba(251, 113, 133, ${0.9 * pulse})`; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(tx, ty, 98, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
            }

            for (const sw of runtime.shockwaves) { ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, sw.life / sw.maxLife)})`; ctx.lineWidth = 6 * (sw.life / sw.maxLife); ctx.beginPath(); ctx.arc(sw.x + offsetX, sw.y + offsetY, sw.r, 0, Math.PI * 2); ctx.stroke(); }

            // Torches with PNG sprite + warm animated flame pulse + ambient rising ember sparks
            for (const t of runtime.torches) {
                const tx = Math.floor(t.x + offsetX), ty = Math.floor(t.y + offsetY), f = Math.sin(runtime.globalTime * 12 + t.phase) * 1.5;
                const torchPng = getMinePng('prop-torch');
                if (torchPng) {
                    ctx.drawImage(torchPng, tx - 10, ty - 20, 20, 32);
                    ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
                    ctx.fillRect(tx - 2, ty - 14 + f * 0.4, 4, 4);
                } else {
                    ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.ellipse(tx, ty + 9, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#451a03'; ctx.fillRect(tx - 4, ty - 4, 8, 13);
                    ctx.fillStyle = '#8b5a34'; ctx.fillRect(tx - 2.5, ty - 3, 5, 11);
                    ctx.fillStyle = '#d97706'; ctx.fillRect(tx - 5, ty - 6, 10, 3);
                    ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.arc(tx, ty - 10 + f * 0.4, 5.5, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(tx, ty - 11 + f * 0.6, 4, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fef08a'; ctx.fillRect(tx - 2, ty - 12 + f * 0.5, 4, 4);
                }
                // Rising ember sparks (zero-alloc deterministic)
                for (let e = 0; e < 2; e++) {
                    const p = ((runtime.globalTime * 1.15 + t.phase + e * 0.5) % 1);
                    const ex = tx + Math.sin(runtime.globalTime * 4 + t.phase + e * 3.1) * (4 + p * 3);
                    const ey = ty - 14 - p * 18;
                    ctx.fillStyle = `rgba(253, 224, 71, ${(1 - p) * 0.85})`;
                    ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
                }
            }

            // Glossy shaded Slimes & Boss Minions (PNG-first with crisp hit-flash & fallback)
            for (const s of runtime.slimes) {
                const sxp = Math.floor(s.x + offsetX), syp = Math.floor(s.y + offsetY), sq = Math.sin(s.bouncePhase) * 2.5;
                const sw = (s.isBossMinion ? 22 : 28) + sq, sh = (s.isBossMinion ? 20 : 24) - sq * 0.7;
                const isBlue = !s.isBossMinion && ((Math.floor(s.maxHp) % 2) === 1);
                const sKey = s.isBossMinion ? 'slime-minion' : (isBlue ? 'slime-blue' : 'slime-green');
                const sPng = getMinePng(sKey);
                if (sPng && s.flashTimer <= 0) {
                    ctx.fillStyle = 'rgba(10, 6, 8, 0.52)';
                    ctx.beginPath(); ctx.ellipse(sxp, syp + 9, s.isBossMinion ? 10.5 : 13, 4.8, 0, 0, Math.PI * 2); ctx.fill();
                    const sOut = getOutlinedSprite(sPng, sKey, '#140d10');
                    ctx.drawImage(sOut, Math.round(sxp - sw / 2) - 1, Math.round(syp + 11 - sh) - 1, Math.round(sw) + 2, Math.round(sh) + 2);
                    if (s.hp < s.maxHp) {
                        ctx.fillStyle = '#1c1917'; ctx.fillRect(sxp - 12, syp - sh + 2, 24, 4);
                        ctx.fillStyle = '#f43f5e'; ctx.fillRect(sxp - 11, syp - sh + 3, 22 * Math.max(0, s.hp / s.maxHp), 2);
                    }
                    continue;
                }
                const swF = (s.isBossMinion ? 19 : 23) + sq, shF = (s.isBossMinion ? 14 : 17) - sq * 0.7;
                const outline = isBlue ? '#0c4a6e' : '#064e3b';
                const body = s.flashTimer > 0 ? '#ffffff' : (s.isBossMinion ? '#34d399' : (isBlue ? '#0ea5e9' : '#10b981'));
                const bodyDark = s.flashTimer > 0 ? '#e5e7eb' : (s.isBossMinion ? '#059669' : (isBlue ? '#0284c7' : '#047857'));
                const shine = s.flashTimer > 0 ? '#ffffff' : (s.isBossMinion ? '#d1fae5' : (isBlue ? '#bae6fd' : '#a7f3d0'));
                ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(sxp, syp + 8, s.isBossMinion ? 10 : 12.5, 5, 0, 0, Math.PI * 2); ctx.fill();
                if (s.flashTimer > 0) {
                    const fa = Math.min(1, s.flashTimer / 0.14);
                    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.72 * fa).toFixed(2)})`;
                    ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.ellipse(sxp, syp + 1, swF * 0.65, shF * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
                }
                ctx.fillStyle = s.flashTimer > 0 ? '#ffffff' : outline;
                ctx.beginPath(); ctx.ellipse(sxp, syp + 6 - shF * 0.45, swF * 0.56, shF * 0.58, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = bodyDark;
                ctx.beginPath(); ctx.ellipse(sxp, syp + 6 - shF * 0.42, swF * 0.49, shF * 0.50, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = body;
                ctx.beginPath(); ctx.ellipse(sxp, syp + 5 - shF * 0.48, swF * 0.46, shF * 0.44, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = shine;
                ctx.beginPath(); ctx.ellipse(sxp - swF * 0.18, syp + 5 - shF * 0.72, 3.8, 2.2, -0.3, 0, Math.PI * 2); ctx.fill();
                ctx.fillRect(sxp - swF * 0.28, syp + 5 - shF * 0.56, 2, 2);
                if (s.isBossMinion && s.flashTimer <= 0) {
                    ctx.fillStyle = '#92400e'; ctx.fillRect(sxp - 5, syp + 5 - shF - 6, 10, 5);
                    ctx.fillStyle = '#facc15'; ctx.fillRect(sxp - 4, syp + 5 - shF - 5, 8, 4);
                    ctx.fillStyle = '#fef08a'; ctx.fillRect(sxp - 1, syp + 5 - shF - 7, 2, 2);
                }
                if (s.flashTimer <= 0) {
                    const angry = s.hp < s.maxHp;
                    ctx.fillStyle = outline;
                    ctx.fillRect(sxp - 5, syp - 2, 3, 4); ctx.fillRect(sxp + 2, syp - 2, 3, 4);
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(sxp - 4, syp - 2, 1.5, 1.5); ctx.fillRect(sxp + 3, syp - 2, 1.5, 1.5);
                    if (angry) {
                        // Determined/hurt eyebrows & little frown
                        ctx.fillStyle = outline;
                        ctx.fillRect(sxp - 6, syp - 4, 4, 1);
                        ctx.fillRect(sxp + 2, syp - 4, 4, 1);
                        ctx.fillRect(sxp - 2, syp + 3, 4, 1);
                    } else {
                        // Cute calm smile
                        ctx.fillStyle = outline;
                        ctx.fillRect(sxp - 1, syp + 3, 2, 1);
                    }
                }
                if (s.hp < s.maxHp) {
                    ctx.fillStyle = '#1c1917'; ctx.fillRect(sxp - 12, syp - shF - 10, 24, 4);
                    ctx.fillStyle = '#f43f5e'; ctx.fillRect(sxp - 11, syp - shF - 9, 22 * Math.max(0, s.hp / s.maxHp), 2);
                }
            }

            // King Slime boss with PNG sprite, enraged rim, hit-flash & pulsing shield aura
            if (runtime.boss) {
                const bx = Math.floor(runtime.boss.x + offsetX), byGround = Math.floor(runtime.boss.y + offsetY), by = byGround - Math.floor(runtime.boss.jumpHeight);
                const isTelegraph = runtime.boss.state === 'telegraph';
                const isEnraged = runtime.boss.maxHp > 0 && (runtime.boss.hp / runtime.boss.maxHp) <= 0.45;
                const sq = isTelegraph ? 10 + Math.sin(runtime.globalTime * 28) * 2.5 : Math.sin(runtime.boss.bouncePhase) * 5, bw = 58 + sq, bh = 44 - sq * 0.6;
                const shadowAlpha = isTelegraph ? 0.68 : 0.58;
                ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`; ctx.beginPath(); ctx.ellipse(bx, byGround + 16, Math.max(16, (isTelegraph ? 36 : 32) - runtime.boss.jumpHeight * 0.16), isTelegraph ? 13 : 11, 0, 0, Math.PI * 2); ctx.fill();
                if (isEnraged && runtime.boss.flashTimer <= 0) {
                    const ep = 0.5 + 0.5 * Math.sin(runtime.globalTime * 9);
                    ctx.save();
                    ctx.strokeStyle = `rgba(244, 63, 94, ${(0.38 + ep * 0.36).toFixed(2)})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.ellipse(bx, byGround + 16, 38 + ep * 4, 15 + ep * 2, 0, 0, Math.PI * 2); ctx.stroke();
                    ctx.restore();
                }
                const bossPng = getMinePng('king-slime');
                if (bossPng && runtime.boss.flashTimer <= 0) {
                    const drawW = Math.round(72 + sq * 0.9);
                    const drawH = Math.round(76 - sq * 0.6);
                    const bossOut = getOutlinedSprite(bossPng, 'king-slime', isEnraged ? '#2a080d' : '#140d10');
                    ctx.drawImage(bossOut, Math.round(bx - drawW / 2) - 1, Math.round(by + 26 - drawH) - 1, drawW + 2, drawH + 2);
                } else {
                    if (runtime.boss.flashTimer > 0) {
                        const ba = Math.min(1, runtime.boss.flashTimer / 0.14);
                        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.82 * ba).toFixed(2)})`;
                        ctx.lineWidth = 3.5;
                        ctx.beginPath(); ctx.ellipse(bx, by - 4, bw * 0.62, bh * 0.67, 0, 0, Math.PI * 2); ctx.stroke();
                    }
                    const outline = runtime.boss.flashTimer > 0 ? '#ffffff' : (isEnraged ? '#450a0a' : '#022c22');
                    const bodyDark = runtime.boss.flashTimer > 0 ? '#fef9c3' : (isEnraged ? '#065f46' : '#047857');
                    const bodyMid = runtime.boss.flashTimer > 0 ? '#ffffff' : (isEnraged ? '#059669' : '#10b981');
                    const bodyShine = runtime.boss.flashTimer > 0 ? '#ffffff' : (isEnraged ? '#fecdd3' : '#a7f3d0');
                    ctx.fillStyle = outline; ctx.beginPath(); ctx.ellipse(bx, by + 14 - bh * 0.45, bw * 0.55, bh * 0.56, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = bodyDark; ctx.beginPath(); ctx.ellipse(bx, by + 14 - bh * 0.43, bw * 0.50, bh * 0.50, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = bodyMid; ctx.beginPath(); ctx.ellipse(bx, by + 12 - bh * 0.48, bw * 0.45, bh * 0.43, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = bodyShine;
                    ctx.beginPath(); ctx.ellipse(bx - bw * 0.2, by + 12 - bh * 0.72, 9, 4.5, -0.35, 0, Math.PI * 2); ctx.fill();
                    ctx.beginPath(); ctx.ellipse(bx - bw * 0.3, by + 14 - bh * 0.52, 3.5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
                    if (runtime.boss.flashTimer <= 0) {
                        ctx.fillStyle = outline; ctx.fillRect(bx - 14, by - 6, 10, 11); ctx.fillRect(bx + 4, by - 6, 10, 11);
                        ctx.fillStyle = isEnraged ? '#fecdd3' : '#fef08a'; ctx.fillRect(bx - 13, by - 5, 8, 9); ctx.fillRect(bx + 5, by - 5, 8, 9);
                        ctx.fillStyle = isEnraged ? '#e11d48' : '#f43f5e'; ctx.fillRect(bx - 11, by - 2, 4, 4); ctx.fillRect(bx + 7, by - 2, 4, 4);
                        ctx.fillStyle = outline; ctx.fillRect(bx - 14, by - 8, 9, 2); ctx.fillRect(bx + 5, by - 8, 9, 2);
                    }
                    const crownY = by + 14 - bh - 18;
                    ctx.fillStyle = '#78350f'; ctx.fillRect(bx - 17, crownY + 7, 34, 10);
                    ctx.fillRect(bx - 17, crownY - 1, 9, 10); ctx.fillRect(bx - 5, crownY - 4, 10, 13); ctx.fillRect(bx + 8, crownY - 1, 9, 10);
                    ctx.fillStyle = '#eab308'; ctx.fillRect(bx - 16, crownY + 8, 32, 8);
                    ctx.fillRect(bx - 16, crownY, 7, 10); ctx.fillRect(bx - 4, crownY - 3, 8, 13); ctx.fillRect(bx + 9, crownY, 7, 10);
                    ctx.fillStyle = '#fef08a'; ctx.fillRect(bx - 15, crownY + 8, 30, 2); ctx.fillRect(bx - 2, crownY + 2, 4, 4);
                    ctx.fillStyle = '#f43f5e'; ctx.fillRect(bx - 13, crownY + 10, 4, 4); ctx.fillRect(bx + 9, crownY + 10, 4, 4);
                }
                if (runtime.hasBossMinionsAlive()) {
                    const sp = 0.75 + Math.sin(runtime.globalTime * 10) * 0.25;
                    ctx.save();
                    const auraR = 46 + Math.sin(runtime.globalTime * 6) * 2.5;
                    ctx.strokeStyle = `rgba(34, 211, 238, ${sp})`;
                    ctx.fillStyle = `rgba(52, 211, 153, ${0.14 * sp})`;
                    ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.arc(bx, by - 4, auraR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = `rgba(207, 250, 254, ${(0.5 * sp).toFixed(2)})`;
                    ctx.lineWidth = 1.5;
                    ctx.setLineDash([10, 8]);
                    ctx.beginPath(); ctx.arc(bx, by - 4, auraR + 6, runtime.globalTime, runtime.globalTime + Math.PI * 2); ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.restore();
                }
            }

            runtime.drawPlayerSprite(offsetX, offsetY);
            for (const p of runtime.particles) {
                const a = Math.max(0, p.life / p.maxLife);
                const pxp = p.x + offsetX - p.size / 2;
                const pyp = p.y + offsetY - p.size / 2;
                ctx.globalAlpha = a;
                ctx.fillStyle = p.color;
                ctx.fillRect(pxp, pyp, p.size, p.size);
                if (a > 0.55 && p.size >= 2.5) {
                    ctx.fillStyle = '#fffef0';
                    ctx.fillRect(pxp + p.size * 0.25, pyp + p.size * 0.25, p.size * 0.5, p.size * 0.5);
                }
            }
            ctx.globalAlpha = 1;
            ctx.restore();

            // Moody cavern darkness layer (0.68 opacity outside tight torch/campfire/core pools)
            const toScreenX = (wx) => (wx + offsetX) * zoom + halfW;
            const toScreenY = (wy) => (wy + offsetY) * zoom + halfH;
            runtime.lightCtx.globalCompositeOperation = 'source-over';
            runtime.lightCtx.clearRect(0, 0, runtime.lightCanvas.width, runtime.lightCanvas.height);
            runtime.lightCtx.fillStyle = 'rgba(6, 5, 9, 0.68)';
            runtime.lightCtx.fillRect(0, 0, runtime.lightCanvas.width, runtime.lightCanvas.height);
            runtime.lightCtx.globalCompositeOperation = 'destination-out';
            const punchLight = (wx, wy, r) => {
                const lx = toScreenX(wx), ly = toScreenY(wy), lr = r * zoom;
                if (lx < -lr || lx > w + lr || ly < -lr || ly > h + lr) return;
                const g = runtime.lightCtx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
                g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                runtime.lightCtx.fillStyle = g; runtime.lightCtx.beginPath(); runtime.lightCtx.arc(lx, ly, lr, 0, Math.PI * 2); runtime.lightCtx.fill();
            };
            const coreX = (Math.floor(runtime.MAP_W / 2) + 0.5) * T;
            const coreY = (Math.floor(runtime.MAP_H / 2) + 0.5) * T;
            const fireX = coreX + 62;
            const fireY = coreY + 22;
            const arenaX = (runtime.arenaCenter.x + 0.5) * T;
            const arenaY = (runtime.arenaCenter.y + 0.5) * T;
            const pdx = runtime.player.dir?.x || 0;
            const pdy = runtime.player.dir?.y ?? 1;
            punchLight(runtime.player.x, runtime.player.y, 138 + Math.sin(runtime.globalTime * 4) * 4);
            punchLight(runtime.player.x + pdx * 36, runtime.player.y + pdy * 36, 86);
            punchLight(coreX, coreY, 155);
            punchLight(fireX, fireY, 128 + Math.sin(runtime.globalTime * 12) * 5);
            punchLight(arenaX, arenaY, 135);
            for (const t of runtime.torches) punchLight(t.x, t.y, 110 + Math.sin(runtime.globalTime * 10 + t.phase) * 5);
            if (runtime.boss) punchLight(runtime.boss.x, runtime.boss.y, 128);
            ctx.drawImage(runtime.lightCanvas, 0, 0);

            // Soft cavern edge vignette to sharpen warm-vs-dark focal contrast
            const vg = ctx.createRadialGradient(halfW, halfH, Math.min(w, h) * 0.22, halfW, halfH, Math.max(w, h) * 0.64);
            vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
            vg.addColorStop(1, 'rgba(4, 3, 7, 0.42)');
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, w, h);

            // Focused warm radial torch, Core, and boss-ring glow halos (additive 'lighter' pass)
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const drawGlow = (wx, wy, r, rgba0, rgbaMid = null) => {
                const lx = toScreenX(wx), ly = toScreenY(wy), lr = r * zoom;
                if (lx < -lr || lx > w + lr || ly < -lr || ly > h + lr) return;
                const g = ctx.createRadialGradient(lx, ly, lr * 0.04, lx, ly, lr);
                g.addColorStop(0, rgba0);
                if (rgbaMid) g.addColorStop(0.40, rgbaMid);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
            };
            drawGlow(runtime.player.x, runtime.player.y - 10, 84 + Math.sin(runtime.globalTime * 4) * 3, 'rgba(255, 182, 56, 0.15)', 'rgba(232, 100, 31, 0.05)');
            drawGlow(runtime.player.x + pdx * 34, runtime.player.y - 8 + pdy * 34, 52, 'rgba(255, 246, 196, 0.10)', 'rgba(255, 182, 56, 0.03)');
            drawGlow(coreX, coreY, 108 + Math.sin(runtime.globalTime * 3.5) * 4, 'rgba(82, 236, 255, 0.24)', 'rgba(37, 130, 255, 0.09)');
            drawGlow(fireX, fireY - 8, 102 + Math.sin(runtime.globalTime * 12) * 5, 'rgba(255, 182, 56, 0.27)', 'rgba(232, 100, 31, 0.10)');
            const bossEnraged = runtime.boss && runtime.boss.maxHp > 0 && (runtime.boss.hp / runtime.boss.maxHp) <= 0.45;
            drawGlow(arenaX, arenaY, 105 + Math.sin(runtime.globalTime * 2.4) * 4, bossEnraged ? 'rgba(244, 63, 94, 0.20)' : 'rgba(111, 140, 60, 0.16)', bossEnraged ? 'rgba(251, 113, 133, 0.07)' : 'rgba(232, 100, 31, 0.05)');
            for (const t of runtime.torches) {
                const flick = Math.sin(runtime.globalTime * 10 + t.phase) * 4;
                drawGlow(t.x, t.y - 10, 88 + flick, 'rgba(255, 182, 56, 0.24)', 'rgba(232, 100, 31, 0.09)');
            }
            ctx.restore();

            // Crisp outlined floating damage / drop text (screen space for sharp legibility)
            ctx.font = 'bold 12px Inter, sans-serif'; ctx.textAlign = 'center';
            for (const f of runtime.floatingDrops) {
                const fx = toScreenX(f.x), fy = toScreenY(f.y);
                ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12, 8, 6, 0.9)';
                ctx.strokeText(f.text, fx, fy);
                ctx.fillStyle = f.color;
                ctx.fillText(f.text, fx, fy);
            }
            ctx.globalAlpha = 1;
        } catch (err) { console.error('Draw error:', err); }

    };

    runtime.gameLoop = function(ts) {

        if (runtime.canvas.width <= 0 || runtime.canvas.height <= 0) runtime.resizeCanvas();
        if (runtime.syncMinePointer) runtime.syncMinePointer();
        const dt = Math.min(0.05, (ts - runtime.lastTime) / 1000 || 0); runtime.lastTime = ts;
        runtime.update(dt); runtime.draw(); requestAnimationFrame(runtime.gameLoop);

    };

    window.addEventListener('resize', runtime.resizeCanvas);
}
