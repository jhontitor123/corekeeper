import {
    PICKAXE_SPECS,
    PICKAXE_TEMPER_LEVELS,
    PICKAXE_ASCEND_RECIPES,
    MAX_TEMPER_LEVEL,
    CRAFTING_RECIPES,
    TRINKET_DEFS,
    ACTIVE_BUFF_DEFS,
    CROWN_PROGRESSION,
    ROYAL_OFFERING_DEFS,
    DAILY_BOUNTY_DEFS,
    DAILY_BOUNTY_IDS,
    SMELT_RECIPES,
    SMELT_RECIPE_IDS,
    SMELT_MAX_JOBS,
    SMELT_MAX_TOTAL_BARS,
    BAR_KEYS,
    FURNACE_STATION,
    BLACKSMITH_STATION,
    BUFF_STATION,
    canUseFurnace,
    canUseBlacksmith
} from './config/mechanics.js?v=crown-buffs-2';
import { getPickaxeDurability } from './mining/durability.js';
import { repairPickaxe, craftTrinket } from './crafting/repair.js';
import { startSmelt, claimSmeltedBars, getSmeltQueueSummary } from './crafting/smelter.js';
import { equipTrinket, unequipTrinket, activateTimedBuff, activateBuffStationBuff, performRoyalOffering, isActiveBuffValid } from './combat/trinkets.js';
import { getCrownProgressSummary } from './progression/crown.js';
import { ensureCurrentDailyBounty, claimDailyBounty } from './sync/dailyBounty.js';
import {
    createItemIconEl,
    createItemChipEl,
    appendCostChips,
    appendOutputChips
} from './ui/itemIcons.js';

export const PICKAXE_RECIPES = CRAFTING_RECIPES.pickaxes;

export const BUFF_DEFS = {
    miningBoost: {
        id: 'miningBoost',
        label: "Miner's Haste",
        shortLabel: 'Haste',
        icon: '⛏',
        stats: '+50% Mining Speed | 3:00',
        cost: { crowns: 1 },
        costText: '1 Crown',
        durationSec: 180,
        miningSpeedMult: 1.5,
        auraColor: '251, 191, 36'
    },
    vitality: {
        id: 'vitality',
        label: 'Hearth Vitality',
        shortLabel: 'Vitality',
        icon: '💚',
        stats: '+30 Max HP & +2 HP/s Regen | 3:00',
        cost: { crowns: 1, gel: 2 },
        costText: '1 Crown, 2 Gel',
        durationSec: 180,
        maxHpBonus: 30,
        regenPerSec: 2,
        auraColor: '52, 211, 153'
    }
};

export const TOWN_BUILDINGS = [
    {
        id: 'buff_station',
        name: 'BUFF STATION',
        shortLabel: 'Buff Station',
        icon: '⚡',
        subtitle: 'Core Blessings & Timed Buffs',
        x: BUFF_STATION.x, y: BUFF_STATION.y, radius: BUFF_STATION.radius,
        markerX: BUFF_STATION.x, markerY: BUFF_STATION.y - 8,
        ringColor: BUFF_STATION.ringColor
    },
    {
        id: 'furnace',
        name: 'FURNACE',
        shortLabel: 'Furnace',
        icon: '🔥',
        subtitle: 'Ore Smelter & Bar Queue',
        x: FURNACE_STATION.x, y: FURNACE_STATION.y, radius: FURNACE_STATION.radius,
        markerX: 274, markerY: 222,
        ringColor: '251, 146, 60'
    },
    {
        id: 'blacksmith',
        name: 'BLACKSMITH',
        shortLabel: 'Blacksmith',
        icon: '⚒️',
        subtitle: 'Pickaxe Forge & Upgrades',
        x: BLACKSMITH_STATION.x, y: BLACKSMITH_STATION.y, radius: BLACKSMITH_STATION.radius,
        markerX: 356, markerY: 222,
        ringColor: '245, 158, 11'
    },
    {
        id: 'inn',
        name: 'INN & REST',
        shortLabel: 'Inn & Rest',
        icon: '🛏️',
        subtitle: 'Warm Hearth & Full Recovery',
        x: 252, y: 405, radius: 56,
        markerX: 236, markerY: 392,
        ringColor: '52, 211, 153'
    },
    {
        id: 'guild',
        name: 'MINER GUILD',
        shortLabel: 'Miner Guild',
        icon: '🛡️',
        subtitle: 'Quest Board & Portal Guide',
        x: 614, y: 216, radius: 56,
        markerX: 614, markerY: 204,
        ringColor: '103, 232, 249'
    },
    {
        id: 'shop',
        name: 'SUPPLY SHOP',
        shortLabel: 'Supply Shop',
        icon: '🛒',
        subtitle: 'Torches & Healing Provisions',
        x: 788, y: 356, radius: 56,
        markerX: 788, markerY: 344,
        ringColor: '250, 204, 21'
    }
];

const INN_COOLDOWN_SEC = 10;

function hasResources(inv, cost) {
    return Object.entries(cost).every(([k, amt]) => (inv[k] || 0) >= amt);
}

function spendResources(inv, cost) {
    Object.entries(cost).forEach(([k, amt]) => {
        inv[k] = Math.max(0, (inv[k] || 0) - amt);
    });
}

function getDirectionHint(fromX, fromY, toX, toY) {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dist = Math.round(Math.hypot(dx, dy));
    if (dist < 24) return 'Right in front of you';
    const v = dy < -20 ? 'North' : (dy > 20 ? 'South' : '');
    const h = dx < -20 ? 'West' : (dx > 20 ? 'East' : '');
    const dir = [v, h].filter(Boolean).join('-') || 'Ahead';
    return `${dir} (${dist}px)`;
}

export function installTownBuildings(runtime) {
    runtime.TOWN_BUILDINGS = TOWN_BUILDINGS;
    runtime.PICKAXE_RECIPES = PICKAXE_RECIPES;
    runtime.BUFF_DEFS = BUFF_DEFS;
    runtime.ACTIVE_BUFF_DEFS = ACTIVE_BUFF_DEFS;
    if (!runtime.buffs || typeof runtime.buffs !== 'object') runtime.buffs = {};
    if (!Number.isFinite(runtime.player.baseMaxHp) || runtime.player.baseMaxHp <= 0) {
        runtime.player.baseMaxHp = Number.isFinite(runtime.player.maxHp) && runtime.player.maxHp > 0 ? runtime.player.maxHp : 100;
    }
    runtime.townUI = {
        nearbyBuilding: null,
        activeBuildingId: null,
        innCooldown: 0
    };

    const formatTimer = (sec) => {
        const s = Math.max(0, Math.ceil(sec));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };

    runtime.syncBuffEffects = function() {
        const base = Number.isFinite(runtime.player.baseMaxHp) && runtime.player.baseMaxHp > 0 ? runtime.player.baseMaxHp : 100;
        const vitalityActive = (runtime.buffs?.vitality?.remainingSec || 0) > 0;
        const crownRank = Math.max(0, Math.min(CROWN_PROGRESSION.maxRank, Math.floor(Number(runtime.crownRank) || 0)));
        let activeBonus = 0;
        for (const [id, def] of Object.entries(ACTIVE_BUFF_DEFS)) {
            if (def.maxHpBonus && isActiveBuffValid(runtime, id, Date.now())) activeBonus += def.maxHpBonus;
        }
        const targetMax = base + (vitalityActive ? BUFF_DEFS.vitality.maxHpBonus : 0) + crownRank * CROWN_PROGRESSION.maxHpBonusPerRank + activeBonus;
        runtime.player.maxHp = targetMax;
        if (runtime.player.hp > targetMax) runtime.player.hp = targetMax;
        if (runtime.player.hp <= 0) runtime.player.hp = 1;
    };

    runtime.getMiningSpeedMultiplier = function() {
        let mult = (runtime.buffs?.miningBoost?.remainingSec || 0) > 0 ? BUFF_DEFS.miningBoost.miningSpeedMult : 1.0;
        for (const [id, def] of Object.entries(ACTIVE_BUFF_DEFS)) {
            if (def.miningSpeedMult && isActiveBuffValid(runtime, id, Date.now())) mult = Math.max(mult, def.miningSpeedMult);
        }
        return mult;
    };

    runtime.activateBuff = function(buffId) {
        const def = BUFF_DEFS[buffId];
        if (!def) return false;
        if (!hasResources(runtime.inventory, def.cost)) {
            runtime.showToast(`Need ${def.costText}!`);
            return false;
        }
        spendResources(runtime.inventory, def.cost);
        const wasActive = (runtime.buffs[buffId]?.remainingSec || 0) > 0;
        runtime.buffs[buffId] = { remainingSec: def.durationSec };
        runtime.syncBuffEffects();
        if (buffId === 'vitality' && !wasActive) {
            runtime.player.hp = Math.min(runtime.player.maxHp, runtime.player.hp + def.maxHpBonus);
        }
        runtime.SFX?.heal?.();
        runtime.spawnParticles?.(runtime.player.x, runtime.player.y, `rgb(${def.auraColor})`, 14);
        runtime.spawnDropText?.(runtime.player.x, runtime.player.y - 18, `${def.icon} ${def.shortLabel} 3:00`, `rgb(${def.auraColor})`);
        runtime.updateHUD?.();
        runtime.renderBuffHUD?.();
        runtime.showToast(wasActive ? `${def.label} refreshed (3:00)!` : `${def.label} activated (3:00)!`);
        if (runtime.townUI.activeBuildingId === 'guild' || runtime.townUI.activeBuildingId === 'buff_station') runtime.renderBuildingPanel();
        return true;
    };

    let lastBuffUiSec = '';
    let furnaceDomRefs = null;
    let innDomRefs = null;
    let guildDomRefs = null;

    function clearPanelDomRefs() {
        furnaceDomRefs = null;
        innDomRefs = null;
        guildDomRefs = null;
    }

    function clearContainer(container) {
        if (!container) return;
        if (typeof container.replaceChildren === 'function') {
            container.replaceChildren();
        } else {
            container.innerHTML = '';
            if (Array.isArray(container.children)) container.children.length = 0;
        }
    }

    function renderBarStockStrip(container, inv) {
        if (!container) return;
        clearContainer(container);
        for (const barKey of BAR_KEYS) {
            container.appendChild(createItemChipEl(barKey, {
                owned: Number(inv?.[barKey]) || 0,
                mode: 'stock',
                size: 12
            }));
        }
    }

    runtime.refreshFurnaceTimers = function(nowMs = Date.now()) {
        if (runtime.townUI.activeBuildingId !== 'furnace' || !furnaceDomRefs) return false;
        const summary = getSmeltQueueSummary(runtime, nowMs);
        if (furnaceDomRefs.stockWrap) {
            renderBarStockStrip(furnaceDomRefs.stockWrap, runtime.inventory);
        }
        if (furnaceDomRefs.queueInfoEl) {
            furnaceDomRefs.queueInfoEl.textContent = `Queue: ${summary.jobs.length}/${SMELT_MAX_JOBS} jobs (${summary.totalQueuedBars}/${SMELT_MAX_TOTAL_BARS} bars)`;
        }

        const hasReady = summary.totalReady > 0;
        furnaceDomRefs.claimTitle.textContent = `Claim Ready Bars (${summary.totalReady})`;
        if (furnaceDomRefs.claimReadyWrap) {
            const readyEntries = Object.entries(summary.readyBars || {}).filter(([, v]) => v > 0);
            if (readyEntries.length > 0) {
                clearContainer(furnaceDomRefs.claimReadyWrap);
                appendOutputChips(furnaceDomRefs.claimReadyWrap, Object.fromEntries(readyEntries), { size: 12 });
                furnaceDomRefs.claimSub.textContent = '';
            } else {
                clearContainer(furnaceDomRefs.claimReadyWrap);
                furnaceDomRefs.claimSub.textContent = 'No completed bars ready yet.';
            }
        } else {
            const readyText = hasReady
                ? Object.entries(summary.readyBars).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(', ')
                : 'No completed bars ready yet.';
            furnaceDomRefs.claimSub.textContent = readyText;
        }
        furnaceDomRefs.claimBadge.textContent = hasReady ? 'CLAIM' : 'WAIT';
        furnaceDomRefs.claimBadge.className = (hasReady ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap';
        furnaceDomRefs.claimBtn.disabled = !hasReady;
        furnaceDomRefs.claimBtn.classList.toggle('opacity-60', !hasReady);
        furnaceDomRefs.claimBtn.classList.toggle('cursor-not-allowed', !hasReady);

        for (const j of summary.jobs) {
            const ref = furnaceDomRefs.jobRows.get(j.id);
            if (!ref) continue;
            ref.label.textContent = `${j.label} ×${j.remainingInJob} (${j.readyQty} ready, ${j.pendingQty} smelting)`;
            ref.status.className = j.pendingQty === 0 ? 'font-bold text-emerald-300' : 'town-muted';
            ref.status.textContent = j.pendingQty === 0 ? 'READY' : `${Math.ceil(j.remainingMs / 1000)}s left`;
        }
        return true;
    };

    runtime.refreshInnTimer = function() {
        if (runtime.townUI.activeBuildingId !== 'inn' || !innDomRefs) return false;
        const cd = runtime.townUI.innCooldown || 0;
        const onCd = cd > 0;
        const isFull = runtime.player.hp >= runtime.player.maxHp;
        innDomRefs.line2.textContent = onCd
            ? `Hearth warming up: ${Math.ceil(cd)}s remaining`
            : 'Rest to restore HP to full (free, 10s cooldown).';
        innDomRefs.restBadge.textContent = onCd ? `${Math.ceil(cd)}s` : (isFull ? 'FULL' : 'REST');
        innDomRefs.restBadge.className = ((onCd || isFull) ? 'town-badge-locked' : 'town-badge-ready') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap';
        const dis = onCd || isFull;
        innDomRefs.restBtn.disabled = dis;
        innDomRefs.restBtn.classList.toggle('opacity-60', dis);
        innDomRefs.restBtn.classList.toggle('cursor-not-allowed', dis);
        return true;
    };

    runtime.refreshGuildBuffTimers = function(nowMs = Date.now()) {
        if (runtime.townUI.activeBuildingId !== 'guild' || !guildDomRefs) return false;
        for (const def of Object.values(BUFF_DEFS)) {
            const badge = guildDomRefs.buffBadges.get(def.id);
            if (!badge) continue;
            const rem = runtime.buffs?.[def.id]?.remainingSec || 0;
            const active = rem > 0;
            const canAfford = hasResources(runtime.inventory, def.cost);
            badge.textContent = active ? formatTimer(rem) : (canAfford ? 'ACTIVATE' : 'NEED');
            badge.className = (canAfford ? 'town-badge-ready' : (active ? 'town-badge-owned' : 'town-badge-locked')) + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap';
        }
        for (const def of Object.values(ACTIVE_BUFF_DEFS)) {
            const badge = guildDomRefs.activeBuffBadges.get(def.id);
            if (!badge) continue;
            const active = isActiveBuffValid(runtime, def.id, nowMs);
            const remSec = active ? Math.max(0, (runtime.activeBuffs[def.id].expiresAt - nowMs) / 1000) : 0;
            const canAfford = hasResources(runtime.inventory, def.cost);
            badge.textContent = active ? formatTimer(remSec) : (canAfford ? 'ACTIVATE' : 'NEED');
            badge.className = (canAfford ? 'town-badge-ready' : (active ? 'town-badge-owned' : 'town-badge-locked')) + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap';
        }
        return true;
    };

    runtime.updateBuffs = function(dt) {
        if (!runtime.buffs || typeof runtime.buffs !== 'object') return;
        let expiredAny = false;
        let activeSig = '';
        for (const id of Object.keys(BUFF_DEFS)) {
            const entry = runtime.buffs[id];
            if (!entry || !Number.isFinite(entry.remainingSec) || entry.remainingSec <= 0) {
                if (entry) { delete runtime.buffs[id]; expiredAny = true; }
                continue;
            }
            entry.remainingSec = Math.max(0, entry.remainingSec - dt);
            if (id === 'vitality' && entry.remainingSec > 0 && runtime.player.hp > 0 && runtime.player.hp < runtime.player.maxHp) {
                runtime.player.hp = Math.min(runtime.player.maxHp, runtime.player.hp + BUFF_DEFS.vitality.regenPerSec * dt);
            }
            if (entry.remainingSec <= 0) {
                delete runtime.buffs[id];
                expiredAny = true;
                runtime.showToast?.(`${BUFF_DEFS[id].label} expired.`);
            } else {
                activeSig += `${id}:${Math.ceil(entry.remainingSec)},`;
            }
        }
        for (const [id, def] of Object.entries(ACTIVE_BUFF_DEFS)) {
            const entry = runtime.activeBuffs?.[id];
            if (!entry) continue;
            const remaining = (Number(entry.expiresAt) - Date.now()) / 1000;
            if (!Number.isFinite(remaining) || remaining <= 0) {
                delete runtime.activeBuffs[id];
                expiredAny = true;
                runtime.showToast?.(`${def.label} expired.`);
                continue;
            }
            activeSig += `${id}:${Math.ceil(remaining)},`;
            if (def.regenPerSec && runtime.player.hp > 0 && runtime.player.hp < runtime.player.maxHp) {
                runtime.player.hp = Math.min(runtime.player.maxHp, runtime.player.hp + def.regenPerSec * dt);
            }
        }
        if (expiredAny) {
            runtime.syncBuffEffects();
            runtime.updateHUD?.();
        }
        if (activeSig !== lastBuffUiSec || expiredAny) {
            lastBuffUiSec = activeSig;
            runtime.renderBuffHUD?.();
            if (runtime.buffs.vitality && runtime.updateHUD) {
                runtime.hudHpBar.style.width = `${Math.max(0, Math.min(100, (runtime.player.hp / runtime.player.maxHp) * 100))}%`;
                runtime.hudHpText.textContent = Math.ceil(runtime.player.hp);
            }
            if (runtime.townUI.activeBuildingId === 'guild') {
                if (!runtime.refreshGuildBuffTimers(Date.now())) runtime.renderBuildingPanel();
            }
        }
    };

    const promptBtn = document.getElementById('town-prompt');
    const promptText = document.getElementById('town-prompt-text');
    const panelEl = document.getElementById('town-building-panel');
    const panelIcon = document.getElementById('town-panel-icon');
    const panelTitle = document.getElementById('town-panel-title');
    const panelSubtitle = document.getElementById('town-panel-subtitle');
    const panelBody = document.getElementById('town-panel-body');
    const panelCloseBtn = document.getElementById('btn-town-panel-close');

    // Shared crafting/economy helpers used by both Craft Panel and Town Buildings
    runtime.craftPickaxe = function(tier) {
        if (!canUseBlacksmith(runtime)) {
            runtime.showToast(BLACKSMITH_STATION.message);
            return false;
        }
        const recipe = PICKAXE_RECIPES.find(r => r.tier === tier);
        if (!recipe) return false;
        const curTier = runtime.PICKAXES[runtime.player.pickaxeTier]?.tier ?? 0;
        const targetTier = runtime.PICKAXES[tier]?.tier ?? 0;
        if (curTier >= targetTier) {
            runtime.showToast(tier === 'crystal' ? 'Already owned!' : 'Already upgraded!');
            return false;
        }
        if (!hasResources(runtime.inventory, recipe.cost)) {
            runtime.showToast(`Need ${recipe.costText}!`);
            return false;
        }
        spendResources(runtime.inventory, recipe.cost);
        runtime.player.pickaxeTier = tier;
        runtime.SFX.craft();
        runtime.updateHUD();
        runtime.showToast(`Crafted ${recipe.label}!`);
        if (runtime.townUI.activeBuildingId === 'blacksmith') runtime.renderBuildingPanel();
        return true;
    };

    runtime.craftHealGel = function() {
        if (runtime.player.hp >= runtime.player.maxHp) {
            runtime.showToast('HP is already full!');
            return false;
        }
        if (runtime.inventory.gel < 2) {
            runtime.showToast('Need 2 Slime Gel!');
            return false;
        }
        runtime.inventory.gel -= 2;
        runtime.player.hp = Math.min(runtime.player.maxHp, runtime.player.hp + 40);
        runtime.SFX.heal();
        runtime.spawnParticles(runtime.player.x, runtime.player.y, '#34d399', 10);
        runtime.spawnDropText(runtime.player.x, runtime.player.y - 16, '+40 HP', '#34d399');
        runtime.updateHUD();
        runtime.showToast('Restored 40 HP!');
        if (runtime.townUI.activeBuildingId === 'shop') runtime.renderBuildingPanel();
        return true;
    };

    runtime.tradeTorches = function(cost, amount, label) {
        if (!hasResources(runtime.inventory, cost)) {
            runtime.showToast(`Need ${label}!`);
            return false;
        }
        spendResources(runtime.inventory, cost);
        runtime.inventory.torches += amount;
        runtime.SFX.craft();
        runtime.updateHUD();
        runtime.showToast(`+${amount} Torches acquired!`);
        if (runtime.townUI.activeBuildingId === 'shop') runtime.renderBuildingPanel();
        return true;
    };

    runtime.restAtInn = function() {
        if (runtime.townUI.innCooldown > 0) {
            runtime.showToast(`Inn resting cooldown: ${Math.ceil(runtime.townUI.innCooldown)}s`);
            return false;
        }
        if (runtime.player.hp >= runtime.player.maxHp) {
            runtime.showToast('HP is already full!');
            return false;
        }
        const healed = Math.ceil(runtime.player.maxHp - runtime.player.hp);
        runtime.player.hp = runtime.player.maxHp;
        runtime.townUI.innCooldown = INN_COOLDOWN_SEC;
        runtime.SFX.heal();
        runtime.spawnParticles(runtime.player.x, runtime.player.y, '#34d399', 14);
        runtime.spawnDropText(runtime.player.x, runtime.player.y - 18, `+${healed} HP (Rested)`, '#34d399');
        runtime.updateHUD();
        runtime.showToast('Rested at the Inn! HP restored to full.');
        if (runtime.townUI.activeBuildingId === 'inn') runtime.renderBuildingPanel();
        return true;
    };

    runtime.closeBuildingPanel = function() {
        runtime.townUI.activeBuildingId = null;
        clearPanelDomRefs();
        if (panelEl) panelEl.classList.add('hidden');
        runtime.refreshTownPrompt();
    };

    runtime.openBuildingPanel = function(buildingId) {
        if (runtime.mpState.scene !== 'town') return;
        const b = TOWN_BUILDINGS.find(item => item.id === buildingId);
        if (!b || !panelEl) return;
        runtime.townUI.activeBuildingId = b.id;
        if (runtime.craftPanel) runtime.craftPanel.classList.add('hidden');
        panelEl.classList.remove('hidden');
        runtime.refreshTownPrompt();
        runtime.renderBuildingPanel();
    };

    runtime.interactWithNearbyBuilding = function() {
        if (runtime.mpState.scene !== 'town') return false;
        if (runtime.townUI.activeBuildingId) {
            runtime.closeBuildingPanel();
            return true;
        }
        const b = runtime.townUI.nearbyBuilding;
        if (!b) return false;
        runtime.SFX.unlock();
        runtime.openBuildingPanel(b.id);
        return true;
    };

    runtime.refreshTownPrompt = function() {
        if (!promptBtn || !promptText) return;
        const show = runtime.mpState.scene === 'town' &&
            Boolean(runtime.townUI.nearbyBuilding) &&
            !runtime.townUI.activeBuildingId;
        if (!show) {
            promptBtn.classList.add('hidden');
            return;
        }
        const b = runtime.townUI.nearbyBuilding;
        promptText.textContent = `${b.icon} ${b.shortLabel}`;
        promptBtn.classList.remove('hidden');
    };

    function createActionRow({
        title, sub, badge, badgeClass, disabled, onClick,
        iconKey, costMap, outputMap, inventory, outputPrefix
    }) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'town-action-row ck-action-card w-full text-left rounded-lg p-2' +
            (disabled ? ' opacity-60 cursor-not-allowed' : '');
        btn.title = sub ? `${title} — ${sub}` : (title || '');

        const head = document.createElement('div');
        head.className = 'ck-action-head';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'ck-action-title-wrap';
        if (iconKey) {
            titleWrap.appendChild(createItemIconEl(iconKey, { size: 15, title }));
        }
        const t = document.createElement('span');
        t.className = 'ck-action-title font-bold text-xs';
        t.textContent = title || '';
        t.title = title || '';
        titleWrap.appendChild(t);

        const right = document.createElement('span');
        right.className = `${badgeClass || ''} ck-action-badge`.trim();
        right.textContent = badge || '';
        right.title = badge || '';
        head.append(titleWrap, right);
        btn.appendChild(head);

        const s = document.createElement('div');
        s.className = 'ck-action-sub text-[10px] town-muted';
        s.textContent = sub || '';
        s.title = sub || '';
        btn.appendChild(s);

        const hasCostChips = costMap && typeof costMap === 'object' && Object.keys(costMap).length > 0;
        const hasOutputChips = outputMap && typeof outputMap === 'object' && Object.keys(outputMap).length > 0;
        if (hasOutputChips) {
            const outputRow = document.createElement('div');
            outputRow.className = 'ck-chip-row ck-output-row flex flex-wrap items-center gap-1';
            appendOutputChips(outputRow, outputMap, {
                size: 11,
                prefix: outputPrefix !== undefined ? outputPrefix : '+'
            });
            btn.appendChild(outputRow);
        }
        if (hasCostChips) {
            const costRow = document.createElement('div');
            costRow.className = 'ck-chip-row ck-cost-row flex flex-wrap items-center gap-1';
            appendCostChips(costRow, costMap, inventory || runtime.inventory, { size: 11 });
            btn.appendChild(costRow);
        }

        btn._titleEl = t;
        btn._subEl = s;
        btn._badgeEl = right;

        if (typeof onClick === 'function') {
            btn.disabled = Boolean(disabled);
            btn.addEventListener('click', (e) => {
                if (btn.disabled) return;
                onClick(e);
            });
        }
        return btn;
    }

    runtime.renderBuildingPanel = function() {
        const id = runtime.townUI.activeBuildingId;
        const b = TOWN_BUILDINGS.find(item => item.id === id);
        if (!b || !panelBody || !panelTitle || !panelSubtitle || !panelIcon) return;

        clearPanelDomRefs();
        panelIcon.textContent = b.icon;
        panelTitle.textContent = b.name;
        panelSubtitle.textContent = b.subtitle;
        panelBody.innerHTML = '';

        const curTier = runtime.PICKAXES[runtime.player.pickaxeTier]?.tier ?? 0;

        if (id === 'furnace') {
            const nowMs = Date.now();
            const summary = getSmeltQueueSummary(runtime, nowMs);
            const info = document.createElement('div');
            info.className = 'town-info-box rounded-lg p-2 text-[10px] mb-1 flex flex-col gap-1.5';
            const stockWrap = document.createElement('div');
            stockWrap.className = 'ck-chip-row flex flex-wrap items-center gap-1';
            renderBarStockStrip(stockWrap, runtime.inventory);
            const queueInfoEl = document.createElement('div');
            queueInfoEl.className = 'town-muted font-semibold';
            queueInfoEl.textContent = `Queue: ${summary.jobs.length}/${SMELT_MAX_JOBS} jobs (${summary.totalQueuedBars}/${SMELT_MAX_TOTAL_BARS} bars)`;
            info.append(stockWrap, queueInfoEl);
            panelBody.appendChild(info);

            // Claim ready bars button (kept as a stable DOM node; timers update text/chips in place)
            const hasReady = summary.totalReady > 0;
            const readyEntries = Object.entries(summary.readyBars || {}).filter(([, v]) => v > 0);
            const claimBtn = createActionRow({
                title: `Claim Ready Bars (${summary.totalReady})`,
                sub: hasReady ? '' : 'No completed bars ready yet.',
                badge: hasReady ? 'CLAIM' : 'WAIT',
                badgeClass: (hasReady ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: !hasReady,
                onClick: async () => {
                    const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                    const res = runtime.tryClaimSmeltedBars
                        ? await runtime.tryClaimSmeltedBars({ nowMs: Date.now(), commitSave })
                        : await claimSmeltedBars(runtime, { nowMs: Date.now(), commitSave });
                    if (res.ok) {
                        runtime.SFX?.craft?.();
                        const got = Object.entries(res.claimed || {}).map(([k, v]) => `+${v} ${k}`).join(', ');
                        runtime.showToast(`Claimed ${got}!`);
                    } else if (res.reason === 'conflict') {
                        runtime.showToast('Claim cancelled — cloud save newer.');
                    } else if (res.reason === 'busy') {
                        runtime.showToast('Another transaction is in progress.');
                    }
                    runtime.updateHUD();
                    if (runtime.townUI.activeBuildingId === 'furnace') runtime.renderBuildingPanel();
                }
            });
            const claimReadyWrap = document.createElement('div');
            claimReadyWrap.className = 'ck-chip-row ck-output-row flex flex-wrap items-center gap-1';
            if (readyEntries.length > 0) {
                appendOutputChips(claimReadyWrap, Object.fromEntries(readyEntries), { size: 12 });
            }
            claimBtn.appendChild(claimReadyWrap);
            panelBody.appendChild(claimBtn);

            const claimTitle = claimBtn._titleEl;
            const claimSub = claimBtn._subEl;
            const claimBadge = claimBtn._badgeEl;
            const jobRows = new Map();

            // Active/queued timestamp countdown rows (computed from Date.now(), never tick counters)
            if (summary.jobs.length > 0) {
                const qHeader = document.createElement('div');
                qHeader.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
                qHeader.textContent = 'Smelting Queue (Live Timestamp)';
                panelBody.appendChild(qHeader);
                for (const j of summary.jobs) {
                    const statusLabel = j.pendingQty === 0
                        ? 'READY'
                        : `${Math.ceil(j.remainingMs / 1000)}s left`;
                    const row = document.createElement('div');
                    row.className = 'town-info-box ck-queue-row rounded-lg p-2 text-[10px]';
                    const leftWrap = document.createElement('span');
                    leftWrap.className = 'ck-card-head';
                    const rec = SMELT_RECIPES[j.recipeId];
                    leftWrap.appendChild(createItemIconEl(rec?.outputKey || j.outputKey || 'unknown', { size: 14, title: j.label }));
                    const l = document.createElement('span');
                    l.className = 'ck-wrap-text';
                    const jobText = `${j.label} ×${j.remainingInJob} (${j.readyQty} ready, ${j.pendingQty} smelting)`;
                    l.textContent = jobText;
                    l.title = jobText;
                    leftWrap.appendChild(l);
                    const r = document.createElement('span');
                    r.className = (j.pendingQty === 0 ? 'font-bold text-emerald-300' : 'town-muted') + ' ck-action-badge';
                    r.textContent = statusLabel;
                    row.append(leftWrap, r);
                    panelBody.appendChild(row);
                    jobRows.set(j.id, { label: l, status: r });
                }
            }
            furnaceDomRefs = { infoEl: info, stockWrap, queueInfoEl, claimBtn, claimTitle, claimSub, claimReadyWrap, claimBadge, jobRows };

            // Smelt recipe buttons
            const rHeader = document.createElement('div');
            rHeader.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
            rHeader.textContent = 'Smelt Ore into Bars';
            panelBody.appendChild(rHeader);
            for (const rid of SMELT_RECIPE_IDS) {
                const rec = SMELT_RECIPES[rid];
                const canAfford = hasResources(runtime.inventory, rec.cost);
                const canQueue = summary.freeJobSlots > 0 && summary.freeBarCapacity >= 1;
                panelBody.appendChild(createActionRow({
                    iconKey: rec.outputKey,
                    title: `${rec.label} (${Math.round(rec.durationMs / 1000)}s)`,
                    sub: 'Input → Output',
                    costMap: rec.cost,
                    outputMap: { [rec.outputKey]: rec.outputPerUnit || 1 },
                    inventory: runtime.inventory,
                    badge: !canQueue ? 'FULL' : (canAfford ? 'SMELT' : 'NEED'),
                    badgeClass: (canQueue && canAfford ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: !canQueue,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        const res = runtime.tryStartSmelt
                            ? await runtime.tryStartSmelt(rid, 1, { nowMs: Date.now(), commitSave })
                            : await startSmelt(runtime, rid, 1, { nowMs: Date.now(), commitSave });
                        if (res.ok) { runtime.SFX?.craft?.(); runtime.showToast(`Queued ${rec.label} (${Math.round(rec.durationMs / 1000)}s)!`); }
                        else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${rec.costText}!`);
                        else if (res.reason === 'queue_full' || res.reason === 'capacity_exceeded') runtime.showToast('Furnace queue is full!');
                        else if (res.reason === 'conflict') runtime.showToast('Smelt cancelled — cloud save newer.');
                        else if (res.reason === 'busy') runtime.showToast('Another transaction is in progress.');
                        runtime.updateHUD();
                        if (runtime.townUI.activeBuildingId === 'furnace') runtime.renderBuildingPanel();
                    }
                }));
            }
        } else if (id === 'blacksmith') {
            const dur = getPickaxeDurability(runtime, runtime.player.pickaxeTier);
            const curSpec = PICKAXE_SPECS[runtime.player.pickaxeTier];
            const temperTag = dur.temperLevel > 0 ? ` +${dur.temperLevel}` : '';
            const note = document.createElement('div');
            note.className = 'town-info-box rounded-lg p-2 text-[10px] mb-1 flex flex-col gap-1.5';
            const curLine = document.createElement('div');
            curLine.className = 'ck-card-head font-semibold text-[11px]';
            curLine.appendChild(createItemIconEl(`pickaxe_${runtime.player.pickaxeTier}`, { size: 15, title: curSpec.name }));
            const curText = document.createElement('span');
            curText.className = 'ck-wrap-text';
            const curSummary = `${curSpec.name}${temperTag} (${curSpec.damage} DMG) · Dur ${dur.current}/${dur.max}`;
            curText.textContent = curSummary;
            curText.title = curSummary;
            curLine.appendChild(curText);
            const barWrap = document.createElement('div');
            barWrap.className = 'ck-chip-row flex flex-wrap items-center gap-1';
            renderBarStockStrip(barWrap, runtime.inventory);
            note.append(curLine, barWrap);
            panelBody.appendChild(note);

            const repairCostText = Object.entries(curSpec.repairCost || {}).map(([k, v]) => `${v} ${k}`).join(', ');
            const needsRepair = dur.current < dur.max;
            panelBody.appendChild(createActionRow({
                iconKey: `pickaxe_${runtime.player.pickaxeTier}`,
                title: `Repair ${curSpec.name}`,
                sub: needsRepair ? `Restore ${dur.current} → ${dur.max}` : 'Durability is full.',
                costMap: needsRepair ? curSpec.repairCost : null,
                inventory: runtime.inventory,
                badge: needsRepair ? (hasResources(runtime.inventory, curSpec.repairCost) ? 'REPAIR' : 'NEED') : 'FULL',
                badgeClass: (needsRepair && hasResources(runtime.inventory, curSpec.repairCost) ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: !needsRepair,
                onClick: async () => {
                    const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                    const res = await repairPickaxe(runtime, runtime.player.pickaxeTier, { commitSave });
                    if (res.ok) { runtime.SFX.craft(); runtime.showToast(`${curSpec.name} repaired!`); }
                    else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${repairCostText}!`);
                    else if (res.reason === 'conflict') runtime.showToast('Repair cancelled — cloud save newer.');
                    runtime.updateHUD();
                    if (runtime.townUI.activeBuildingId === 'blacksmith') runtime.renderBuildingPanel();
                }
            }));

            // Temper (+0 -> +1 -> +2)
            const nextTemperSpec = dur.temperLevel < MAX_TEMPER_LEVEL ? PICKAXE_TEMPER_LEVELS[dur.temperLevel + 1] : null;
            const canAffordTemper = Boolean(nextTemperSpec && hasResources(runtime.inventory, nextTemperSpec.cost));
            panelBody.appendChild(createActionRow({
                iconKey: `pickaxe_${runtime.player.pickaxeTier}`,
                title: `Temper ${curSpec.name}${nextTemperSpec ? ` (${nextTemperSpec.label})` : ' (MAX)'}`,
                sub: nextTemperSpec
                    ? `+${Math.round(nextTemperSpec.speedBonus * 100)}% Speed, +${nextTemperSpec.maxDurabilityBonus} Max Dur`
                    : 'Maximum temper reached (+2).',
                costMap: nextTemperSpec ? nextTemperSpec.cost : null,
                inventory: runtime.inventory,
                badge: nextTemperSpec ? (canAffordTemper ? 'TEMPER' : 'NEED') : 'MAX',
                badgeClass: (nextTemperSpec ? (canAffordTemper ? 'town-badge-ready' : 'town-badge-locked') : 'town-badge-owned') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: !nextTemperSpec,
                onClick: async () => {
                    const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                    const res = runtime.tryTemperPickaxe ? await runtime.tryTemperPickaxe(runtime.player.pickaxeTier, { commitSave }) : { ok: false };
                    if (res.ok) { runtime.SFX.craft(); runtime.showToast(`${curSpec.name} tempered to +${res.temperLevel}!`); }
                    else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${nextTemperSpec.costText}!`);
                    else if (res.reason === 'conflict') runtime.showToast('Temper cancelled — cloud save newer.');
                    runtime.updateHUD();
                    if (runtime.townUI.activeBuildingId === 'blacksmith') runtime.renderBuildingPanel();
                }
            }));

            // Ascend to next tier (carries ratio durability, resets temper to 0)
            const nextAscend = Object.values(PICKAXE_ASCEND_RECIPES).find(r => r.fromTier === runtime.player.pickaxeTier);
            if (nextAscend) {
                const canAffordAscend = hasResources(runtime.inventory, nextAscend.cost);
                panelBody.appendChild(createActionRow({
                    iconKey: `pickaxe_${nextAscend.toTier}`,
                    title: nextAscend.label,
                    sub: `Carries ${Math.round(nextAscend.carryRatio * 100)}% Dur (temper resets)`,
                    costMap: nextAscend.cost,
                    outputMap: { [`pickaxe_${nextAscend.toTier}`]: 1 },
                    outputPrefix: '→ ',
                    inventory: runtime.inventory,
                    badge: canAffordAscend ? 'ASCEND' : 'NEED',
                    badgeClass: (canAffordAscend ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: false,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        const res = runtime.tryAscendPickaxe ? await runtime.tryAscendPickaxe(nextAscend.toTier, { commitSave }) : { ok: false };
                        if (res.ok) { runtime.SFX.craft(); runtime.showToast(`Ascended to ${PICKAXE_SPECS[res.toTier].name}!`); }
                        else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${nextAscend.costText}!`);
                        else if (res.reason === 'conflict') runtime.showToast('Ascend cancelled — cloud save newer.');
                        runtime.updateHUD();
                        if (runtime.townUI.activeBuildingId === 'blacksmith') runtime.renderBuildingPanel();
                    }
                }));
            }

            // Trinket crafting & 2-slot equip hooks
            const tHeader = document.createElement('div');
            tHeader.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
            tHeader.textContent = 'Trinkets (2 Passive Slots)';
            panelBody.appendChild(tHeader);
            Object.values(TRINKET_DEFS).forEach(def => {
                const owned = Boolean(runtime.ownedTrinkets?.[def.id]);
                const slotIdx = Array.isArray(runtime.equippedTrinkets) ? runtime.equippedTrinkets.indexOf(def.id) : -1;
                const equipped = slotIdx !== -1;
                const badge = !owned ? (hasResources(runtime.inventory, def.cost) ? 'CRAFT' : 'NEED') : (equipped ? 'UNEQUIP' : 'EQUIP');
                panelBody.appendChild(createActionRow({
                    iconKey: def.id,
                    title: def.name,
                    sub: def.stats,
                    costMap: owned ? null : def.cost,
                    outputMap: owned ? null : { [def.id]: 1 },
                    inventory: runtime.inventory,
                    badge,
                    badgeClass: (equipped ? 'town-badge-owned' : ((owned || hasResources(runtime.inventory, def.cost)) ? 'town-badge-ready' : 'town-badge-locked')) + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: false,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        if (!owned) {
                            const res = await craftTrinket(runtime, def.id, { commitSave });
                            if (res.ok) { runtime.SFX.craft(); runtime.showToast(`Crafted ${def.name}!`); }
                            else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${def.costText}!`);
                            else if (res.reason === 'conflict') runtime.showToast('Craft cancelled — cloud save newer.');
                            else if (res.reason === 'busy') runtime.showToast('Another transaction is in progress.');
                        } else if (equipped) {
                            const res = await unequipTrinket(runtime, slotIdx, { commitSave });
                            if (res?.ok) runtime.showToast(`Unequipped ${def.name}.`);
                            else if (res?.reason === 'conflict') runtime.showToast('Unequip cancelled — cloud save newer.');
                        } else {
                            const res = await equipTrinket(runtime, def.id, -1, { commitSave });
                            if (res?.ok) runtime.showToast(`Equipped ${def.name}.`);
                            else if (res?.reason === 'conflict') runtime.showToast('Equip cancelled — cloud save newer.');
                        }
                        runtime.updateHUD();
                        if (runtime.townUI.activeBuildingId === 'blacksmith') runtime.renderBuildingPanel();
                    }
                }));
            });

            // Wood starter row
            panelBody.appendChild(createActionRow({
                iconKey: 'pickaxe_wood',
                title: 'Wood Pickaxe',
                sub: '1x Mine | 12 DMG | Starter tool',
                badge: curTier === 0 ? 'EQUIPPED' : 'OWNED',
                badgeClass: 'town-badge-owned text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: true,
                onClick: () => {}
            }));

            PICKAXE_RECIPES.forEach(recipe => {
                const targetTier = runtime.PICKAXES[recipe.tier].tier;
                const owned = curTier >= targetTier;
                const canAfford = !owned && hasResources(runtime.inventory, recipe.cost);
                panelBody.appendChild(createActionRow({
                    iconKey: `pickaxe_${recipe.tier}`,
                    title: recipe.label,
                    sub: recipe.stats,
                    costMap: owned ? null : recipe.cost,
                    inventory: runtime.inventory,
                    badge: owned ? 'OWNED' : (canAfford ? 'UPGRADE' : 'NEED'),
                    badgeClass: owned
                        ? 'town-badge-owned text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap'
                        : (canAfford
                            ? 'town-badge-ready text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap'
                            : 'town-badge-locked text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap'),
                    disabled: owned,
                    onClick: () => runtime.craftPickaxe(recipe.tier)
                }));
            });
        } else if (id === 'inn') {
            const hpPct = Math.round((runtime.player.hp / runtime.player.maxHp) * 100);
            const info = document.createElement('div');
            info.className = 'town-info-box rounded-lg p-2.5 text-[11px] flex flex-col gap-1';
            const line1 = document.createElement('div');
            line1.className = 'font-bold';
            line1.textContent = `Current HP: ${Math.ceil(runtime.player.hp)} / ${runtime.player.maxHp} (${hpPct}%)`;
            const line2 = document.createElement('div');
            line2.className = 'town-muted text-[10px]';
            line2.textContent = runtime.townUI.innCooldown > 0
                ? `Hearth warming up: ${Math.ceil(runtime.townUI.innCooldown)}s remaining`
                : 'Rest to restore HP to full (free, 10s cooldown).';
            info.append(line1, line2);
            panelBody.appendChild(info);

            const isFull = runtime.player.hp >= runtime.player.maxHp;
            const onCd = runtime.townUI.innCooldown > 0;
            const restBtn = createActionRow({
                title: 'Rest by the Hearth',
                sub: isFull ? 'You are already at full HP.' : 'Restore HP to 100% instantly.',
                badge: onCd ? `${Math.ceil(runtime.townUI.innCooldown)}s` : (isFull ? 'FULL' : 'REST'),
                badgeClass: (onCd || isFull)
                    ? 'town-badge-locked text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap'
                    : 'town-badge-ready text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: onCd || isFull,
                onClick: () => runtime.restAtInn()
            });
            panelBody.appendChild(restBtn);
            innDomRefs = { line2, restBtn, restBadge: restBtn._badgeEl };
        } else if (id === 'shop') {
            const invNote = document.createElement('div');
            invNote.className = 'town-info-box ck-chip-row rounded-lg p-2 flex flex-wrap items-center gap-1';
            for (const key of ['dirt', 'stone', 'ore', 'gel', 'torches']) {
                invNote.appendChild(createItemChipEl(key, {
                    owned: Number(runtime.inventory[key]) || 0,
                    mode: 'stock',
                    size: 12
                }));
            }
            panelBody.appendChild(invNote);

            panelBody.appendChild(createActionRow({
                iconKey: 'torches',
                title: '2x Torch',
                sub: 'Dirt / Clay trade',
                costMap: { dirt: 2 },
                outputMap: { torches: 2 },
                inventory: runtime.inventory,
                badge: runtime.inventory.dirt >= 2 ? 'BUY' : 'NEED',
                badgeClass: (runtime.inventory.dirt >= 2 ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: false,
                onClick: () => runtime.tradeTorches({ dirt: 2 }, 2, '2 Dirt/Clay')
            }));
            panelBody.appendChild(createActionRow({
                iconKey: 'torches',
                title: '2x Torch (Stone Trade)',
                sub: 'Stone trade',
                costMap: { stone: 2 },
                outputMap: { torches: 2 },
                inventory: runtime.inventory,
                badge: runtime.inventory.stone >= 2 ? 'BUY' : 'NEED',
                badgeClass: (runtime.inventory.stone >= 2 ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: false,
                onClick: () => runtime.tradeTorches({ stone: 2 }, 2, '2 Stone')
            }));
            panelBody.appendChild(createActionRow({
                iconKey: 'torches',
                title: '4x Torch (Ore Trade)',
                sub: 'Ore trade',
                costMap: { ore: 1 },
                outputMap: { torches: 4 },
                inventory: runtime.inventory,
                badge: runtime.inventory.ore >= 1 ? 'BUY' : 'NEED',
                badgeClass: (runtime.inventory.ore >= 1 ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: false,
                onClick: () => runtime.tradeTorches({ ore: 1 }, 4, '1 Ore')
            }));
            const fullHp = runtime.player.hp >= runtime.player.maxHp;
            const canHeal = !fullHp && runtime.inventory.gel >= 2;
            panelBody.appendChild(createActionRow({
                iconKey: 'healGel',
                title: 'Healing Gel (+40 HP)',
                sub: 'Restores 40 HP',
                costMap: { gel: 2 },
                outputMap: { hp: 40 },
                inventory: runtime.inventory,
                badge: fullHp ? 'FULL' : (canHeal ? 'USE' : 'NEED'),
                badgeClass: (canHeal ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: fullHp,
                onClick: () => runtime.craftHealGel()
            }));

            // Town Lobby-only atomic deposit: carried ores + bars -> Town Stash (txGuard protected).
            const depositKeys = ['ore', ...BAR_KEYS];
            const carried = depositKeys.reduce((sum, k) => {
                const n = Number(runtime.inventory?.[k]);
                return sum + (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
            }, 0);
            const stash = runtime.stash || {};
            const stashedTotal = depositKeys.reduce((sum, k) => {
                const n = Number(stash[k]);
                return sum + (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
            }, 0);
            panelBody.appendChild(createActionRow({
                iconKey: 'ore',
                title: 'Deposit Ores & Bars',
                sub: `Town Stash: ${stashedTotal} stored`,
                badge: carried > 0 ? `DEPOSIT ${carried}` : 'EMPTY',
                badgeClass: (carried > 0 ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                disabled: carried <= 0,
                onClick: async () => {
                    const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                    const res = runtime.tryDepositOresAndBars
                        ? await runtime.tryDepositOresAndBars({ commitSave })
                        : { ok: false, reason: 'lobby_required' };
                    if (res?.ok) {
                        runtime.SFX?.craft?.();
                        runtime.showToast?.(`Deposited ${res.total} ores/bars into Town Stash.`);
                    } else if (res?.reason === 'conflict') runtime.showToast?.('Deposit cancelled — cloud save newer.');
                    else if (res?.reason === 'nothing_to_deposit') runtime.showToast?.('Nothing to deposit.');
                    else runtime.showToast?.('Deposit available in Town Lobby only.');
                    runtime.updateHUD?.();
                    if (runtime.townUI && runtime.townUI.activeBuildingId === 'shop') runtime.renderBuildingPanel();
                }
            }));
        } else if (id === 'buff_station') {
            const crown = getCrownProgressSummary(runtime);
            const summary = document.createElement('div');
            summary.className = 'town-info-box rounded-lg p-2.5 text-[11px]';
            summary.textContent = crown.atMax
                ? `Crown Rank ${crown.rank} (MAX) · +${crown.maxHpBonus} Max HP · +${Math.round(crown.miningSpeedBonus * 100)}% mining · +${Math.round(crown.dropBonus * 100)}% drops`
                : `Crown Rank ${crown.rank} · Progress ${crown.progress}/${crown.progressToNext} · Boss victories and Royal Offerings advance your rank.`;
            panelBody.appendChild(summary);
            const header = document.createElement('div');
            header.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
            header.textContent = 'Core Blessings';
            panelBody.appendChild(header);
            for (const def of Object.values(ACTIVE_BUFF_DEFS).filter(item => item.stationOnly)) {
                const active = isActiveBuffValid(runtime, def.id, Date.now());
                const affordable = hasResources(runtime.inventory, def.cost);
                panelBody.appendChild(createActionRow({
                    iconKey: def.id, title: def.label, sub: def.stats,
                    costMap: def.cost, outputMap: { [def.id]: 1 }, outputPrefix: '→ ', inventory: runtime.inventory,
                    badge: active ? formatTimer((runtime.activeBuffs[def.id].expiresAt - Date.now()) / 1000) : (affordable ? 'ACTIVATE' : 'NEED'),
                    badgeClass: (affordable ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: false,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        const res = runtime.tryActivateBuffStationBuff
                            ? await runtime.tryActivateBuffStationBuff(def.id, { commitSave })
                            : await activateBuffStationBuff(runtime, def.id, Date.now(), { commitSave });
                        if (res?.ok) { runtime.SFX?.heal?.(); runtime.showToast?.(`${def.label} active!`); }
                        else if (res?.reason === 'insufficient_resources') runtime.showToast?.(`Need ${def.costText}!`);
                        else if (res?.reason === 'conflict') runtime.showToast?.('Blessing cancelled — cloud save newer.');
                        else if (res?.reason === 'station_required') runtime.showToast?.(BUFF_STATION.message);
                        else if (res?.reason === 'busy') runtime.showToast?.('Another transaction is in progress.');
                        runtime.updateHUD?.();
                        if (runtime.townUI.activeBuildingId === 'buff_station') runtime.renderBuildingPanel();
                    }
                }));
            }
        } else if (id === 'guild') {
            const portal = runtime.TOWN_PORTAL || { x: 480, y: 158 };
            const hint = getDirectionHint(runtime.player.x, runtime.player.y, portal.x, portal.y);
            const saveStatus = document.getElementById('save-status')?.textContent || 'Cloud: Waiting';
            const accountStatus = document.getElementById('account-type-label')?.textContent || 'Status: Guest';

            const makeCard = (heading, text, sub = '') => {
                const box = document.createElement('div');
                box.className = 'town-info-box rounded-lg p-2.5 text-[11px] flex flex-col gap-0.5';
                const h = document.createElement('div');
                h.className = 'font-bold text-[10px] uppercase tracking-wider town-muted';
                h.textContent = heading;
                const main = document.createElement('div');
                main.className = 'font-bold';
                main.textContent = text;
                box.append(h, main);
                if (sub) {
                    const s = document.createElement('div');
                    s.className = 'text-[10px] town-muted';
                    s.textContent = sub;
                    box.appendChild(s);
                }
                return box;
            };

            const bossAlive = Boolean(runtime.boss);
            panelBody.appendChild(makeCard(
                'Objective: King Slime',
                bossAlive ? `Active (${Math.ceil(runtime.boss.hp)} / ${runtime.boss.maxHp} HP)` : 'Defeated!',
                bossAlive
                    ? `Crowns earned: ${runtime.inventory.crowns} · Break minions to drop its shield.`
                    : `Crowns earned: ${runtime.inventory.crowns} · Use NEW MAP inside the mine for a fresh cave.`
            ));
            panelBody.appendChild(makeCard(
                'Mine Portal Direction',
                hint,
                'Walk into the glowing purple arch north of the crystal plaza.'
            ));
            panelBody.appendChild(makeCard(
                'Cloud Save & Account',
                saveStatus,
                accountStatus
            ));

            // Crown-based Buff Exchange (legacy + timestamp-based activeBuffs)
            const buffHeader = document.createElement('div');
            buffHeader.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
            buffHeader.textContent = 'Crown Buffs';
            panelBody.appendChild(buffHeader);

            const buffBadges = new Map();
            Object.values(BUFF_DEFS).forEach(def => {
                const rem = runtime.buffs?.[def.id]?.remainingSec || 0;
                const active = rem > 0;
                const canAfford = hasResources(runtime.inventory, def.cost);
                const badge = active ? formatTimer(rem) : (canAfford ? 'ACTIVATE' : 'NEED');
                const row = createActionRow({
                    iconKey: def.id,
                    title: def.label,
                    sub: def.stats,
                    costMap: def.cost,
                    outputMap: { [def.id]: 1 },
                    outputPrefix: '→ ',
                    inventory: runtime.inventory,
                    badge,
                    badgeClass: (canAfford ? 'town-badge-ready' : (active ? 'town-badge-owned' : 'town-badge-locked')) + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: false,
                    onClick: () => runtime.activateBuff(def.id)
                });
                panelBody.appendChild(row);
                buffBadges.set(def.id, row._badgeEl);
            });

            const activeBuffBadges = new Map();
            Object.values(ACTIVE_BUFF_DEFS).forEach(def => {
                const nowMs = Date.now();
                const active = isActiveBuffValid(runtime, def.id, nowMs);
                const remSec = active ? Math.max(0, (runtime.activeBuffs[def.id].expiresAt - nowMs) / 1000) : 0;
                const canAfford = hasResources(runtime.inventory, def.cost);
                const badge = active ? formatTimer(remSec) : (canAfford ? 'ACTIVATE' : 'NEED');
                const row = createActionRow({
                    iconKey: def.id,
                    title: def.label,
                    sub: def.stats,
                    costMap: def.cost,
                    outputMap: { [def.id]: 1 },
                    outputPrefix: '→ ',
                    inventory: runtime.inventory,
                    badge,
                    badgeClass: (canAfford ? 'town-badge-ready' : (active ? 'town-badge-owned' : 'town-badge-locked')) + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: false,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        const res = await activateTimedBuff(runtime, def.id, Date.now(), { commitSave });
                        if (res.ok) { runtime.syncBuffEffects?.(); runtime.SFX.heal(); runtime.showToast(`${def.label} active!`); }
                        else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${def.costText}!`);
                        else if (res.reason === 'conflict') runtime.showToast('Activation cancelled — cloud save newer.');
                        else if (res.reason === 'busy') runtime.showToast('Another transaction is in progress.');
                        runtime.updateHUD();
                        if (runtime.townUI.activeBuildingId === 'guild') runtime.renderBuildingPanel();
                    }
                });
                panelBody.appendChild(row);
                activeBuffBadges.set(def.id, row._badgeEl);
            });
            guildDomRefs = { buffBadges, activeBuffBadges };

            // Repeatable Royal Offerings (late-game boss-drop sink)
            const offerHeader = document.createElement('div');
            offerHeader.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
            offerHeader.textContent = 'Royal Offerings (Endgame Sink)';
            panelBody.appendChild(offerHeader);

            Object.values(ROYAL_OFFERING_DEFS).forEach(offering => {
                const canAfford = hasResources(runtime.inventory, offering.cost);
                panelBody.appendChild(createActionRow({
                    iconKey: offering.id,
                    title: offering.name,
                    sub: offering.stats,
                    costMap: offering.cost,
                    outputMap: offering.buffId ? { [offering.buffId]: 1 } : null,
                    outputPrefix: '→ ',
                    inventory: runtime.inventory,
                    badge: canAfford ? 'OFFER' : 'NEED',
                    badgeClass: (canAfford ? 'town-badge-ready' : 'town-badge-locked') + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: false,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        const res = await performRoyalOffering(runtime, offering.id, { nowMs: Date.now(), commitSave });
                        if (res.ok) { runtime.SFX.heal(); runtime.showToast(`${offering.name} granted!`); }
                        else if (res.reason === 'insufficient_resources') runtime.showToast(`Need ${offering.costText}!`);
                        else if (res.reason === 'conflict') runtime.showToast('Offering cancelled — cloud save newer.');
                        else if (res.reason === 'busy') runtime.showToast('Another transaction is in progress.');
                        runtime.updateHUD();
                        if (runtime.townUI.activeBuildingId === 'guild') runtime.renderBuildingPanel();
                    }
                }));
            });

            // Daily Bounties (UTC dayKey rollover + atomic claim)
            const bounty = ensureCurrentDailyBounty(runtime, Date.now());
            const bHeader = document.createElement('div');
            bHeader.className = 'font-bold text-[10px] uppercase tracking-wider town-muted mt-1';
            bHeader.textContent = `Daily Bounties (${bounty.dayKey})`;
            panelBody.appendChild(bHeader);
            for (const bId of DAILY_BOUNTY_IDS) {
                const def = DAILY_BOUNTY_DEFS[bId];
                const prog = bounty.progress[bId] || 0;
                const claimed = bounty.claimed[bId] === true;
                const complete = prog >= def.target;
                const badge = claimed ? 'CLAIMED' : (complete ? 'CLAIM' : `${prog}/${def.target}`);
                panelBody.appendChild(createActionRow({
                    iconKey: bId,
                    title: def.label,
                    sub: `Target: ${prog}/${def.target} · Reward`,
                    outputMap: def.reward,
                    badge,
                    badgeClass: (claimed ? 'town-badge-owned' : (complete ? 'town-badge-ready' : 'town-badge-locked')) + ' text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap',
                    disabled: claimed || !complete,
                    onClick: async () => {
                        const commitSave = window.saveGameToCloud ? () => window.saveGameToCloud(false, { immediate: true }) : undefined;
                        const res = await claimDailyBounty(runtime, bId, { nowMs: Date.now(), commitSave });
                        if (res.ok) { runtime.SFX.victory(); runtime.showToast(`Claimed: ${def.rewardText}!`); }
                        else if (res.reason === 'conflict') runtime.showToast('Claim cancelled — cloud save newer.');
                        else if (res.reason === 'already_claimed') runtime.showToast('Already claimed today.');
                        runtime.updateHUD();
                        if (runtime.townUI.activeBuildingId === 'guild') runtime.renderBuildingPanel();
                    }
                }));
            }
        }
    };

    let lastFurnaceUiSec = 0;
    runtime.updateTownBuildings = function(dt) {
        if (runtime.townUI.innCooldown > 0) {
            const prevSec = Math.ceil(runtime.townUI.innCooldown);
            runtime.townUI.innCooldown = Math.max(0, runtime.townUI.innCooldown - dt);
            if (runtime.townUI.activeBuildingId === 'inn' && Math.ceil(runtime.townUI.innCooldown) !== prevSec) {
                if (!runtime.refreshInnTimer()) runtime.renderBuildingPanel();
            }
        }
        if (runtime.townUI.activeBuildingId === 'furnace') {
            const nowMs = Date.now();
            const nowSec = Math.floor(nowMs / 1000);
            if (nowSec !== lastFurnaceUiSec) {
                lastFurnaceUiSec = nowSec;
                if (!runtime.refreshFurnaceTimers(nowMs)) runtime.renderBuildingPanel();
            }
        }

        if (runtime.mpState.scene !== 'town') {
            if (runtime.townUI.nearbyBuilding) runtime.townUI.nearbyBuilding = null;
            if (runtime.townUI.activeBuildingId) runtime.closeBuildingPanel();
            else runtime.refreshTownPrompt();
            return;
        }

        let closest = null;
        let closestDist = Infinity;
        for (const b of TOWN_BUILDINGS) {
            const d = Math.hypot(runtime.player.x - b.x, runtime.player.y - b.y);
            if (d <= b.radius && d < closestDist) {
                closest = b;
                closestDist = d;
            }
        }

        const prevId = runtime.townUI.nearbyBuilding?.id || null;
        const nextId = closest?.id || null;
        runtime.townUI.nearbyBuilding = closest;

        if (runtime.townUI.activeBuildingId && nextId !== runtime.townUI.activeBuildingId) {
            runtime.closeBuildingPanel();
        } else if (prevId !== nextId) {
            runtime.refreshTownPrompt();
            if (runtime.refreshCraftPanelGate) runtime.refreshCraftPanelGate();
        }
    };

    runtime.drawTownBuildings = function(offsetX, offsetY) {
        const ctx = runtime.ctx;
        const nearbyId = runtime.townUI.nearbyBuilding?.id || null;
        const pulse = 0.55 + 0.35 * Math.sin(runtime.globalTime * 3.8);

        for (const b of TOWN_BUILDINGS) {
            const isNear = b.id === nearbyId;
            const mx = b.markerX + offsetX;
            const my = b.markerY + offsetY;
            const alpha = isNear ? 0.92 : (0.35 + pulse * 0.25);

            ctx.save();
            // Subtle floor ring at building entrance
            ctx.strokeStyle = `rgba(${b.ringColor}, ${alpha.toFixed(2)})`;
            ctx.lineWidth = isNear ? 3 : 2;
            ctx.beginPath();
            ctx.ellipse(mx, my + 8, isNear ? 22 + pulse * 3 : 16, isNear ? 10 + pulse * 1.5 : 7, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Compact floating sign label above entrance
            ctx.font = 'bold 9px Inter, sans-serif';
            ctx.textAlign = 'center';
            const label = `${b.icon} ${b.shortLabel.toUpperCase()}`;
            const tw = ctx.measureText(label).width;
            const boxW = tw + 10;
            const boxH = 15;
            const bx = Math.round(mx - boxW / 2);
            const by = Math.round(my - 18 - (isNear ? 2 : 0));

            ctx.fillStyle = isNear ? 'rgba(20, 32, 38, 0.94)' : 'rgba(18, 22, 24, 0.72)';
            ctx.strokeStyle = isNear ? `rgba(${b.ringColor}, 0.95)` : `rgba(${b.ringColor}, 0.55)`;
            ctx.lineWidth = isNear ? 1.5 : 1;
            ctx.fillRect(bx, by, boxW, boxH);
            ctx.strokeRect(bx, by, boxW, boxH);

            ctx.fillStyle = isNear ? '#fff4d6' : '#e6d7b7';
            ctx.fillText(label, mx, by + 11);
            ctx.restore();
        }
    };

    if (promptBtn) {
        promptBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            runtime.interactWithNearbyBuilding();
        });
    }
    if (panelCloseBtn) {
        panelCloseBtn.addEventListener('click', () => runtime.closeBuildingPanel());
    }
}
