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
        recallHud: document.getElementById('recall-hud'),
        recallBar: document.getElementById('recall-bar'),
        recallText: document.getElementById('recall-text'),
        btnReset: document.getElementById('btn-reset'),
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
        joystickKnob: document.getElementById('joystick-knob')
    };
}

export function installUi(runtime) {
    runtime.showToast = function(msg, duration = 2000) {

        runtime.toastEl.textContent = msg; runtime.toastEl.style.opacity = '1';
        clearTimeout(runtime.toastTimer);
        runtime.toastTimer = setTimeout(() => { runtime.toastEl.style.opacity = '0'; }, duration);

    };

    runtime.setCraftStatus = function(el, owned) {

        el.textContent = owned ? 'OWNED' : 'MAKE';
        el.className = owned
            ? 'text-[10px] px-2 py-1 rounded bg-emerald-900/60 border border-emerald-500/50 text-emerald-300'
            : 'text-[10px] px-2 py-1 rounded bg-stone-800 border border-stone-600 text-amber-100';

    };

    runtime.updateHUD = function() {

        runtime.hudDirt.textContent = runtime.inventory.dirt; runtime.hudStone.textContent = runtime.inventory.stone; runtime.hudOre.textContent = runtime.inventory.ore;
        runtime.hudGel.textContent = runtime.inventory.gel; runtime.hudTorches.textContent = runtime.inventory.torches; runtime.hudCrowns.textContent = runtime.inventory.crowns;
        runtime.hudPickaxe.textContent = runtime.PICKAXES[runtime.player.pickaxeTier].name;
        runtime.hudHpBar.style.width = `${Math.max(0, Math.min(100, (runtime.player.hp / runtime.player.maxHp) * 100))}%`;
        runtime.hudHpText.textContent = Math.ceil(runtime.player.hp);
        const curTier = runtime.PICKAXES[runtime.player.pickaxeTier].tier;
        runtime.setCraftStatus(runtime.statusStonePick, curTier >= runtime.PICKAXES.stone.tier);
        runtime.setCraftStatus(runtime.statusCopperPick, curTier >= runtime.PICKAXES.copper.tier);
        runtime.setCraftStatus(runtime.statusGoldPick, curTier >= runtime.PICKAXES.gold.tier);
        runtime.setCraftStatus(runtime.statusCrystalPick, curTier >= runtime.PICKAXES.crystal.tier);

    };

    // Play as Guest button
    runtime.btnPlay.addEventListener('click', () => {
        runtime.SFX.unlock();
        runtime.mainMenuEl.classList.add('hidden');
        runtime.switchScene('town');
        if (window.loginAsGuestAndStart) window.loginAsGuestAndStart();
    });
    runtime.btnMenuMute.addEventListener('click', () => { runtime.SFX.unlock(); const m = runtime.SFX.toggleMute(); runtime.btnMenuMute.textContent = m ? '🔇 Sound: OFF' : '🔊 Sound: ON'; runtime.btnMute.textContent = m ? '🔇' : '🔊'; });
    runtime.btnSceneToggle.addEventListener('click', () => {
        runtime.SFX.unlock();
        if (runtime.mpState.scene !== 'mine') return;
        if (runtime.mpState.recallTimer > 0) { runtime.mpState.recallTimer = 0; runtime.recallHud.classList.add('hidden'); runtime.showToast('Recall cancelled.'); }
        else { runtime.mpState.recallTimer = runtime.mpState.recallDuration; runtime.recallHud.classList.remove('hidden'); runtime.SFX.portal(); runtime.showToast('Channeling return to Town (5s)...'); }
    });
    runtime.btnMine.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); runtime.touchMine.buttonHeld = true; }, { passive: false });
    runtime.btnMine.addEventListener('touchend', e => { e.preventDefault(); runtime.touchMine.buttonHeld = false; });
    runtime.btnMine.addEventListener('mousedown', () => runtime.touchMine.buttonHeld = true);
    runtime.btnMine.addEventListener('mouseup', () => runtime.touchMine.buttonHeld = false);
    runtime.btnTorch.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (runtime.mpState.scene === 'mine') runtime.placeTorchAtPlayerOrCursor(false); }, { passive: false });
    runtime.btnTorch.addEventListener('click', () => { if (runtime.mpState.scene === 'mine') runtime.placeTorchAtPlayerOrCursor(false); });
    runtime.btnMute.addEventListener('click', () => { runtime.SFX.unlock(); const m = runtime.SFX.toggleMute(); runtime.btnMute.textContent = m ? '🔇' : '🔊'; runtime.btnMenuMute.textContent = m ? '🔇 Sound: OFF' : '🔊 Sound: ON'; runtime.showToast(m ? 'Sound Off' : 'Sound On'); });
    runtime.btnReset.addEventListener('click', () => { runtime.generateMap(); runtime.showToast('New cave generated!'); });
    runtime.btnCraftToggle.addEventListener('click', () => runtime.craftPanel.classList.toggle('hidden'));
    runtime.btnCraftClose.addEventListener('click', () => runtime.craftPanel.classList.add('hidden'));

    runtime.craftTorchBtn.addEventListener('click', () => { if (runtime.inventory.dirt >= 2) { runtime.inventory.dirt -= 2; runtime.inventory.torches += 2; runtime.SFX.craft(); runtime.updateHUD(); runtime.showToast('+2 Torches crafted!'); } else runtime.showToast('Need 2 Dirt/Clay!'); });
    runtime.craftStonePickBtn.addEventListener('click', () => { if (runtime.PICKAXES[runtime.player.pickaxeTier].tier >= runtime.PICKAXES.stone.tier) return runtime.showToast('Already upgraded!'); if (runtime.inventory.stone >= 5) { runtime.inventory.stone -= 5; runtime.player.pickaxeTier = 'stone'; runtime.SFX.craft(); runtime.updateHUD(); runtime.showToast('Crafted Stone Pickaxe!'); } else runtime.showToast('Need 5 Stone!'); });
    runtime.craftCopperPickBtn.addEventListener('click', () => { if (runtime.PICKAXES[runtime.player.pickaxeTier].tier >= runtime.PICKAXES.copper.tier) return runtime.showToast('Already upgraded!'); if (runtime.inventory.ore >= 4 && runtime.inventory.stone >= 4) { runtime.inventory.ore -= 4; runtime.inventory.stone -= 4; runtime.player.pickaxeTier = 'copper'; runtime.SFX.craft(); runtime.updateHUD(); runtime.showToast('Crafted Copper Pickaxe!'); } else runtime.showToast('Need 4 Ore & 4 Stone!'); });
    runtime.craftGoldPickBtn.addEventListener('click', () => { if (runtime.PICKAXES[runtime.player.pickaxeTier].tier >= runtime.PICKAXES.gold.tier) return runtime.showToast('Already upgraded!'); if (runtime.inventory.ore >= 6 && runtime.inventory.stone >= 6) { runtime.inventory.ore -= 6; runtime.inventory.stone -= 6; runtime.player.pickaxeTier = 'gold'; runtime.SFX.craft(); runtime.updateHUD(); runtime.showToast('Crafted Golden Pickaxe!'); } else runtime.showToast('Need 6 Ore & 6 Stone!'); });
    runtime.craftCrystalPickBtn.addEventListener('click', () => { if (runtime.PICKAXES[runtime.player.pickaxeTier].tier >= runtime.PICKAXES.crystal.tier) return runtime.showToast('Already owned!'); if (runtime.inventory.ore >= 10 && runtime.inventory.gel >= 4) { runtime.inventory.ore -= 10; runtime.inventory.gel -= 4; runtime.player.pickaxeTier = 'crystal'; runtime.SFX.craft(); runtime.updateHUD(); runtime.showToast('Crafted Crystal Pickaxe!'); } else runtime.showToast('Need 10 Ore & 4 Slime Gel!'); });
    runtime.craftHealBtn.addEventListener('click', () => { if (runtime.player.hp >= runtime.player.maxHp) return runtime.showToast('HP is already full!'); if (runtime.inventory.gel >= 2) { runtime.inventory.gel -= 2; runtime.player.hp = Math.min(runtime.player.maxHp, runtime.player.hp + 40); runtime.SFX.heal(); runtime.spawnParticles(runtime.player.x, runtime.player.y, '#34d399', 10); runtime.spawnDropText(runtime.player.x, runtime.player.y - 16, '+40 HP', '#34d399'); runtime.updateHUD(); runtime.showToast('Restored 40 HP!'); } else runtime.showToast('Need 2 Slime Gel!'); });


}
