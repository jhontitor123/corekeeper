import * as config from './config.js?v=town-art-4';
import { createState } from './state.js?v=town-art-4';
import { SFX } from './audio.js';
import { installWorld } from './world.js';
import { installActions } from './actions.js?v=town-art-4';
import { installInput } from './input.js';
import { getUiRefs, installUi } from './ui.js';
import { installRender } from './render.js?v=town-art-4';
import { installBridge } from './bridge.js';
import './cloud.js';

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
installActions(runtime);
installRender(runtime);
installInput(runtime);
installUi(runtime);
installBridge(runtime);

function initGame() {
    runtime.resizeCanvas();
    runtime.generateMap();
    requestAnimationFrame(runtime.gameLoop);
}

if (document.readyState === 'complete' || document.readyState === 'interactive') initGame();
else window.addEventListener('DOMContentLoaded', initGame);
