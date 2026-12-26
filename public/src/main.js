import * as config from './config.js?v=town-buildings-2';
import { createState } from './state.js?v=crown-buffs-1';
import { SFX } from './audio.js';
import { installBgm } from './bgm.js';
import { installWorld } from './world.js';
import { installMineProps } from './world/mineProps.js';
import { installActions } from './actions.js?v=respawn-fix-1';
import { installInput } from './input.js?v=mine-cam-2';
import { getUiRefs, installUi } from './ui.js?v=qa-polish-1';
import { installTownBuildings } from './townBuildings.js?v=crown-buffs-1';
import { installTownChat } from './townChat.js?v=qa-polish-1';
import { installRender } from './render.js?v=mine-cam-2';
import { installBridge } from './bridge.js?v=save-sync-hardening-1';
import './cloud.js?v=save-sync-hardening-1';

const canvas = document.getElementById('gameCanvas');
const lightCanvas = document.createElement('canvas');
const runtime = {
    ...config,
    ...createState(),
    ...getUiRefs(),
    SFX,
    canvas,
    ctx: canvas.getContext('2d'),
    lightCanvas,
    lightCtx: lightCanvas.getContext('2d')
};

installWorld(runtime);
installMineProps(runtime);
installBgm(runtime);
installActions(runtime);
installTownBuildings(runtime);
installRender(runtime);
installInput(runtime);
installUi(runtime);
installTownChat(runtime);
installBridge(runtime);

function initGame() {
    runtime.resizeCanvas();
    runtime.generateMap();
    requestAnimationFrame(runtime.gameLoop);
}

if (document.readyState === 'complete' || document.readyState === 'interactive') initGame();
else window.addEventListener('DOMContentLoaded', initGame);
