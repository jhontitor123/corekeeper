# Core Keeper source map

The page uses native ES modules and Firebase Hosting serves `public/` directly. There is no build step.

## Where to edit

- `index.html` — page structure and stable DOM IDs only.
- `styles.css` — generated Tailwind utilities followed by the hand-written navy/parchment/brass skin, `#town-minimap`, and `env(safe-area-inset-*)` responsive rules.
- `src/config.js` — world dimensions, tile data, pickaxe data, Firebase config, and nickname cooldown.
- `src/state.js` — initial mutable game state (`createState`).
- `src/audio.js` — sound effects and mute state.
- `src/world.js` — tile helpers, map generation, boss minion spawning.
- `src/actions.js` — scene transitions, collision/mining/combat, boss, active buff timer tick & mining speed multiplier, and frame updates.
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
