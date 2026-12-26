// Modular cleave + knockback tuning for melee / pickaxe swing hitboxes.
// Pure helpers: arc selection, knockback vector math, and wall-clamped knockback stepping.

import { ATTACK_RANGE, TILE_SIZE } from '../config.js';

export const CLEAVE_ARC_DEG = 110;
export const CLEAVE_MAX_TARGETS = 3;
export const CLEAVE_DAMAGE_MULT = 0.6;

export const KNOCKBACK_BY_KIND = {
    boss: 95,
    slime: 260,
    bossMinion: 300,
    prop: 170
};

export const SWING_TUNING = {
    arcDeg: CLEAVE_ARC_DEG,
    maxTargets: CLEAVE_MAX_TARGETS,
    rangeTiles: ATTACK_RANGE,
    damageMult: CLEAVE_DAMAGE_MULT,
    knockback: { ...KNOCKBACK_BY_KIND }
};

export function getKnockbackForKind(kind, multiplier = 1) {
    const base = Number.isFinite(KNOCKBACK_BY_KIND[kind]) ? KNOCKBACK_BY_KIND[kind] : KNOCKBACK_BY_KIND.slime;
    const mult = Number.isFinite(Number(multiplier)) && Number(multiplier) >= 0 ? Number(multiplier) : 1;
    return base * mult;
}

export function computeKnockback(angle, strength) {
    const s = Number.isFinite(Number(strength)) ? Math.max(0, Number(strength)) : 0;
    const a = Number.isFinite(Number(angle)) ? Number(angle) : 0;
    return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, strength: s, angle: a };
}

/**
 * Selects secondary cleave targets inside a forward arc centered on the primary target.
 * Excludes the primary reference, dead/zero-HP entities and anything beyond range + radius.
 */
export function findCleaveTargets(origin, primary, candidates, {
    range = ATTACK_RANGE * TILE_SIZE,
    arcDeg = CLEAVE_ARC_DEG,
    maxTargets = CLEAVE_MAX_TARGETS
} = {}) {
    if (!origin || !primary || !Array.isArray(candidates)) return [];
    const ox = Number(origin.x), oy = Number(origin.y);
    const px = Number(primary.x), py = Number(primary.y);
    if (![ox, oy, px, py].every(Number.isFinite)) return [];
    const pivot = Math.atan2(py - oy, px - ox);
    const halfArc = (Math.max(1, Math.min(360, Number(arcDeg) || CLEAVE_ARC_DEG)) * Math.PI / 180) / 2;
    const limit = Math.max(0, Number.isFinite(Number(range)) ? Number(range) : ATTACK_RANGE * TILE_SIZE);
    const cap = Math.max(0, Math.floor(Number(maxTargets) || 0));
    const picked = [];
    for (const ent of candidates) {
        if (!ent || ent === primary) continue;
        if (Number.isFinite(ent.hp) && ent.hp <= 0) continue;
        const ex = Number(ent.x), ey = Number(ent.y);
        if (![ex, ey].every(Number.isFinite)) continue;
        const r = Number.isFinite(Number(ent.radius)) ? Number(ent.radius) : 0;
        const dist = Math.hypot(ex - ox, ey - oy);
        if (dist > limit + r) continue;
        if (dist > 1) {
            let delta = Math.atan2(ey - oy, ex - ox) - pivot;
            while (delta > Math.PI) delta -= Math.PI * 2;
            while (delta < -Math.PI) delta += Math.PI * 2;
            if (Math.abs(delta) > halfArc) continue;
        }
        picked.push({ ent, dist });
    }
    picked.sort((a, b) => a.dist - b.dist);
    return picked.slice(0, cap).map(p => p.ent);
}

export function applyKnockback(ent, angle, strength) {
    if (!ent) return null;
    const kb = computeKnockback(angle, strength);
    ent.knockVx = kb.vx;
    ent.knockVy = kb.vy;
    return kb;
}

export function clampEntityToBounds(ent, MAP_W, MAP_H, tileSize = TILE_SIZE, margin = 0) {
    if (!ent) return false;
    const mw = Number(MAP_W), mh = Number(MAP_H), ts = Number(tileSize) || TILE_SIZE;
    if (!Number.isFinite(mw) || !Number.isFinite(mh) || mw <= 0 || mh <= 0) return false;
    const r = Math.max(0, Number(ent.radius) || 0) + Math.max(0, Number(margin) || 0);
    const minX = r, maxX = mw * ts - r, minY = r, maxY = mh * ts - r;
    const bx = Number.isFinite(Number(ent.x)) ? Number(ent.x) : minX;
    const by = Number.isFinite(Number(ent.y)) ? Number(ent.y) : minY;
    const cx = maxX < minX ? (mw * ts) / 2 : Math.max(minX, Math.min(maxX, bx));
    const cy = maxY < minY ? (mh * ts) / 2 : Math.max(minY, Math.min(maxY, by));
    const changed = cx !== ent.x || cy !== ent.y;
    ent.x = cx; ent.y = cy;
    return changed;
}

/**
 * Steps one knockback tick with collision, then wall-clamps inside the tile grid.
 * If a wall or the world bounds block an axis, that axis velocity is zeroed (no clipping/buildup).
 */
export function stepKnockback(ent, dt, moveWithCollision, { MAP_W, MAP_H, TILE_SIZE: tileSize = TILE_SIZE } = {}) {
    if (!ent) return { moved: false, clamped: false };
    const step = Math.max(0, Number(dt) || 0);
    const vx = Number.isFinite(Number(ent.knockVx)) ? Number(ent.knockVx) : 0;
    const vy = Number.isFinite(Number(ent.knockVy)) ? Number(ent.knockVy) : 0;
    if (Math.abs(vx) <= 1 && Math.abs(vy) <= 1) { ent.knockVx = 0; ent.knockVy = 0; return { moved: false, clamped: false }; }
    const beforeX = Number(ent.x) || 0, beforeY = Number(ent.y) || 0;
    const wantX = vx * step, wantY = vy * step;
    if (typeof moveWithCollision === 'function') moveWithCollision(ent, wantX, wantY);
    else { ent.x = beforeX + wantX; ent.y = beforeY + wantY; }
    const clamped = clampEntityToBounds(ent, MAP_W, MAP_H, tileSize);
    const movedX = ent.x - beforeX, movedY = ent.y - beforeY;
    const blockedX = Math.abs(movedX - wantX) > 0.01;
    const blockedY = Math.abs(movedY - wantY) > 0.01;
    const damp = Math.pow(0.001, step);
    ent.knockVx = blockedX ? 0 : vx * damp;
    ent.knockVy = blockedY ? 0 : vy * damp;
    return { moved: Math.abs(movedX) > 0.0001 || Math.abs(movedY) > 0.0001, clamped, blockedX, blockedY };
}
