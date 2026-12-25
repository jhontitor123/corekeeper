export function installInput(runtime) {
    runtime.updateJoystick = function(cx, cy) {

        const rect = runtime.joystickZone.getBoundingClientRect();
        let dx = cx - (rect.left + rect.width / 2), dy = cy - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist > runtime.joystick.maxR) { dx = (dx / dist) * runtime.joystick.maxR; dy = (dy / dist) * runtime.joystick.maxR; }
        runtime.joystick.dx = dx / runtime.joystick.maxR; runtime.joystick.dy = dy / runtime.joystick.maxR;
        runtime.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;

    };

    runtime.updateJoystick = function(cx, cy) {

        const rect = runtime.joystickZone.getBoundingClientRect();
        let dx = cx - (rect.left + rect.width / 2), dy = cy - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist > runtime.joystick.maxR) { dx = (dx / dist) * runtime.joystick.maxR; dy = (dy / dist) * runtime.joystick.maxR; }
        runtime.joystick.dx = dx / runtime.joystick.maxR; runtime.joystick.dy = dy / runtime.joystick.maxR;
        runtime.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;

    };

    const isTypingInField = (el) => !!(el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

    window.addEventListener('keydown', e => {
        if (runtime.mpState.scene === 'menu') return;
        if (isTypingInField(document.activeElement) || isTypingInField(e.target)) {
            Object.keys(runtime.keys).forEach(k => { runtime.keys[k] = false; });
            return;
        }
        runtime.keys[e.code] = true;
        if (e.code === 'KeyE' && runtime.mpState.scene === 'town' && runtime.interactWithNearbyBuilding) {
            runtime.interactWithNearbyBuilding();
            return;
        }
        if (e.code === 'Escape' && runtime.resetGuard?.isArmed()) {
            runtime.resetGuard.cancel();
            return;
        }
        if (e.code === 'Escape' && runtime.townUI?.activeBuildingId && runtime.closeBuildingPanel) {
            runtime.closeBuildingPanel();
            return;
        }
        if (e.code === 'KeyF' && runtime.mpState.scene === 'mine') runtime.placeTorchAtPlayerOrCursor(true);
        if (e.code === 'KeyR' && runtime.mpState.scene === 'mine') {
            if (runtime.requestMapReset) runtime.requestMapReset();
            else { runtime.generateMap(); runtime.showToast('New cave generated!'); }
        }
    });
    window.addEventListener('keyup', e => { runtime.keys[e.code] = false; });
    const setPointerFromClient = (clientX, clientY) => {
        const r = runtime.canvas.getBoundingClientRect();
        runtime.mouse.rawScreenX = clientX - r.left;
        runtime.mouse.rawScreenY = clientY - r.top;
        if (runtime.syncMinePointer) runtime.syncMinePointer();
        else { runtime.mouse.screenX = runtime.mouse.rawScreenX; runtime.mouse.screenY = runtime.mouse.rawScreenY; }
    };
    runtime.canvas.addEventListener('mousemove', e => setPointerFromClient(e.clientX, e.clientY));
    runtime.canvas.addEventListener('mousedown', e => { if (runtime.mpState.scene === 'menu') return; if (e.button === 0) runtime.mouse.leftDown = true; if (e.button === 2 && runtime.mpState.scene === 'mine') runtime.placeTorchAtPlayerOrCursor(true); });
    window.addEventListener('mouseup', e => { if (e.button === 0) runtime.mouse.leftDown = false; });
    runtime.canvas.addEventListener('contextmenu', e => e.preventDefault());

    runtime.canvas.addEventListener('touchstart', e => {
        if (runtime.mpState.scene === 'menu') return;
        if (e.touches.length > 0) { const t = e.touches[0]; setPointerFromClient(t.clientX, t.clientY); runtime.touchMine.canvasActive = true; }
    }, { passive: false });
    runtime.canvas.addEventListener('touchmove', e => {
        if (e.touches.length > 0 && runtime.touchMine.canvasActive) { const t = e.touches[0]; setPointerFromClient(t.clientX, t.clientY); }
    }, { passive: false });
    window.addEventListener('touchend', () => { runtime.touchMine.canvasActive = false; });

    runtime.joystickZone.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); const t = e.changedTouches[0]; runtime.joystick.active = true; runtime.joystick.id = t.identifier; runtime.updateJoystick(t.clientX, t.clientY); }, { passive: false });
    window.addEventListener('touchmove', e => { if (!runtime.joystick.active) return; for (const t of e.changedTouches) if (t.identifier === runtime.joystick.id) { runtime.updateJoystick(t.clientX, t.clientY); break; } }, { passive: false });
    window.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === runtime.joystick.id) { runtime.joystick.active = false; runtime.joystick.dx = 0; runtime.joystick.dy = 0; runtime.joystickKnob.style.transform = `translate(0px, 0px)`; } });

}
