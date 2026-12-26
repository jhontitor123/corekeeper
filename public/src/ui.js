import { startTownRecall, cancelTownRecall } from './recall/recall.js';
import { getPickaxeDurability } from './mining/durability.js';
import { BLACKSMITH_STATION, CRAFTING_RECIPES, BAR_KEYS, canUseBlacksmith } from './config/mechanics.js';
import { createItemIconEl, getItemIconMeta, appendCostChips, appendOutputChips } from './ui/itemIcons.js';

export const HUD_INVENTORY_GROUPS = Object.freeze({
    ores: Object.freeze(['ore']),
    bars: Object.freeze([...BAR_KEYS]),
    materials: Object.freeze(['dirt', 'stone', 'gel']),
    consumables: Object.freeze(['torches']),
    trophies: Object.freeze(['crowns'])
});

export function formatHudCount(value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function createResetGuard({ onConfirm, onArmChange, timeoutMs = 6000 } = {}) {
    let armed = false;
    let timer = null;

    function clearTimer() {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
    }

    function setArmed(next) {
        armed = !!next;
        if (typeof onArmChange === 'function') onArmChange(armed);
    }

    function cancel() {
        clearTimer();
        if (armed) setArmed(false);
    }

    function trigger() {
        if (!armed) {
            setArmed(true);
            clearTimer();
            timer = setTimeout(() => {
                timer = null;
                setArmed(false);
            }, timeoutMs);
            return false;
        }
        clearTimer();
        setArmed(false);
        if (typeof onConfirm === 'function') onConfirm();
        return true;
    }

    function confirm() {
        if (!armed) return false;
        clearTimer();
        setArmed(false);
        if (typeof onConfirm === 'function') onConfirm();
        return true;
    }

    return {
        isArmed() { return armed; },
        trigger,
        confirm,
        cancel
    };
}

export function getUiRefs() {
    return {
        mainMenuEl: document.getElementById('main-menu'),
        btnPlay: document.getElementById('btn-play'),
        btnMenuMute: document.getElementById('btn-menu-mute'),
        hudSceneBadge: document.getElementById('hud-scene-badge'),
        btnSceneToggle: document.getElementById('btn-scene-toggle'),
        hudHpBar: document.getElementById('hud-hp-bar'),
        hudHpText: document.getElementById('hud-hp-text'),
        hudDirt: document.getElementById('hud-dirt'),
        hudStone: document.getElementById('hud-stone'),
        hudOre: document.getElementById('hud-ore'),
        hudGel: document.getElementById('hud-gel'),
        hudTorches: document.getElementById('hud-torches'),
        hudCrowns: document.getElementById('hud-crowns'),
        hudPickaxe: document.getElementById('hud-pickaxe'),
        hudCompass: document.getElementById('hud-compass'),
        compassArrow: document.getElementById('compass-arrow'),
        compassDist: document.getElementById('compass-dist'),
        bossHud: document.getElementById('boss-hud'),
        bossShieldBadge: document.getElementById('boss-shield-badge'),
        bossHpBar: document.getElementById('boss-hp-bar'),
        bossHpText: document.getElementById('boss-hp-text'),
        toastEl: document.getElementById('toast'),
        saveStatusEl: document.getElementById('save-status'),
        btnMute: document.getElementById('btn-mute'),
        settingsBgmVolume: document.getElementById('settings-bgm-volume'),
        settingsBgmVolumeLabel: document.getElementById('settings-bgm-volume-label'),
        btnSettingsBgmMute: document.getElementById('btn-settings-bgm-mute'),
        recallHud: document.getElementById('recall-hud'),
        recallBar: document.getElementById('recall-bar'),
        recallText: document.getElementById('recall-text'),
        btnReset: document.getElementById('btn-reset'),
        resetConfirmModal: document.getElementById('reset-confirm-modal'),
        btnResetConfirmCancel: document.getElementById('btn-reset-confirm-cancel'),
        btnResetConfirmGo: document.getElementById('btn-reset-confirm-go'),
        btnCraftToggle: document.getElementById('btn-craft-toggle'),
        btnCraftClose: document.getElementById('btn-craft-close'),
        craftPanel: document.getElementById('craft-panel'),
        craftTorchBtn: document.getElementById('craft-torch'),
        craftStonePickBtn: document.getElementById('craft-stone-pick'),
        craftCopperPickBtn: document.getElementById('craft-copper-pick'),
        craftGoldPickBtn: document.getElementById('craft-gold-pick'),
        craftCrystalPickBtn: document.getElementById('craft-crystal-pick'),
        craftHealBtn: document.getElementById('craft-heal'),
        statusStonePick: document.getElementById('status-stone-pick'),
        statusCopperPick: document.getElementById('status-copper-pick'),
        statusGoldPick: document.getElementById('status-gold-pick'),
        statusCrystalPick: document.getElementById('status-crystal-pick'),
        btnMine: document.getElementById('btn-mine'),
        btnTorch: document.getElementById('btn-torch'),
        joystickZone: document.getElementById('joystick-zone'),
        joystickKnob: document.getElementById('joystick-knob'),
        townStatusBar: document.getElementById('town-status-bar'),
        townStatusBtns: Array.from(document.querySelectorAll('[data-town-status]')),
        buffHud: document.getElementById('buff-hud')
    };
}

export function installUi(runtime) {
    runtime.showToast = function(msg, duration = 2000) {

        runtime.toastEl.textContent = msg; runtime.toastEl.style.opacity = '1';
        clearTimeout(runtime.toastTimer);
        runtime.toastTimer = setTimeout(() => { runtime.toastEl.style.opacity = '0'; }, duration);

    };

    runtime.setCraftStatus = function(el, owned, atSmith = true) {
        if (owned) {
            el.textContent = 'OWNED';
            el.className = 'text-[10px] px-2 py-1 rounded bg-emerald-900/60 border border-emerald-500/50 text-emerald-300';
        } else if (!atSmith) {
            el.textContent = 'AT SMITH';
            el.className = 'text-[10px] px-2 py-1 rounded bg-stone-900 border border-amber-800/60 text-amber-300/70';
        } else {
            el.textContent = 'MAKE';
            el.className = 'text-[10px] px-2 py-1 rounded bg-stone-800 border border-stone-600 text-amber-100';
        }
    };

    // Lightweight durability readout attached inside/under the TOOL badge (zero styles.css edits)
    let durWrap = null;
    let durText = null;
    let durBar = null;
    let lastDurSig = '';
    function ensureDurabilityHUD() {
        if (durWrap || !runtime.hudPickaxe || !runtime.hudPickaxe.parentElement) return;
        const badge = runtime.hudPickaxe.parentElement;
        durWrap = document.createElement('div');
        durWrap.id = 'hud-durability-wrap';
        durWrap.style.cssText = 'display:flex;align-items:center;gap:5px;margin-top:2px;font-size:9px;letter-spacing:0.04em;line-height:1.1;';
        const track = document.createElement('div');
        track.style.cssText = 'width:48px;height:4px;background:#1c1917;border:1px solid #57534e;border-radius:2px;overflow:hidden;flex-shrink:0;';
        durBar = document.createElement('div');
        durBar.id = 'hud-durability-bar';
        durBar.style.cssText = 'height:100%;width:100%;background:#34d399;transition:width 120ms linear;';
        track.appendChild(durBar);
        durText = document.createElement('span');
        durText.id = 'hud-durability-text';
        durText.style.cssText = 'font-weight:700;color:#fde68a;white-space:nowrap;';
        durWrap.append(track, durText);
        badge.appendChild(durWrap);
    }

    function updateDurabilityHUD() {
        ensureDurabilityHUD();
        if (!durBar || !durText) return;
        const dur = getPickaxeDurability(runtime, runtime.player.pickaxeTier);
        const curInt = Math.round(dur.current);
        const sig = `${dur.tier}:${curInt}/${dur.max}:${dur.broken ? 1 : 0}`;
        if (sig === lastDurSig) return;
        lastDurSig = sig;
        const pct = Math.max(0, Math.min(100, dur.ratio * 100));
        durBar.style.width = `${pct}%`;
        if (dur.broken) {
            durBar.style.background = '#f43f5e';
            durText.style.color = '#fda4af';
            durText.textContent = `0/${dur.max} REPAIR AT SMITH`;
        } else if (dur.ratio <= 0.25) {
            durBar.style.background = '#f59e0b';
            durText.style.color = '#fcd34d';
            durText.textContent = `${curInt}/${dur.max}`;
        } else {
            durBar.style.background = '#34d399';
            durText.style.color = '#fde68a';
            durText.textContent = `${curInt}/${dur.max}`;
        }
    }

    function renderCraftButtonRow(btn, { iconKey, title, titleClass, subtitle, costMap, outputMap }) {
        if (!btn) return;
        const left = btn.firstElementChild;
        if (!left) return;
        left.className = 'min-w-0 flex-1 flex flex-col gap-1';
        const titleRow = document.createElement('div');
        titleRow.className = `flex items-center gap-1.5 font-bold ${titleClass || 'text-amber-100'}`;
        if (iconKey) titleRow.appendChild(createItemIconEl(iconKey, { size: 15, title }));
        const tSpan = document.createElement('span');
        tSpan.className = 'truncate';
        tSpan.textContent = title;
        titleRow.appendChild(tSpan);

        const subEl = document.createElement('div');
        subEl.className = 'text-[10px] text-stone-400';
        subEl.textContent = subtitle || '';

        const chipRow = document.createElement('div');
        chipRow.className = 'ck-chip-row flex flex-wrap items-center gap-1';
        if (costMap) appendCostChips(chipRow, costMap, runtime.inventory, { size: 11 });
        if (outputMap) appendOutputChips(chipRow, outputMap, { size: 11 });

        if (typeof left.replaceChildren === 'function') {
            left.replaceChildren(titleRow, subEl, chipRow);
        } else {
            left.innerHTML = '';
            left.appendChild(titleRow);
            left.appendChild(subEl);
            left.appendChild(chipRow);
        }
    }

    let lastGateAtSmith = null;
    runtime.refreshCraftPanelGate = function() {
        const atSmith = canUseBlacksmith(runtime);
        const curTier = runtime.PICKAXES[runtime.player.pickaxeTier].tier;
        renderCraftButtonRow(runtime.craftTorchBtn, {
            iconKey: 'torches',
            title: '2x Torch',
            titleClass: 'text-orange-300',
            subtitle: 'Field crafting',
            costMap: { dirt: 2 },
            outputMap: { torches: 2 }
        });
        renderCraftButtonRow(runtime.craftHealBtn, {
            iconKey: 'healGel',
            title: 'Healing Gel (+40 HP)',
            titleClass: 'text-emerald-300',
            subtitle: 'Restores 40 HP',
            costMap: { gel: 2 },
            outputMap: { hp: 40 }
        });

        const pickEntries = [
            [runtime.craftStonePickBtn, runtime.statusStonePick, runtime.PICKAXES.stone.tier, 'stone'],
            [runtime.craftCopperPickBtn, runtime.statusCopperPick, runtime.PICKAXES.copper.tier, 'copper'],
            [runtime.craftGoldPickBtn, runtime.statusGoldPick, runtime.PICKAXES.gold.tier, 'gold'],
            [runtime.craftCrystalPickBtn, runtime.statusCrystalPick, runtime.PICKAXES.crystal.tier, 'crystal']
        ];
        for (const [btn, statusEl, reqTier, tierKey] of pickEntries) {
            const owned = curTier >= reqTier;
            const rec = CRAFTING_RECIPES.pickaxes.find(r => r.tier === tierKey);
            if (rec) {
                renderCraftButtonRow(btn, {
                    iconKey: `pickaxe_${tierKey}`,
                    title: rec.label,
                    titleClass: rec.colorClass || 'text-amber-100',
                    subtitle: rec.stats,
                    costMap: owned ? null : rec.cost
                });
            }
            if (statusEl) runtime.setCraftStatus(statusEl, owned, atSmith);
            if (btn) {
                btn.disabled = !owned && !atSmith;
                btn.style.opacity = (!owned && !atSmith) ? '0.62' : '1';
                btn.title = (!owned && !atSmith)
                    ? `${BLACKSMITH_STATION.message}${rec ? ` (${rec.costText})` : ''}`
                    : (rec ? `Cost: ${rec.costText}` : '');
            }
        }
        lastGateAtSmith = atSmith;
    };

    // Persistent HUD inventory bar: Ores | divider | Bars | divider | preserved counters (in-place updates, zero rebuilds)
    let hudInvReady = false;
    const hudInvRefs = new Map();

    function makeHudInvChip(key, existingCountEl) {
        const meta = getItemIconMeta(key);
        const item = document.createElement('div');
        item.className = 'ck-hud-inv-item';
        if (item.dataset) item.dataset.hudItem = key;
        item.appendChild(createItemIconEl(key, { size: 16, title: meta.label }));

        const countEl = existingCountEl || document.createElement('span');
        if (!countEl.id) countEl.id = `hud-${key}`;
        countEl.className = 'ck-hud-inv-count font-bold';
        if (meta.accent && countEl.style) countEl.style.color = meta.accent;
        item.appendChild(countEl);

        const initialCount = 0;
        countEl.textContent = String(initialCount);
        item.title = `${meta.label}: ${initialCount}`;
        return { item, countEl, meta };
    }

    function makeHudGroup(keys, groupName, existingMap) {
        const group = document.createElement('div');
        group.className = 'ck-hud-inv-group';
        if (group.dataset) group.dataset.hudGroup = groupName;
        for (const key of keys) {
            const ref = makeHudInvChip(key, existingMap[key] || null);
            hudInvRefs.set(key, ref);
            group.appendChild(ref.item);
        }
        return group;
    }

    function makeHudDivider() {
        const div = document.createElement('span');
        div.className = 'ck-hud-divider';
        if (typeof div.setAttribute === 'function') div.setAttribute('aria-hidden', 'true');
        return div;
    }

    function ensureInventoryHUD() {
        if (hudInvReady) return true;
        const container = runtime.hudOre?.parentElement?.parentElement || null;
        if (!container) return false;
        hudInvReady = true;

        const existingMap = {
            dirt: runtime.hudDirt || null,
            stone: runtime.hudStone || null,
            ore: runtime.hudOre || null,
            gel: runtime.hudGel || null,
            torches: runtime.hudTorches || null,
            crowns: runtime.hudCrowns || null
        };

        container.className = `${container.className || ''} ck-hud-inv-bar`.trim();
        const nodes = [
            makeHudGroup(HUD_INVENTORY_GROUPS.ores, 'ores', existingMap),
            makeHudDivider(),
            makeHudGroup(HUD_INVENTORY_GROUPS.bars, 'bars', existingMap),
            makeHudDivider(),
            makeHudGroup(HUD_INVENTORY_GROUPS.materials, 'materials', existingMap),
            makeHudDivider(),
            makeHudGroup(HUD_INVENTORY_GROUPS.consumables, 'consumables', existingMap),
            makeHudDivider(),
            makeHudGroup(HUD_INVENTORY_GROUPS.trophies, 'trophies', existingMap)
        ];

        if (typeof container.replaceChildren === 'function') {
            container.replaceChildren(...nodes);
        } else {
            container.innerHTML = '';
            for (const n of nodes) container.appendChild(n);
        }
        runtime.hudInvRefs = hudInvRefs;
        return true;
    }

    function updateInventoryHUD() {
        const inv = runtime.inventory && typeof runtime.inventory === 'object' ? runtime.inventory : {};
        if (ensureInventoryHUD()) {
            for (const [key, ref] of hudInvRefs.entries()) {
                const count = formatHudCount(inv[key]);
                ref.countEl.textContent = String(count);
                ref.item.title = `${ref.meta.label}: ${count}`;
                if (ref.item.classList && typeof ref.item.classList.toggle === 'function') {
                    ref.item.classList.toggle('is-zero', count === 0);
                }
            }
            return;
        }
        if (runtime.hudDirt) runtime.hudDirt.textContent = String(formatHudCount(inv.dirt));
        if (runtime.hudStone) runtime.hudStone.textContent = String(formatHudCount(inv.stone));
        if (runtime.hudOre) runtime.hudOre.textContent = String(formatHudCount(inv.ore));
        if (runtime.hudGel) runtime.hudGel.textContent = String(formatHudCount(inv.gel));
        if (runtime.hudTorches) runtime.hudTorches.textContent = String(formatHudCount(inv.torches));
        if (runtime.hudCrowns) runtime.hudCrowns.textContent = String(formatHudCount(inv.crowns));
    }

    runtime.updateHUD = function() {

        updateInventoryHUD();
        runtime.hudPickaxe.textContent = runtime.PICKAXES[runtime.player.pickaxeTier].name;
        runtime.hudHpBar.style.width = `${Math.max(0, Math.min(100, (runtime.player.hp / runtime.player.maxHp) * 100))}%`;
        runtime.hudHpText.textContent = Math.ceil(runtime.player.hp);
        updateDurabilityHUD();
        runtime.refreshCraftPanelGate();
        if (runtime.renderBuffHUD) runtime.renderBuffHUD();

    };

    runtime.renderBuffHUD = function() {
        const el = runtime.buffHud;
        if (!el) return;
        const defs = runtime.BUFF_DEFS || {};
        const activeDefs = runtime.ACTIVE_BUFF_DEFS || {};
        const entries = [...Object.keys(defs), ...Object.keys(activeDefs)]
            .filter(id => (runtime.buffs?.[id]?.remainingSec || 0) > 0 || (Number(runtime.activeBuffs?.[id]?.expiresAt) || 0) > Date.now())
            .map(id => ({ def: defs[id] || activeDefs[id], rem: runtime.buffs?.[id]?.remainingSec || Math.max(0, (runtime.activeBuffs?.[id]?.expiresAt - Date.now()) / 1000) }));
        if (entries.length === 0) {
            el.classList.add('hidden');
            el.replaceChildren();
            return;
        }
        el.classList.remove('hidden');
        const nodes = entries.map(({ def, rem }) => {
            const s = Math.max(0, Math.ceil(rem));
            const mm = Math.floor(s / 60);
            const ss = String(s % 60).padStart(2, '0');
            const pill = document.createElement('span');
            pill.className = 'buff-pill buff-pill-' + def.id;
            pill.textContent = `${def.icon} ${def.shortLabel} ${mm}:${ss}`;
            return pill;
        });
        el.replaceChildren(...nodes);
    };

    // Sync BGM slider & mute button strictly from client-side BGM manager (localStorage only).
    function syncBgmSettingsUI() {
        const bgm = runtime.BGM;
        if (!bgm || typeof bgm.getBgmState !== 'function') return;
        const st = bgm.getBgmState();
        const pct = Math.round((st.volume ?? 0.3) * 100);
        if (runtime.settingsBgmVolume) runtime.settingsBgmVolume.value = String(pct);
        if (runtime.settingsBgmVolumeLabel) runtime.settingsBgmVolumeLabel.textContent = st.bgmMuted ? 'MUTED' : `${pct}%`;
        if (runtime.btnSettingsBgmMute) {
            runtime.btnSettingsBgmMute.textContent = st.bgmMuted ? 'OFF' : 'ON';
            runtime.btnSettingsBgmMute.setAttribute('aria-pressed', st.bgmMuted ? 'true' : 'false');
        }
    }
    syncBgmSettingsUI();

    if (runtime.settingsBgmVolume) {
        runtime.settingsBgmVolume.addEventListener('input', () => {
            if (!runtime.BGM) return;
            runtime.BGM.unlock?.();
            const raw = Number(runtime.settingsBgmVolume.value);
            const nextVol = Number.isFinite(raw) ? raw / 100 : 0.3;
            runtime.BGM.setBgmVolume(nextVol);
            if (nextVol > 0 && runtime.BGM.getBgmState().bgmMuted) {
                runtime.BGM.setBgmMuted(false);
            }
            syncBgmSettingsUI();
        });
    }
    if (runtime.btnSettingsBgmMute) {
        runtime.btnSettingsBgmMute.addEventListener('click', () => {
            if (!runtime.BGM) return;
            runtime.BGM.unlock?.();
            const next = !runtime.BGM.getBgmState().bgmMuted;
            runtime.BGM.setBgmMuted(next);
            syncBgmSettingsUI();
        });
    }

    function applyMasterMute(muted) {
        if (runtime.BGM) runtime.BGM.setMuted(muted);
        runtime.btnMenuMute.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
        runtime.btnMute.textContent = muted ? '🔇' : '🔊';
    }

    // Play as Guest button
    runtime.btnPlay.addEventListener('click', () => {
        runtime.SFX.unlock();
        if (runtime.BGM) runtime.BGM.unlock?.();
        runtime.mainMenuEl.classList.add('hidden');
        runtime.switchScene('town');
        if (window.loginAsGuestAndStart) window.loginAsGuestAndStart();
    });
    runtime.btnMenuMute.addEventListener('click', () => { runtime.SFX.unlock(); runtime.BGM?.unlock?.(); const m = runtime.SFX.toggleMute(); applyMasterMute(m); });
    runtime.btnSceneToggle.addEventListener('click', () => {
        runtime.SFX.unlock();
        runtime.BGM?.unlock?.();
        if (runtime.mpState.scene !== 'mine') return;
        if (runtime.mpState.recallTimer > 0) { cancelTownRecall(runtime, 'manual'); runtime.recallHud.classList.add('hidden'); runtime.showToast('Recall cancelled.'); }
        else { const dur = startTownRecall(runtime); runtime.recallHud.classList.remove('hidden'); runtime.SFX.portal(); runtime.showToast(`Channeling return to Town (${dur}s)...`); }
    });
    runtime.btnMine.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); runtime.touchMine.buttonHeld = true; }, { passive: false });
    runtime.btnMine.addEventListener('touchend', e => { e.preventDefault(); runtime.touchMine.buttonHeld = false; });
    runtime.btnMine.addEventListener('mousedown', () => runtime.touchMine.buttonHeld = true);
    runtime.btnMine.addEventListener('mouseup', () => runtime.touchMine.buttonHeld = false);
    runtime.btnTorch.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (runtime.mpState.scene === 'mine') runtime.placeTorchAtPlayerOrCursor(false); }, { passive: false });
    runtime.btnTorch.addEventListener('click', () => { if (runtime.mpState.scene === 'mine') runtime.placeTorchAtPlayerOrCursor(false); });
    runtime.btnMute.addEventListener('click', () => { runtime.SFX.unlock(); runtime.BGM?.unlock?.(); const m = runtime.SFX.toggleMute(); applyMasterMute(m); runtime.showToast(m ? 'Sound Off' : 'Sound On'); });
    runtime.resetGuard = createResetGuard({
        timeoutMs: 6000,
        onArmChange(armed) {
            if (runtime.resetConfirmModal) runtime.resetConfirmModal.classList.toggle('hidden', !armed);
            if (runtime.btnReset) {
                runtime.btnReset.textContent = armed ? 'YAKIN?' : 'NEW MAP';
                runtime.btnReset.classList.toggle('is-armed', armed);
            }
        },
        onConfirm() {
            runtime.generateMap();
            runtime.showToast('New cave generated!');
        }
    });
    runtime.requestMapReset = function() {
        const confirmed = runtime.resetGuard.trigger();
        if (!confirmed) runtime.showToast('Yakin reset map? Konfirmasi sekali lagi.', 2500);
        return confirmed;
    };
    runtime.btnReset.addEventListener('click', () => runtime.requestMapReset());
    if (runtime.btnResetConfirmCancel) runtime.btnResetConfirmCancel.addEventListener('click', () => runtime.resetGuard.cancel());
    if (runtime.btnResetConfirmGo) runtime.btnResetConfirmGo.addEventListener('click', () => runtime.resetGuard.confirm());
    runtime.btnCraftToggle.addEventListener('click', () => {
        if (runtime.refreshCraftPanelGate) runtime.refreshCraftPanelGate();
        runtime.craftPanel.classList.toggle('hidden');
    });
    runtime.btnCraftClose.addEventListener('click', () => runtime.craftPanel.classList.add('hidden'));

    runtime.craftTorchBtn.addEventListener('click', () => {
        if (runtime.tradeTorches) return runtime.tradeTorches({ dirt: 2 }, 2, '2 Dirt/Clay');
        if (runtime.inventory.dirt >= 2) { runtime.inventory.dirt -= 2; runtime.inventory.torches += 2; runtime.SFX.craft(); runtime.updateHUD(); runtime.showToast('+2 Torches crafted!'); } else runtime.showToast('Need 2 Dirt/Clay!');
    });
    runtime.craftStonePickBtn.addEventListener('click', () => runtime.craftPickaxe ? runtime.craftPickaxe('stone') : null);
    runtime.craftCopperPickBtn.addEventListener('click', () => runtime.craftPickaxe ? runtime.craftPickaxe('copper') : null);
    runtime.craftGoldPickBtn.addEventListener('click', () => runtime.craftPickaxe ? runtime.craftPickaxe('gold') : null);
    runtime.craftCrystalPickBtn.addEventListener('click', () => runtime.craftPickaxe ? runtime.craftPickaxe('crystal') : null);
    runtime.refreshTownStatusUI = function() {
        if (!runtime.townStatusBar) return;
        const inTown = runtime.mpState.scene === 'town';
        runtime.townStatusBar.classList.toggle('hidden', !inTown);
        const cur = runtime.mpState.status || '';
        runtime.townStatusBtns.forEach(btn => {
            const active = btn.dataset.townStatus === cur;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    };

    runtime.setTownStatus = function(next) {
        if (runtime.mpState.scene !== 'town') return;
        const allowed = { Ready: 'Ready', Mining: 'Mining', AFK: 'AFK' };
        const clean = allowed[next] || '';
        runtime.mpState.status = runtime.mpState.status === clean ? '' : clean;
        runtime.refreshTownStatusUI();
        if (window.syncMyTownPos) {
            window.syncMyTownPos(runtime.player.x, runtime.player.y, runtime.mpState.name, true, runtime.mpState.status);
        }
    };

    runtime.townStatusBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            runtime.setTownStatus(btn.dataset.townStatus);
        });
    });

    runtime.craftHealBtn.addEventListener('click', () => runtime.craftHealGel ? runtime.craftHealGel() : null);


}
