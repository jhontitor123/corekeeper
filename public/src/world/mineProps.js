// Destructible mine props (crates / pots) and telegraphed hazard tiles.
// Strictly mine-instance only: spawn helpers clear themselves and refuse to place anything in Town Lobby.

export const PROP_CONFIG = {
    crate: {
        hp: 2,
        radius: 13,
        hitbox: 'aabb',
        half: 13,
        lootTable: [
            { dirt: 1, torches: 1 },
            { stone: 2 },
            { ore: 1 }
        ]
    },
    pot: {
        hp: 1,
        radius: 11,
        hitbox: 'circle',
        lootTable: [
            { gel: 2 },
            { torches: 1 },
            { dirt: 2 }
        ]
    }
};

export const HAZARD_CONFIG = {
    idleSec: 0.4,
    telegraphSec: 1.2,
    activeSec: 0.55,
    cooldownSec: 2.4,
    radius: 15,
    damage: 12,
    knockStrength: 180,
    maxCount: 5
};

const PROP_KINDS = Object.keys(PROP_CONFIG);

export function isMineScene(state) {
    return state?.mpState?.scene === 'mine';
}

function isFloorTileAt(runtime, tx, ty) {
    if (!runtime || !Array.isArray(runtime.map) || !runtime.map[ty]) return false;
    const t = runtime.map[ty][tx];
    const TILE = runtime.TILE || {};
    return t === TILE.FLOOR || t === TILE.CLAY_FLOOR;
}

function pickLoot(cfg, rng) {
    const table = cfg.lootTable;
    const idx = Math.min(table.length - 1, Math.max(0, Math.floor(rng() * table.length)));
    return { ...table[idx] };
}

export function getPropAabb(prop) {
    const hb = prop?.hitbox || {};
    if (hb.type === 'circle') {
        const r = Number.isFinite(hb.radius) ? hb.radius : (Number(prop?.radius) || 0);
        return { left: prop.x - r, top: prop.y - r, right: prop.x + r, bottom: prop.y + r };
    }
    const h = Number.isFinite(hb.half) ? hb.half : (Number(prop?.radius) || 0);
    return { left: prop.x - h, top: prop.y - h, right: prop.x + h, bottom: prop.y + h };
}

export function circleIntersectsAabb(cx, cy, radius, box) {
    if (!box) return false;
    const r = Math.max(0, Number(radius) || 0);
    const nx = Math.max(box.left, Math.min(cx, box.right));
    const ny = Math.max(box.top, Math.min(cy, box.bottom));
    return Math.hypot(cx - nx, cy - ny) <= r;
}

export function propHitTest(prop, cx, cy, radius) {
    if (!prop) return false;
    const r = Math.max(0, Number(radius) || 0);
    if (prop.hitbox?.type === 'circle') {
        const pr = Number.isFinite(prop.hitbox.radius) ? prop.hitbox.radius : (Number(prop.radius) || 0);
        return Math.hypot(cx - prop.x, cy - prop.y) <= r + pr;
    }
    return circleIntersectsAabb(cx, cy, r, getPropAabb(prop));
}

/**
 * Pure-ish generator of mine props on floor tiles away from the Core and map edges.
 * Deterministic given a seeded `rng`.
 */
export function generateMineProps(runtime, { rng = Math.random, maxProps = 8 } = {}) {
    const out = [];
    const MAP_W = runtime?.MAP_W || 0, MAP_H = runtime?.MAP_H || 0, TILE_SIZE = runtime?.TILE_SIZE || 40;
    if (!MAP_W || !MAP_H || !runtime?.map) return out;
    const cx = Math.floor(MAP_W / 2), cy = Math.floor(MAP_H / 2);
    let attempts = 0;
    while (out.length < maxProps && attempts < 420) {
        attempts++;
        const tx = 2 + Math.floor(rng() * (MAP_W - 4));
        const ty = 2 + Math.floor(rng() * (MAP_H - 4));
        if (Math.hypot(tx - cx, ty - cy) < 4) continue;
        if (!isFloorTileAt(runtime, tx, ty)) continue;
        if (!isFloorTileAt(runtime, tx + 1, ty) && !isFloorTileAt(runtime, tx, ty + 1)) continue;
        const x = (tx + 0.5) * TILE_SIZE, y = (ty + 0.5) * TILE_SIZE;
        if (out.some(p => Math.hypot(p.x - x, p.y - y) < TILE_SIZE * 1.5)) continue;
        const kind = PROP_KINDS[Math.floor(rng() * PROP_KINDS.length)] || 'crate';
        const cfg = PROP_CONFIG[kind];
        out.push({
            id: `prop_${out.length + 1}`,
            kind,
            x,
            y,
            tileX: tx,
            tileY: ty,
            radius: cfg.radius,
            hitbox: cfg.hitbox === 'aabb'
                ? { type: 'aabb', half: cfg.half }
                : { type: 'circle', radius: cfg.radius },
            hp: cfg.hp,
            maxHp: cfg.hp,
            loot: pickLoot(cfg, rng)
        });
    }
    return out;
}

export function clearMineInteractables(runtime) {
    if (!runtime) return;
    runtime.mineProps = [];
    runtime.hazardTiles = [];
}

export function spawnMineProps(runtime, opts = {}) {
    if (!runtime) return [];
    if (!isMineScene(runtime)) {
        runtime.mineProps = [];
        return runtime.mineProps;
    }
    runtime.mineProps = generateMineProps(runtime, opts);
    return runtime.mineProps;
}

export function spawnHazardTiles(runtime, { rng = Math.random, count = HAZARD_CONFIG.maxCount } = {}) {
    if (!runtime) return [];
    if (!isMineScene(runtime)) {
        runtime.hazardTiles = [];
        return runtime.hazardTiles;
    }
    const MAP_W = runtime.MAP_W || 0, MAP_H = runtime.MAP_H || 0, TILE_SIZE = runtime.TILE_SIZE || 40;
    const out = [];
    const cx = Math.floor(MAP_W / 2), cy = Math.floor(MAP_H / 2);
    let attempts = 0;
    while (out.length < count && attempts < 420) {
        attempts++;
        const tx = 2 + Math.floor(rng() * (MAP_W - 4));
        const ty = 2 + Math.floor(rng() * (MAP_H - 4));
        if (Math.hypot(tx - cx, ty - cy) < 5) continue;
        if (!isFloorTileAt(runtime, tx, ty)) continue;
        const x = (tx + 0.5) * TILE_SIZE, y = (ty + 0.5) * TILE_SIZE;
        if (out.some(h => Math.hypot(h.x - x, h.y - y) < TILE_SIZE * 2.5)) continue;
        out.push({
            id: `hazard_${out.length + 1}`,
            tileX: tx,
            tileY: ty,
            x,
            y,
            radius: HAZARD_CONFIG.radius,
            damage: HAZARD_CONFIG.damage,
            state: 'idle',
            timerSec: HAZARD_CONFIG.idleSec,
            hitsPlayerThisCycle: false
        });
    }
    runtime.hazardTiles = out;
    return out;
}

export function hazardHitTest(hazard, player) {
    if (!hazard || !player) return false;
    const pr = Number(player.radius) || 0;
    return Math.hypot(player.x - hazard.x, player.y - hazard.y) <= hazard.radius + pr;
}

/**
 * Steps hazard tiles: idle -> telegraph (windup) -> active (single hit per cycle) -> cooldown -> telegraph.
 * Damage is routed through runtime.damagePlayer so Town Recall cancel-on-hit and i-frames stay consistent.
 */
export function updateMineHazards(runtime, dt) {
    if (!runtime || !isMineScene(runtime)) return { hits: 0 };
    const hazards = Array.isArray(runtime.hazardTiles) ? runtime.hazardTiles : [];
    const step = Math.max(0, Number(dt) || 0);
    let hits = 0;
    for (const h of hazards) {
        if (h.state === 'idle') {
            h.timerSec -= step;
            if (h.timerSec <= 0) { h.state = 'telegraph'; h.timerSec = HAZARD_CONFIG.telegraphSec; }
        } else if (h.state === 'telegraph') {
            h.timerSec -= step;
            if (h.timerSec <= 0) { h.state = 'active'; h.timerSec = HAZARD_CONFIG.activeSec; h.hitsPlayerThisCycle = false; }
        } else if (h.state === 'active') {
            if (!h.hitsPlayerThisCycle && hazardHitTest(h, runtime.player)) {
                h.hitsPlayerThisCycle = true;
                hits++;
                if (typeof runtime.damagePlayer === 'function') {
                    runtime.damagePlayer(h.damage, h.x, h.y, HAZARD_CONFIG.knockStrength);
                }
            }
            h.timerSec -= step;
            if (h.timerSec <= 0) { h.state = 'cooldown'; h.timerSec = HAZARD_CONFIG.cooldownSec; }
        } else {
            h.timerSec -= step;
            if (h.timerSec <= 0) { h.state = 'telegraph'; h.timerSec = HAZARD_CONFIG.telegraphSec; }
        }
    }
    return { hits };
}

function grantLoot(runtime, loot) {
    const granted = {};
    if (!runtime.inventory || typeof runtime.inventory !== 'object') return granted;
    for (const [key, amt] of Object.entries(loot || {})) {
        const add = Math.max(0, Math.floor(Number(amt) || 0));
        if (add <= 0) continue;
        const curRaw = Number(runtime.inventory[key]);
        const cur = Number.isFinite(curRaw) ? Math.max(0, Math.floor(curRaw)) : 0;
        runtime.inventory[key] = cur + add;
        granted[key] = add;
    }
    return granted;
}

export function hitMineProp(runtime, prop, damage = 1) {
    if (!runtime || !prop || !Array.isArray(runtime.mineProps)) return { ok: false, destroyed: false, reason: 'no_prop' };
    const idx = runtime.mineProps.indexOf(prop);
    if (idx === -1) return { ok: false, destroyed: false, reason: 'not_found' };
    const dmg = Math.max(1, Math.floor(Number(damage) || 1));
    prop.hp = Math.max(0, (Number(prop.hp) || 0) - dmg);
    if (prop.hp > 0) return { ok: true, destroyed: false, hp: prop.hp, loot: null };
    runtime.mineProps.splice(idx, 1);
    const loot = grantLoot(runtime, prop.loot);
    if (typeof runtime.spawnParticles === 'function') runtime.spawnParticles(prop.x, prop.y, '#f59e0b', 10);
    if (typeof runtime.spawnDropText === 'function') {
        const label = Object.entries(loot).map(([k, v]) => `+${v} ${k}`).join(' ') || 'Broken!';
        runtime.spawnDropText(prop.x, prop.y - 12, label, '#fde68a');
    }
    if (runtime.SFX?.mineBreak) runtime.SFX.mineBreak();
    if (typeof runtime.updateHUD === 'function') runtime.updateHUD();
    return { ok: true, destroyed: true, hp: 0, loot };
}

/**
 * Arc hit test used while the pickaxe swing input is held in the Mine.
 * Respects a short cooldown so a held button does not destroy props every frame.
 */
export function swingMineProps(runtime, dt) {
    if (!runtime || !isMineScene(runtime)) return null;
    const step = Math.max(0, Number(dt) || 0);
    const prevCd = Number(runtime._propSwingCd) || 0;
    const cd = Math.max(0, prevCd - step);
    runtime._propSwingCd = cd;
    if (cd > 0) return null;
    const props = Array.isArray(runtime.mineProps) ? runtime.mineProps : [];
    if (!props.length || !runtime.player) return null;
    const TS = runtime.TILE_SIZE || 40;
    const reach = (runtime.ATTACK_RANGE ?? 2.8) * TS;
    const dir = runtime.player.dir || { x: 0, y: 1 };
    const dm = Math.max(0.0001, Math.hypot(dir.x, dir.y));
    const dx = dir.x / dm, dy = dir.y / dm;
    const COS_HALF_ARC = Math.cos((60 * Math.PI) / 180);
    let best = null, bestDist = Infinity;
    for (const prop of props) {
        const vx = prop.x - runtime.player.x, vy = prop.y - runtime.player.y;
        const dist = Math.hypot(vx, vy);
        if (dist > reach + (prop.radius || 0)) continue;
        if (dist > 8 && ((vx * dx + vy * dy) / dist) < COS_HALF_ARC) continue;
        if (dist < bestDist) { bestDist = dist; best = prop; }
    }
    if (!best) return null;
    runtime._propSwingCd = runtime.ATTACK_COOLDOWN ?? 0.28;
    return hitMineProp(runtime, best, 1);
}

export function installMineProps(runtime) {
    if (!runtime) return;
    if (!Array.isArray(runtime.mineProps)) runtime.mineProps = [];
    if (!Array.isArray(runtime.hazardTiles)) runtime.hazardTiles = [];
    runtime.spawnMineProps = (opts) => spawnMineProps(runtime, opts);
    runtime.spawnHazardTiles = (opts) => spawnHazardTiles(runtime, opts);
    runtime.clearMineInteractables = () => clearMineInteractables(runtime);
    runtime.updateMineHazards = (dt) => updateMineHazards(runtime, dt);
    runtime.swingMineProps = (dt) => swingMineProps(runtime, dt);
    runtime.hitMineProp = (prop, dmg) => hitMineProp(runtime, prop, dmg);
}
