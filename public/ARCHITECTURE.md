# Core Keeper source map

The page uses native ES modules and Firebase Hosting serves `public/` directly. There is no build step.

## Where to edit

- `index.html` — page structure and stable DOM IDs only.
- `styles.css` — generated Tailwind utilities followed by the hand-written navy/parchment/brass skin, `#town-minimap`, and `env(safe-area-inset-*)` responsive rules.
- `src/config.js` — world dimensions, tile data, pickaxe data, Firebase config, and nickname cooldown.
- `src/config/mechanics.js` — single source of truth for balance & rules: pickaxe tiers/durability/repair costs, `PICKAXE_ASCEND_RECIPES` (`carryRatio: 0.75`, deterministic temper reset to `0`), `PICKAXE_TEMPER_LEVELS` (`+0`, `+1`, `+2` speed & `maxDurability` bonuses; never bypasses tier gates), `MAX_EFFECTIVE_MINING_SPEED_FACTOR` cap, `BLACKSMITH_STATION` / `STATION_REQUIREMENTS` / `canUseBlacksmith()`, ore +1 tier cap (`Crystal Ore` requires `Golden Pickaxe`), lower-tier & 0-durability speed multipliers, 2 trinket slots (`miner_ring`, `recall_charm`), timestamp-based active buffs (`mining_frenzy`, `slime_guard`), King Slime 10% HP spawn & leash/reset config, Town Recall base 5s, daily bounty definitions, and pure validators.
- `src/mining/durability.js` — backward-compatible `pickaxeTemper` (integer `0..2`, default `0`) and `pickaxeDurability` normalization (clamped `[0, effectiveMaxDurability]`), clamped decrement (`>= 0`), 0-durability heavy speed penalty (never softlocks mining), and centralized clamped `getEffectiveMiningSpeed()`.
- `src/crafting/repair.js` — atomic Blacksmith-gated `repairPickaxe()` (repairs up to tempered `maxDurability`) and `craftTrinket()` with resource checks, in-flight lock, and rollback on save conflict.
- `src/crafting/upgrade.js` — atomic Blacksmith-gated `ascendPickaxe()` (carries `floor(prevDur * carryRatio)` clamped to `[0, newMax]`, `0` durability stays `0` anti-softlock, resets `temperLevel` to `0`) and `temperPickaxe()` (`+0 -> +1 -> +2`, preserves broken `0` state) with shared in-flight lock and full RTDB conflict rollback.
- `src/combat/trinkets.js` — 2-slot `ownedTrinkets`/`equippedTrinkets` normalization & equip/unequip, timestamp-based `activeBuffs` expiry pruning, and centralized `calculateIncomingDamage()` (`slime_guard`).
- `src/combat/kingSlime.js` — King Slime entity factory (`homeX`/`homeY`, `activeMinionIds`, `shieldActive`, `shieldLocked`, `leashTimer`), 10% HP minion spawn helpers, and anti-cheese `resetBossFight()` / `updateBossLeash()` (clears fight minions & unlocks shield on leash timeout or Town exit).
- `src/recall/recall.js` — centralized Town Recall duration (`recall_charm` 5s → 3s), start/step, and cancel-on-hit invariant.
- `src/sync/dailyBounty.js` — UTC `dayKey` (`YYYY-MM-DD`) daily bounty rollover, progress counters (`crystal_ore`, `slime_slayer`, `king_slime`), and atomic `claimDailyBounty()` with conflict-guard rollback.
- `src/state.js` — initial mutable game state (`createState`), including backward-compatible defaults for `pickaxeDurability`, `ownedTrinkets`, `equippedTrinkets`, `activeBuffs`, and `dailyBounty`.
- `src/audio.js` — sound effects and mute state.
- `src/world.js` — tile helpers, map generation, boss entity & tracked minion spawning.
- `src/actions.js` — scene transitions (resets active King Slime fight on Town exit), collision/mining/durability/bounty progress/combat/boss leash/recall tick, active buff expiry pruning, and frame updates.
- `src/render.js` — canvas resize, town/player/game rendering, preloaded pixel-art PNG assets from `assets/mine/` (with `imageSmoothingEnabled = false` and procedural fallback), compact Town minimap (`#town-minimap` / 5 markers: Portal, Blacksmith, Miner Guild, Inn & Rest, Supply Shop), subtle active buff aura rings, and Mine slime/King Slime hit-flash, low-HP enrage tint, and slam telegraph rings.
- `assets/mine/` — 40 crisp pixel-art PNG assets used by the Mine scene:
  - Floors (`40×40`): `floor-dirt-{0..3}.png`, `floor-clay-{0..3}.png`
  - Autotiled walls (`40×40`, top & south cliff bevel): `wall-{dirt,stone,copper,gold,clay,crystal}-{top,cliff}.png`
  - Non-blocking props: `prop-support-beam.png`, `prop-roots.png`, `prop-rail-{h,v}.png`, `prop-minecart.png`, `prop-crate.png`, `prop-jar.png`, `prop-bridge.png`, `prop-crystal-{blue,amber,green}.png`, `prop-mushrooms.png`, `prop-mushrooms-glow.png`, `prop-torch.png`
  - Entities & landmark: `core-cube.png`, `player-miner.png`, `slime-green.png`, `slime-blue.png`, `slime-minion.png`, `king-slime.png`
- `src/townBuildings.js` — interactive town lobby buildings (`BLACKSMITH`, `INN & REST`, `MINER GUILD`, `SUPPLY SHOP`), proximity prompts, building panels, shared economy/crafting helpers, and Crown-based temporary buff definitions/exchange (`BUFF_DEFS`: `miningBoost` +50% mining speed, `vitality` +30 max HP & +2 HP/s regen).
- `src/townChat.js` — collapsible Town mini chat (`window.__TOWN_CHAT__`), client-side cap of 30 recent messages, 1500ms send cooldown, trimmed/clamped text (120 chars) & name (16 chars), status tag normalization (`Ready`/`Mining`/`AFK`), offline/disconnected fallback, and input focus guards.
- `src/input.js` — keyboard, mouse, touch, and joystick input.
- `src/ui.js` — HUD/menu/crafting DOM refs, toast, HUD refresh, active buff pills (`#buff-hud`), button listeners.
- `src/bridge.js` — `window.__GAME_BRIDGE__` used by the cloud module. Save schema v2 includes optional backward-compatible `buffs: { [buffId]: { remainingSec, expiresAt } }` (`miningBoost`, `vitality`, clamped to 600s); `player.maxHp` stores `baseMaxHp`, and `applySavePayload` safely resets missing/expired/corrupt `buffs` while clamping `hp` to `[1, maxHp]`.
- `src/cloud.js` — Firebase auth, login/register/guest, account settings, nickname and bind flows.
- `src/cloud-sync.js` — Firestore save/load (schema `version: 2` with `savedAt` & `uid`, remote conflict guard, debounced auto-save, `visibilitychange` & portal transition flush), RTDB town presence (20s stale filter, 6s heartbeat, clamped `name`/`x`/`y`/`status` allowlist: `Ready`, `Mining`, `AFK`, or `''`), and RTDB `townChat` backend wiring (`ref`/`onValue`/`push`).
- `src/main.js` — creates the runtime, installs modules, starts the game, imports cloud handlers.

## Stable integration points

Keep the existing IDs in the markup. `src/bridge.js` exposes `getSavePayload`, `applySavePayload`, `showToast`, `enterTownFromAuth`, `setSaveStatus`, `updateTownOthers`, `getPlayerState`, and `setPlayerName` on `window.__GAME_BRIDGE__`. `src/townChat.js` exposes `setBackend`, `start`, `stop`, `setScene`, `setOpen`, `isOpen`, and `getMessages` on `window.__TOWN_CHAT__` backed by RTDB path `townChat` (`{ uid, name, status, text, t }`). The cloud modules expose `loginAsGuestAndStart`, `initTownMultiplayer`, `syncMyTownPos`, `leaveTownPresence`, `saveGameToCloud`, and `loadGameFromCloud` on `window`.

When moving a behavior, update the module that owns it and keep these bridge/global names stable. Firebase imports remain direct browser-module imports; do not add a bundler or alter save payload fields without migration review.
