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

    // Small decorative Mine props (strictly non-blocking & deterministic, grouped along walls/paths)
    function drawMineProp(ctx, tx, ty, px, py, T, seed, time) {
        const wallN = isSolidAt(tx, ty - 1);
        const wallS = isSolidAt(tx, ty + 1);
        const wallW = isSolidAt(tx - 1, ty);
        const wallE = isSolidAt(tx + 1, ty);
        const wallAdj = wallN || wallS || wallW || wallE;
        const floorW = !wallW && tx > 0;
        const floorE = !wallE && tx < runtime.MAP_W - 1;
        const floorN = !wallN && ty > 0;
        const floorS = !wallS && ty < runtime.MAP_H - 1;

        // Connected minecart rail tracks along open horizontal/vertical corridors
        const hTrack = (ty % 5 === 1) && (floorW || floorE) && seed > 0.56 && seed <= 0.86;
        const vTrack = !hTrack && (tx % 7 === 2) && (floorN || floorS) && seed > 0.62 && seed <= 0.84;
        if (hTrack || vTrack) {
            const rPng = getMinePng(hTrack ? 'prop-rail-h' : 'prop-rail-v');
            if (rPng) ctx.drawImage(rPng, Math.round(px), Math.round(py), T, T);
            else if (hTrack) {
                ctx.fillStyle = '#4e3522'; for (let rx = 4; rx < T - 2; rx += 8) ctx.fillRect(px + rx, py + 12, 4, 16);
                ctx.fillStyle = '#6c7278'; ctx.fillRect(px + 2, py + 14, T - 4, 2); ctx.fillRect(px + 2, py + 24, T - 4, 2);
                ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px + 2, py + 14, T - 4, 1); ctx.fillRect(px + 2, py + 24, T - 4, 1);
            } else {
                ctx.fillStyle = '#4e3522'; for (let ry = 4; ry < T - 2; ry += 8) ctx.fillRect(px + 12, py + ry, 16, 4);
                ctx.fillStyle = '#6c7278'; ctx.fillRect(px + 14, py + 2, 2, T - 4); ctx.fillRect(px + 24, py + 2, 2, T - 4);
                ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px + 14, py + 2, 1, T - 4); ctx.fillRect(px + 24, py + 2, 1, T - 4);
            }
            if (seed > 0.79) {
                const mcPng = getMinePng('prop-minecart');
                if (mcPng) ctx.drawImage(mcPng, Math.round(px + 4), Math.round(py + 5), 32, 28);
            }
            return;
        }

        // Water puddle with shimmering teal ripples (+ optional PNG wooden bridge)
        if (seed > 0.945 && !isSolidAt(tx, ty)) {
            const wave = Math.sin(time * 2.8 + tx * 0.9 + ty * 0.7) * 1.4;
            ctx.fillStyle = '#0f2f38';
            ctx.beginPath();
            ctx.ellipse(px + 20, py + 22, 16, 10, 0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1b5563';
            ctx.beginPath();
            ctx.ellipse(px + 20, py + 21, 13, 7.5, 0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(125, 211, 252, 0.48)';
            ctx.fillRect(px + 12 + wave, py + 18, 9, 2);
            ctx.fillRect(px + 21 - wave * 0.6, py + 23, 6, 1.5);
            if (seed > 0.972) {
                const brPng = getMinePng('prop-bridge');
                if (brPng) ctx.drawImage(brPng, Math.round(px), Math.round(py + 6), 40, 28);
                else {
                    ctx.fillStyle = '#5a3a22'; ctx.fillRect(px + 8, py + 12, 24, 16);
                    ctx.fillStyle = '#8b5e38'; for (let i = 0; i < 4; i++) ctx.fillRect(px + 9 + i * 6, py + 13, 4.5, 14);
                    ctx.fillStyle = '#3b2414'; ctx.fillRect(px + 8, py + 11, 24, 2); ctx.fillRect(px + 8, py + 27, 24, 2);
                }
            }
            return;
        }

        // Glowing crystal cluster nestled along walls (blue, amber, or green)
        if ((wallAdj && seed > 0.87 && seed <= 0.945) || seed > 0.922) {
            const pick = (tx + ty) % 3;
            const cName = pick === 0 ? 'prop-crystal-amber' : (pick === 1 ? 'prop-crystal-blue' : 'prop-crystal-green');
            const glowCol = pick === 0 ? '251,191,36' : (pick === 1 ? '56,189,248' : '52,211,153');
            const pulse = 0.34 + 0.16 * Math.sin(time * 2.6 + tx + ty);
            ctx.fillStyle = `rgba(${glowCol},${pulse.toFixed(2)})`;
            ctx.beginPath(); ctx.ellipse(px + 20, py + 29, 16, 8.5, 0, 0, Math.PI * 2); ctx.fill();
            const cPng = getMinePng(cName);
            if (cPng) { ctx.drawImage(cPng, Math.round(px + 4), Math.round(py + 1), 32, 36); return; }
            const main = pick === 0 ? '#f59e0b' : (pick === 1 ? '#38bdf8' : '#34d399');
            const hi = pick === 0 ? '#fef08a' : (pick === 1 ? '#e0f2fe' : '#d1fae5');
            const lo = pick === 0 ? '#92400e' : (pick === 1 ? '#0369a1' : '#047857');
            ctx.fillStyle = '#3a3430'; ctx.fillRect(px + 13, py + 25, 14, 5);
            ctx.fillStyle = lo; ctx.beginPath(); ctx.moveTo(px + 15, py + 27); ctx.lineTo(px + 12, py + 17); ctx.lineTo(px + 19, py + 25); ctx.fill();
            ctx.fillStyle = main; ctx.beginPath(); ctx.moveTo(px + 20, py + 27); ctx.lineTo(px + 18, py + 12); ctx.lineTo(px + 24, py + 15); ctx.lineTo(px + 25, py + 27); ctx.fill();
            ctx.fillStyle = hi; ctx.fillRect(px + 19, py + 14, 2, 7);
            return;
        }

        // Small wooden crate or clay jar tucked beside solid walls
        if (wallAdj && seed > 0.80 && seed <= 0.87) {
            if (((tx + ty) & 1) === 0) {
                const jarPng = getMinePng('prop-jar');
                if (jarPng) { ctx.drawImage(jarPng, Math.round(px + 8), Math.round(py + 8), 24, 28); return; }
            }
            const cratePng = getMinePng('prop-crate');
            if (cratePng) { ctx.drawImage(cratePng, Math.round(px + 6), Math.round(py + 8), 28, 28); return; }
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px + 11, py + 26, 18, 4);
            ctx.fillStyle = '#5c3820'; ctx.fillRect(px + 12, py + 14, 16, 14);
            ctx.fillStyle = '#8b5a34'; ctx.fillRect(px + 13, py + 15, 14, 11);
            ctx.fillStyle = '#a47148'; ctx.fillRect(px + 13, py + 15, 14, 3);
            ctx.strokeStyle = '#472916'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(px + 13, py + 15); ctx.lineTo(px + 27, py + 26); ctx.stroke();
            ctx.strokeRect(px + 12.5, py + 14.5, 15, 13);
            return;
        }

        // Tiny mushroom cluster (warm brown/cream or rare glowing cyan)
        if ((wallAdj && seed > 0.72 && seed <= 0.80) || (seed > 0.86 && seed <= 0.90)) {
            const glowShroom = seed > 0.87 || (wallAdj && seed > 0.77);
            const mPng = getMinePng(glowShroom ? 'prop-mushrooms-glow' : 'prop-mushrooms');
            if (mPng) { ctx.drawImage(mPng, Math.round(px + 6), Math.round(py + 10), 28, 24); return; }
            const cap = glowShroom ? '#38bdf8' : '#b45309';
            const capHi = glowShroom ? '#e0f2fe' : '#fde68a';
            const drawShroom = (mx, my, r) => {
                ctx.fillStyle = '#e7d5bc'; ctx.fillRect(mx - 1, my, 3, 4);
                ctx.fillStyle = cap; ctx.beginPath(); ctx.ellipse(mx + 0.5, my, r, r * 0.65, 0, Math.PI, Math.PI * 2); ctx.fill();
                ctx.fillRect(mx - r + 0.5, my - 1, r * 2, 2);
                ctx.fillStyle = capHi; ctx.fillRect(mx - 1, my - Math.ceil(r * 0.4), 2, 1.5);
            };
            drawShroom(px + 13, py + 24, 4);
            drawShroom(px + 21, py + 27, 3);
            if (seed > 0.838) drawShroom(px + 17, py + 28, 2.5);
        }
    }

    function drawTimberSupport(ctx, px, py, T) {
        // Subtle wooden beam/post flanking the front edge of a solid wall above a floor
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(px + 3, py - 2, 7, 5);
        ctx.fillRect(px + T - 10, py - 2, 7, 5);
        ctx.fillStyle = '#4a2b16';
        ctx.fillRect(px + 4, py - 14, 5, 16);
        ctx.fillRect(px + T - 9, py - 14, 5, 16);
        ctx.fillRect(px + 2, py - 16, T - 4, 4);
        ctx.fillStyle = '#8b5a34';
        ctx.fillRect(px + 5, py - 13, 3, 14);
        ctx.fillRect(px + T - 8, py - 13, 3, 14);
        ctx.fillRect(px + 3, py - 15, T - 6, 2);
    }

    function drawWallRoots(ctx, px, py, T, seed) {
        // Delicate creeping roots draped down a wall face
        ctx.strokeStyle = seed > 0.5 ? '#5c3f26' : '#4a311e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + T - 12);
        ctx.quadraticCurveTo(px + 12, py + T - 5, px + 10, py + T + 3);
        ctx.moveTo(px + 28, py + T - 11);
        ctx.quadraticCurveTo(px + 24, py + T - 4, px + 26, py + T + 4);
        ctx.stroke();
        ctx.strokeStyle = '#7c5636';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + T - 12);
        ctx.quadraticCurveTo(px + 11, py + T - 6, px + 10, py + T + 1);
        ctx.stroke();
    }

    runtime.getMineZoom = function() {
        const w = runtime.canvas?.width || window.innerWidth || 1280;
        return w < 640 ? 1.45 : 1.75;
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
        'core-cube', 'player-miner',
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
        const minerPng = runtime.mpState.scene === 'mine' ? getMinePng('player-miner') : null;
        if (minerPng) {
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
        if (runtime.mpState.scene === 'mine' && (runtime.mouse.leftDown || runtime.touchMine.canvasActive || runtime.touchMine.buttonHeld) && (runtime.getActiveMiningTarget() || runtime.findAttackableEnemy())) {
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
                runtime.drawTown(0, 0);
                if (runtime.mpState.scene === 'town') runtime.drawPlayerSprite(0, 0);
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
                        const floorKey = `${t === runtime.TILE.CLAY_FLOOR ? 'floor-clay' : 'floor-dirt'}-${variant}`;
                        const floorPng = getMinePng(floorKey);
                        ctx.drawImage(floorPng || getMineTileSprite(t, variant), px, py, T, T);

                        // Ambient occlusion shadows cast onto floors by adjacent solid walls
                        if (isSolidAt(x, y - 1)) {
                            const sg = ctx.createLinearGradient(0, py, 0, py + 11);
                            sg.addColorStop(0, 'rgba(10, 6, 4, 0.56)');
                            sg.addColorStop(1, 'rgba(10, 6, 4, 0)');
                            ctx.fillStyle = sg; ctx.fillRect(px, py, T, 11);
                        }
                        if (isSolidAt(x - 1, y)) {
                            ctx.fillStyle = 'rgba(10, 6, 4, 0.24)'; ctx.fillRect(px, py, 5, T);
                        }
                        if (isSolidAt(x + 1, y)) {
                            ctx.fillStyle = 'rgba(10, 6, 4, 0.18)'; ctx.fillRect(px + T - 4, py, 4, T);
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
                        const southExposed = !isSolidAt(x, y + 1);
                        const wKey = WALL_KEY_BY_TILE[t];
                        const wallPng = wKey ? getMinePng(`wall-${wKey}-${southExposed ? 'cliff' : 'top'}`) : null;
                        ctx.drawImage(wallPng || getMineTileSprite(t, variant), px, py, T, T);

                        // Subtle creeping roots on wall faces bordering open floor
                        if (southExposed && seed > 0.78 && seed <= 0.90) {
                            const rootsPng = getMinePng('prop-roots');
                            if (rootsPng) ctx.drawImage(rootsPng, px, py + T - 18, T, 24);
                            else drawWallRoots(ctx, px, py, T, seed);
                        }
                        // Rare wooden support beam archway flanking floor edge
                        if ((t === runtime.TILE.STONE || t === runtime.TILE.DIRT) && southExposed && seed > 0.94) {
                            const beamPng = getMinePng('prop-support-beam');
                            if (beamPng) ctx.drawImage(beamPng, px, py + T - 18, T, 24);
                            else drawTimberSupport(ctx, px, py + T, T);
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
                const sPng = getMinePng(s.isBossMinion ? 'slime-minion' : (isBlue ? 'slime-blue' : 'slime-green'));
                if (sPng && s.flashTimer <= 0) {
                    ctx.drawImage(sPng, Math.round(sxp - sw / 2), Math.round(syp + 11 - sh), Math.round(sw), Math.round(sh));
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
                    ctx.fillStyle = outline; ctx.fillRect(sxp - 5, syp - 2, 3, 4); ctx.fillRect(sxp + 2, syp - 2, 3, 4);
                    ctx.fillStyle = '#fff'; ctx.fillRect(sxp - 4, syp - 2, 1.5, 1.5); ctx.fillRect(sxp + 3, syp - 2, 1.5, 1.5);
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
                const shadowAlpha = isTelegraph ? 0.64 : 0.48;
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
                    ctx.drawImage(bossPng, Math.round(bx - drawW / 2), Math.round(by + 26 - drawH), drawW, drawH);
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
                ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x + offsetX - p.size / 2, p.y + offsetY - p.size / 2, p.size, p.size);
            }
            ctx.globalAlpha = 1;
            ctx.restore();

            // Lighting darkness layer (preserved 0.42 opacity, crisp full-res screen space)
            const toScreenX = (wx) => (wx + offsetX) * zoom + halfW;
            const toScreenY = (wy) => (wy + offsetY) * zoom + halfH;
            runtime.lightCtx.globalCompositeOperation = 'source-over';
            runtime.lightCtx.clearRect(0, 0, runtime.lightCanvas.width, runtime.lightCanvas.height);
            runtime.lightCtx.fillStyle = 'rgba(12, 8, 6, 0.42)';
            runtime.lightCtx.fillRect(0, 0, runtime.lightCanvas.width, runtime.lightCanvas.height);
            runtime.lightCtx.globalCompositeOperation = 'destination-out';
            const punchLight = (wx, wy, r) => {
                const lx = toScreenX(wx), ly = toScreenY(wy), lr = r * zoom;
                const g = runtime.lightCtx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
                g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                runtime.lightCtx.fillStyle = g; runtime.lightCtx.beginPath(); runtime.lightCtx.arc(lx, ly, lr, 0, Math.PI * 2); runtime.lightCtx.fill();
            };
            const coreX = (Math.floor(runtime.MAP_W / 2) + 0.5) * T;
            const coreY = (Math.floor(runtime.MAP_H / 2) + 0.5) * T;
            const arenaX = (runtime.arenaCenter.x + 0.5) * T;
            const arenaY = (runtime.arenaCenter.y + 0.5) * T;
            punchLight(runtime.player.x, runtime.player.y, 195 + Math.sin(runtime.globalTime * 4) * 6);
            punchLight(coreX, coreY, 215);
            punchLight(arenaX, arenaY, 190);
            for (const t of runtime.torches) punchLight(t.x, t.y, 155 + Math.sin(runtime.globalTime * 10 + t.phase) * 7);
            if (runtime.boss) punchLight(runtime.boss.x, runtime.boss.y, 175);
            ctx.drawImage(runtime.lightCanvas, 0, 0);

            // Soft cavern edge vignette to sharpen warm-vs-dark focal contrast
            const vg = ctx.createRadialGradient(halfW, halfH, Math.min(w, h) * 0.28, halfW, halfH, Math.max(w, h) * 0.68);
            vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
            vg.addColorStop(1, 'rgba(8, 5, 4, 0.22)');
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, w, h);

            // Strengthened warm radial torch, Core, and boss-ring glow halos (additive 'lighter' pass)
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const drawGlow = (wx, wy, r, rgba0, rgbaMid = null) => {
                const lx = toScreenX(wx), ly = toScreenY(wy), lr = r * zoom;
                if (lx < -lr || lx > w + lr || ly < -lr || ly > h + lr) return;
                const g = ctx.createRadialGradient(lx, ly, lr * 0.04, lx, ly, lr);
                g.addColorStop(0, rgba0);
                if (rgbaMid) g.addColorStop(0.42, rgbaMid);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
            };
            drawGlow(runtime.player.x, runtime.player.y - 10, 125 + Math.sin(runtime.globalTime * 4) * 5, 'rgba(255, 208, 110, 0.24)', 'rgba(217, 119, 6, 0.09)');
            drawGlow(coreX, coreY, 155 + Math.sin(runtime.globalTime * 3.5) * 6, 'rgba(56, 189, 248, 0.32)', 'rgba(14, 165, 233, 0.14)');
            const bossEnraged = runtime.boss && runtime.boss.maxHp > 0 && (runtime.boss.hp / runtime.boss.maxHp) <= 0.45;
            drawGlow(arenaX, arenaY, 150 + Math.sin(runtime.globalTime * 2.4) * 5, bossEnraged ? 'rgba(244, 63, 94, 0.28)' : 'rgba(52, 211, 153, 0.24)', bossEnraged ? 'rgba(251, 113, 133, 0.10)' : 'rgba(245, 158, 11, 0.08)');
            for (const t of runtime.torches) {
                const flick = Math.sin(runtime.globalTime * 10 + t.phase) * 7;
                drawGlow(t.x, t.y - 10, 135 + flick, 'rgba(255, 198, 92, 0.36)', 'rgba(234, 88, 12, 0.18)');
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
