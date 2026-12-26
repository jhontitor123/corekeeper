import {
    SMELT_RECIPES,
    SMELT_MAX_JOBS,
    SMELT_MAX_TOTAL_BARS,
    BAR_KEYS,
    FURNACE_STATION,
    canUseFurnace,
    hasResources,
    spendResources,
    grantResources
} from '../config/mechanics.js';
import { runEconomyTx } from '../sync/txGuard.js';

const MAX_SAFE_FUTURE_MS = SMELT_MAX_TOTAL_BARS * 30 * 1000; // generous upper clamp against corrupt far-future timestamps

export function createEmptySmelterState() {
    return {
        nextJobSeq: 1,
        jobs: []
    };
}

function safePositiveInt(val) {
    if (typeof val === 'boolean' || val === null || val === undefined || val === '' || Array.isArray(val)) return 0;
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
}

function safeNonNegInt(val) {
    if (typeof val === 'boolean' || val === null || val === undefined || val === '' || Array.isArray(val)) return 0;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.floor(n);
}

/**
 * Hardened normalization of smelterState for legacy & malformed saves.
 * Defends against null, arrays, non-objects, unknown recipeId, NaN/negative/float qty,
 * invalid/negative/far-future timestamps, and oversized queues.
 */
export function normalizeSmelterState(raw, nowMs = Date.now()) {
    const empty = createEmptySmelterState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
    const now = Number.isFinite(nowMs) ? Math.round(nowMs) : Date.now();
    const rawJobs = Array.isArray(raw.jobs) ? raw.jobs : [];
    const jobs = [];
    let totalBars = 0;
    let maxSeq = 0;

    for (const j of rawJobs) {
        if (jobs.length >= SMELT_MAX_JOBS || totalBars >= SMELT_MAX_TOTAL_BARS) break;
        if (!j || typeof j !== 'object' || Array.isArray(j)) continue;
        const recipe = SMELT_RECIPES[j.recipeId];
        if (!recipe) continue;

        let qty = safePositiveInt(j.qty);
        if (qty <= 0) continue;
        if (totalBars + qty > SMELT_MAX_TOTAL_BARS) {
            qty = SMELT_MAX_TOTAL_BARS - totalBars;
        }
        if (qty <= 0) continue;

        const rawStart = Number(j.startedAt);
        const rawEnd = Number(j.completedAt);
        if (!Number.isFinite(rawStart) || rawStart < 0 || !Number.isFinite(rawEnd) || rawEnd < 0) continue;

        const durationMs = recipe.durationMs * qty;
        const startedAt = Math.min(now + MAX_SAFE_FUTURE_MS, Math.round(rawStart));
        // Clamp completedAt to sane bounds relative to startedAt + expected duration.
        const completedAt = Math.max(
            startedAt + recipe.durationMs,
            Math.min(startedAt + Math.max(durationMs, MAX_SAFE_FUTURE_MS), Math.round(rawEnd))
        );

        const claimedQty = Math.min(qty, safeNonNegInt(j.claimedQty));
        if (claimedQty >= qty) continue; // fully claimed job needs no slot

        const id = (typeof j.id === 'string' && j.id.trim()) ? j.id.trim().slice(0, 48) : `smelt_${jobs.length + 1}`;
        const seqMatch = /_(\d+)$/.exec(id);
        if (seqMatch) maxSeq = Math.max(maxSeq, Number(seqMatch[1]) || 0);

        jobs.push({
            id,
            recipeId: recipe.id,
            qty,
            claimedQty,
            startedAt,
            completedAt
        });
        totalBars += (qty - claimedQty);
    }

    const rawSeq = safePositiveInt(raw.nextJobSeq);
    return {
        nextJobSeq: Math.max(1, rawSeq, maxSeq + 1, jobs.length + 1),
        jobs
    };
}

/**
 * Pure timestamp-based queue settlement (NEVER frame ticks!).
 * Handles offline/reconnect catch-up and clock-skew safely (`nowMs < startedAt` -> 0 ready).
 * Never mutates uncompleted jobs into phantom bars.
 */
export function settleSmeltQueue(smelterStateOrGameState, nowMs = Date.now()) {
    const raw = (smelterStateOrGameState && 'smelterState' in smelterStateOrGameState)
        ? smelterStateOrGameState.smelterState
        : smelterStateOrGameState;
    const smelter = normalizeSmelterState(raw, nowMs);
    const now = Number.isFinite(nowMs) ? Math.round(nowMs) : Date.now();

    const readyBars = {};
    for (const k of BAR_KEYS) readyBars[k] = 0;

    let totalReady = 0;
    let totalRemaining = 0;
    let activeJob = null;

    const jobDetails = smelter.jobs.map((job) => {
        const recipe = SMELT_RECIPES[job.recipeId];
        const remainingInJob = Math.max(0, job.qty - job.claimedQty);
        let doneTotal = 0;

        if (now >= job.completedAt) {
            doneTotal = job.qty;
        } else if (now > job.startedAt) {
            const elapsed = now - job.startedAt;
            doneTotal = Math.min(job.qty, Math.floor(elapsed / recipe.durationMs));
        } else {
            // Clock skew safety: now <= startedAt produces 0 completed.
            doneTotal = 0;
        }

        const readyQty = Math.max(0, doneTotal - job.claimedQty);
        const pendingQty = Math.max(0, job.qty - doneTotal);
        if (readyQty > 0) {
            readyBars[recipe.outputKey] = (readyBars[recipe.outputKey] || 0) + readyQty * recipe.outputPerUnit;
            totalReady += readyQty;
        }
        totalRemaining += pendingQty;

        let nextBarRemainingMs = 0;
        if (pendingQty > 0) {
            const nextBarFinish = job.startedAt + (doneTotal + 1) * recipe.durationMs;
            nextBarRemainingMs = Math.max(0, nextBarFinish - now);
        }

        const detail = {
            id: job.id,
            recipeId: job.recipeId,
            label: recipe.label,
            outputKey: recipe.outputKey,
            qty: job.qty,
            claimedQty: job.claimedQty,
            readyQty,
            pendingQty,
            remainingInJob,
            startedAt: job.startedAt,
            completedAt: job.completedAt,
            remainingMs: Math.max(0, job.completedAt - now),
            nextBarRemainingMs
        };

        if (!activeJob && pendingQty > 0) {
            activeJob = detail;
        }
        return detail;
    });

    const totalQueuedBars = smelter.jobs.reduce((acc, j) => acc + Math.max(0, j.qty - j.claimedQty), 0);

    return {
        nowMs: now,
        jobs: jobDetails,
        readyBars,
        totalReady,
        totalRemaining,
        totalQueuedBars,
        freeJobSlots: Math.max(0, SMELT_MAX_JOBS - smelter.jobs.length),
        freeBarCapacity: Math.max(0, SMELT_MAX_TOTAL_BARS - totalQueuedBars),
        activeJob
    };
}

export function getSmeltQueueSummary(state, nowMs = Date.now()) {
    return settleSmeltQueue(state, nowMs);
}

/**
 * Furnace-gated timestamp-based smelting start.
 * - Verifies Furnace station range BEFORE lock or mutation.
 * - Chains sequentially after the tail job's `completedAt` if queue non-empty, else `nowMs`.
 * - Routed through unified `runEconomyTx` with full rollback of `inventory` + `smelterState`.
 */
export async function startSmelt(state, recipeId, qty = 1, { nowMs = Date.now(), commitSave, expectedRevision, revision } = {}) {
    if (!canUseFurnace(state)) {
        return { ok: false, reason: 'furnace_required', message: FURNACE_STATION.message };
    }
    const recipe = SMELT_RECIPES[recipeId];
    if (!recipe) {
        return { ok: false, reason: 'invalid_recipe' };
    }
    const safeQty = safePositiveInt(qty);
    if (safeQty <= 0) {
        return { ok: false, reason: 'invalid_qty' };
    }

    return runEconomyTx(state, (s) => {
        const now = Number.isFinite(nowMs) ? Math.round(nowMs) : Date.now();
        s.smelterState = normalizeSmelterState(s.smelterState, now);

        const totalQueuedBars = s.smelterState.jobs.reduce((acc, j) => acc + Math.max(0, j.qty - j.claimedQty), 0);
        if (s.smelterState.jobs.length >= SMELT_MAX_JOBS) {
            return { ok: false, reason: 'queue_full', freeJobSlots: 0 };
        }
        if (totalQueuedBars + safeQty > SMELT_MAX_TOTAL_BARS) {
            return { ok: false, reason: 'capacity_exceeded', freeBarCapacity: Math.max(0, SMELT_MAX_TOTAL_BARS - totalQueuedBars) };
        }

        const totalCost = {};
        for (const [k, amt] of Object.entries(recipe.cost)) {
            totalCost[k] = amt * safeQty;
        }
        if (!hasResources(s.inventory, totalCost)) {
            return { ok: false, reason: 'insufficient_resources', cost: totalCost };
        }

        const tail = s.smelterState.jobs[s.smelterState.jobs.length - 1];
        const startedAt = tail ? Math.max(now, tail.completedAt) : now;
        const completedAt = startedAt + recipe.durationMs * safeQty;
        const seq = s.smelterState.nextJobSeq || 1;
        const job = {
            id: `smelt_${now}_${seq}`,
            recipeId: recipe.id,
            qty: safeQty,
            claimedQty: 0,
            startedAt,
            completedAt
        };

        spendResources(s.inventory, totalCost);
        s.smelterState.nextJobSeq = seq + 1;
        s.smelterState.jobs.push(job);

        return {
            ok: true,
            job: { ...job },
            cost: totalCost
        };
    }, { commitSave, expectedRevision, revision });
}

/**
 * Furnace-gated atomic claim of completed smelted bars.
 * - Moves ONLY completed bars into inventory and advances `claimedQty` / removes completed jobs.
 * - Prevents double-claim & cross-action races via unified `runEconomyTx` with full rollback.
 */
export async function claimSmeltedBars(state, { nowMs = Date.now(), commitSave, expectedRevision, revision } = {}) {
    if (!canUseFurnace(state)) {
        return { ok: false, reason: 'furnace_required', message: FURNACE_STATION.message };
    }

    return runEconomyTx(state, (s) => {
        const now = Number.isFinite(nowMs) ? Math.round(nowMs) : Date.now();
        s.smelterState = normalizeSmelterState(s.smelterState, now);

        const summary = settleSmeltQueue(s.smelterState, now);
        if (summary.totalReady <= 0) {
            return { ok: false, reason: 'none_ready', claimed: {} };
        }

        const claimed = {};
        const nextJobs = [];
        for (const detail of summary.jobs) {
            const orig = s.smelterState.jobs.find(j => j.id === detail.id);
            if (!orig) continue;
            const recipe = SMELT_RECIPES[orig.recipeId];
            if (detail.readyQty > 0) {
                const gain = detail.readyQty * recipe.outputPerUnit;
                claimed[recipe.outputKey] = (claimed[recipe.outputKey] || 0) + gain;
                orig.claimedQty += detail.readyQty;
            }
            if (orig.claimedQty < orig.qty) {
                nextJobs.push(orig);
            }
        }

        s.smelterState.jobs = nextJobs;
        grantResources(s.inventory, claimed);

        return {
            ok: true,
            claimed,
            totalClaimed: summary.totalReady
        };
    }, { commitSave, expectedRevision, revision });
}
