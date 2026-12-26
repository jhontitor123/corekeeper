'use strict';

const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const C = require('./economyConfig');

initializeApp();
const db = getFirestore();
const APP_ID = 'core-keeper-save';
const DAY_MS = 86400000;
const COOLDOWN_MS = 30 * DAY_MS;
const MAX_SMELT_JOBS = 6;
const MAX_SMELT_BARS = 24;

function fail(code, message) { throw new HttpsError(code, message); }
function object(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
function int(value, label, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail('invalid-argument', `Invalid ${label}.`);
  return value;
}
function key(value, allowed, label) {
  if (typeof value !== 'string' || !allowed.includes(value)) fail('invalid-argument', `Invalid ${label}.`);
  return value;
}
function spend(inv, cost) {
  for (const [k, n] of Object.entries(cost)) if (!Number.isSafeInteger(inv[k] || 0) || (inv[k] || 0) < n) fail('failed-precondition', `Insufficient ${k}.`);
  for (const [k, n] of Object.entries(cost)) inv[k] = (inv[k] || 0) - n;
}
function grant(inv, reward) { for (const [k, n] of Object.entries(reward)) inv[k] = (inv[k] || 0) + n; }
function requireSave(data) {
  if (!data || typeof data !== 'object') fail('failed-precondition', 'A cloud save is required before this action.');
  if (data.uid && data.uid !== data.__uid) fail('failed-precondition', 'Save belongs to another account.');
}
function authUid(request) {
  if (!request.auth?.uid) fail('unauthenticated', 'Sign in to use server actions.');
  return request.auth.uid;
}
function appIdFrom(data) {
  const appId = data?.appId === undefined ? APP_ID : data.appId;
  if (appId !== APP_ID) fail('invalid-argument', 'Invalid appId.');
  return appId;
}
function dateKey(now) { return new Date(now).toISOString().slice(0, 10); }

async function mutateSave(request, action) {
  const uid = authUid(request);
  const appId = appIdFrom(request.data);
  const ref = db.doc(`artifacts/${appId}/users/${uid}/saves/main`);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) fail('failed-precondition', 'A cloud save is required before this action.');
    const save = { ...snap.data() };
    if (save.uid && save.uid !== uid) fail('failed-precondition', 'Save belongs to another account.');
    save.inventory = { ...object(save.inventory) };
    const result = action(save, request.data || {}, Date.now());
    if (!result || result.ok !== true) fail('failed-precondition', result?.reason || 'Action rejected.');
    const rev = (Number.isSafeInteger(save.rev) && save.rev > 0 ? save.rev : 0) + 1;
    const savedAt = Date.now();
    tx.set(ref, { ...save, uid, rev, savedAt });
    return { ok: true, rev, savedAt, ...result };
  });
}

function mutatePickaxe(save, data) {
  const op = key(data.action, ['upgrade', 'ascend', 'temper', 'repair'], 'pickaxe action');
  save.player = { ...object(save.player) };
  save.pickaxeTemper = { ...object(save.pickaxeTemper) };
  save.pickaxeDurability = { ...object(save.pickaxeDurability) };
  if (op === 'upgrade' || op === 'ascend') {
    const tier = key(data.tier, Object.keys(C.ASCEND), 'target tier');
    const recipe = C.ASCEND[tier];
    if (save.player.pickaxeTier !== recipe.from) fail('failed-precondition', 'Wrong current pickaxe tier.');
    spend(save.inventory, recipe.cost);
    const old = object(save.pickaxeDurability[recipe.from]);
    const level = 0;
    const max = C.PICKAXES[tier].maxDurability;
    const durability = Math.max(0, Math.min(max, Math.floor((Number(old.durability) || 0) * recipe.carry)));
    save.player.pickaxeTier = tier;
    save.pickaxeTemper[tier] = level;
    save.pickaxeDurability[tier] = { durability, maxDurability: max };
    return { ok: true, action: op, tier, durability, maxDurability: max, cost: recipe.cost };
  }
  const tier = key(data.tier || save.player.pickaxeTier || 'wood', C.PICKAXE_ORDER, 'pickaxe tier');
  const level = Number.isSafeInteger(save.pickaxeTemper[tier]) ? Math.max(0, Math.min(2, save.pickaxeTemper[tier])) : 0;
  const max = C.PICKAXES[tier].maxDurability + (level === 1 ? 15 : level === 2 ? 35 : 0);
  const current = object(save.pickaxeDurability[tier]);
  if (op === 'repair') {
    if ((Number(current.durability) || max) >= max) fail('failed-precondition', 'Pickaxe is already repaired.');
    spend(save.inventory, C.PICKAXES[tier].repairCost);
    save.pickaxeDurability[tier] = { durability: max, maxDurability: max };
    return { ok: true, action: op, tier, durability: max, maxDurability: max, cost: C.PICKAXES[tier].repairCost };
  }
  if (level >= 2) fail('failed-precondition', 'Pickaxe is fully tempered.');
  const next = level + 1;
  const spec = C.TEMPER[next];
  spend(save.inventory, spec.cost);
  const nextMax = C.PICKAXES[tier].maxDurability + spec.durability;
  const durability = Number(current.durability) > 0 ? Math.min(nextMax, (Number(current.durability) || max) + spec.durability) : 0;
  save.pickaxeTemper[tier] = next;
  save.pickaxeDurability[tier] = { durability, maxDurability: nextMax };
  return { ok: true, action: op, tier, temperLevel: next, durability, maxDurability: nextMax, cost: spec.cost };
}

function smelterMutation(save, data, now) {
  const op = key(data.action, ['start', 'claim'], 'smelter action');
  const state = object(save.smelterState);
  const jobs = Array.isArray(state.jobs) ? state.jobs.map(j => ({ ...j })) : [];
  if (op === 'start') {
    const recipeId = key(data.recipeId, Object.keys(C.SMELT), 'recipe');
    const qty = int(data.qty, 'quantity', 1, MAX_SMELT_BARS);
    const recipe = C.SMELT[recipeId];
    const queued = jobs.reduce((n, j) => n + Math.max(0, (j.qty || 0) - (j.claimedQty || 0)), 0);
    if (jobs.length >= MAX_SMELT_JOBS || queued + qty > MAX_SMELT_BARS) fail('failed-precondition', 'Smelter queue is full.');
    const cost = Object.fromEntries(Object.entries(recipe.cost).map(([k, n]) => [k, n * qty]));
    spend(save.inventory, cost);
    const tail = jobs[jobs.length - 1];
    const startedAt = tail ? Math.max(now, tail.completedAt) : now;
    const seq = Number.isSafeInteger(state.nextJobSeq) && state.nextJobSeq > 0 ? state.nextJobSeq : 1;
    const job = { id: `smelt_${now}_${seq}`, recipeId, qty, claimedQty: 0, startedAt, completedAt: startedAt + recipe.durationMs * qty };
    jobs.push(job);
    save.smelterState = { nextJobSeq: seq + 1, jobs };
    return { ok: true, action: op, job, cost };
  }
  const claimed = {};
  const remaining = [];
  for (const job of jobs) {
    const recipe = C.SMELT[job.recipeId];
    if (!recipe) continue;
    const validStarted = Number.isFinite(job.startedAt) ? job.startedAt : now;
    const validQty = Number.isSafeInteger(job.qty) ? job.qty : 0;
    // completedAt is checked against canonical start + duration, so a forged early timestamp is ignored.
    const done = now >= validStarted + recipe.durationMs * validQty ? validQty : Math.min(validQty, Math.floor(Math.max(0, now - validStarted) / recipe.durationMs));
    const n = Math.max(0, done - (Number.isSafeInteger(job.claimedQty) ? job.claimedQty : 0));
    if (n) claimed[recipe.output] = (claimed[recipe.output] || 0) + n;
    if (done < validQty) remaining.push({ ...job, claimedQty: done });
  }
  if (!Object.keys(claimed).length) fail('failed-precondition', 'No smelted bars are ready.');
  grant(save.inventory, claimed);
  save.smelterState = { ...state, jobs: remaining };
  return { ok: true, action: op, claimed };
}

function bountyMutation(save, data, now) {
  const id = key(data.bountyId, Object.keys(C.BOUNTIES), 'bounty');
  const today = dateKey(now);
  const bounty = object(save.dailyBounty);
  const progress = bounty.dayKey === today ? object(bounty.progress) : {};
  const claimed = bounty.dayKey === today ? object(bounty.claimed) : {};
  const def = C.BOUNTIES[id];
  if (claimed[id] === true) fail('failed-precondition', 'Bounty already claimed.');
  if (!Number.isSafeInteger(progress[id]) || progress[id] < def.target) fail('failed-precondition', 'Bounty is incomplete.');
  claimed[id] = true;
  save.dailyBounty = { dayKey: today, progress, claimed };
  grant(save.inventory, def.reward);
  return { ok: true, bountyId: id, dayKey: today, reward: def.reward };
}

function trinketMutation(save, data, now) {
  const op = key(data.action, ['craft', 'offering', 'equip', 'unequip'], 'trinket action');
  save.ownedTrinkets = { ...object(save.ownedTrinkets) };
  save.equippedTrinkets = Array.isArray(save.equippedTrinkets) ? save.equippedTrinkets.slice(0, 2) : [null, null];
  if (op === 'craft') {
    const id = key(data.trinketId, Object.keys(C.TRINKETS), 'trinket');
    if (save.ownedTrinkets[id]) fail('failed-precondition', 'Trinket already owned.');
    spend(save.inventory, C.TRINKETS[id].cost);
    save.ownedTrinkets[id] = true;
    return { ok: true, action: op, trinketId: id, cost: C.TRINKETS[id].cost };
  }
  if (op === 'offering') {
    const id = key(data.offeringId, Object.keys(C.OFFERINGS), 'offering');
    const def = C.OFFERINGS[id];
    spend(save.inventory, def.cost);
    save.activeBuffs = { ...object(save.activeBuffs), [def.buffId]: { expiresAt: now + def.durationSec * 1000 } };
    return { ok: true, action: op, offeringId: id, buffId: def.buffId, expiresAt: now + def.durationSec * 1000, cost: def.cost };
  }
  if (op === 'equip') {
    const id = key(data.trinketId, Object.keys(C.TRINKETS), 'trinket');
    if (!save.ownedTrinkets[id]) fail('failed-precondition', 'Trinket is not owned.');
    const slot = int(data.slotIndex, 'slot', 0, 1);
    if (save.equippedTrinkets.includes(id)) return { ok: true, action: op, trinketId: id, slotIndex: save.equippedTrinkets.indexOf(id), alreadyEquipped: true };
    save.equippedTrinkets[slot] = id;
    return { ok: true, action: op, trinketId: id, slotIndex: slot, equippedTrinkets: save.equippedTrinkets };
  }
  const slot = int(data.slotIndex, 'slot', 0, 1);
  save.equippedTrinkets[slot] = null;
  return { ok: true, action: op, slotIndex: slot, equippedTrinkets: save.equippedTrinkets };
}

function depositMutation(save) {
  const deposited = {};
  save.stash = { ...object(save.stash) };
  let total = 0;
  for (const k of C.DEPOSIT_KEYS) {
    const n = Number.isSafeInteger(save.inventory[k]) && save.inventory[k] > 0 ? save.inventory[k] : 0;
    if (!n) continue;
    deposited[k] = n;
    save.inventory[k] = 0;
    save.stash[k] = (Number.isSafeInteger(save.stash[k]) && save.stash[k] >= 0 ? save.stash[k] : 0) + n;
    total += n;
  }
  if (!total) fail('failed-precondition', 'Nothing to deposit.');
  return { ok: true, deposited, total, stash: save.stash };
}

async function changeNicknameHandler(request) {
  const uid = authUid(request);
  const appId = appIdFrom(request.data);
  const nickname = typeof request.data?.nickname === 'string' ? request.data.nickname.trim() : '';
  if (nickname.length < 2 || nickname.length > 16) fail('invalid-argument', 'Nickname must be 2 to 16 characters.');
  const ref = db.doc(`artifacts/${appId}/users/${uid}/profile/meta`);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const meta = snap.exists ? snap.data() : {};
    const guest = request.auth.token?.firebase?.sign_in_provider === 'anonymous';
    const now = Date.now();
    if (!guest && Number.isFinite(meta.lastNickChangeAt) && meta.lastNickChangeAt > 0 && now < meta.lastNickChangeAt + COOLDOWN_MS) fail('failed-precondition', 'Nickname change cooldown is active.');
    const lastNickChangeAt = guest ? (meta.lastNickChangeAt || 0) : now;
    tx.set(ref, { nickname, ...(guest ? {} : { lastNickChangeAt }) }, { merge: true });
    return { ok: true, nickname, lastNickChangeAt };
  });
}

const handlers = {
  changeNickname: changeNicknameHandler,
  craftPickaxeAction: request => mutateSave(request, mutatePickaxe),
  smelterAction: request => mutateSave(request, smelterMutation),
  claimDailyBounty: request => mutateSave(request, bountyMutation),
  trinketAction: request => mutateSave(request, trinketMutation),
  lobbyDepositAction: request => mutateSave(request, depositMutation)
};

exports.changeNickname = onCall(handlers.changeNickname);
exports.craftPickaxeAction = onCall(handlers.craftPickaxeAction);
exports.smelterAction = onCall(handlers.smelterAction);
exports.claimDailyBounty = onCall(handlers.claimDailyBounty);
exports.trinketAction = onCall(handlers.trinketAction);
exports.lobbyDepositAction = onCall(handlers.lobbyDepositAction);
exports._test = { handlers, mutatePickaxe, smelterMutation, bountyMutation, trinketMutation, depositMutation };
