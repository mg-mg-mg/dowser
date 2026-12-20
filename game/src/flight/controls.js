export function readPilotControls(canvas) {
  const held = new Set();
  const edges = new Set();
  const commands = new Map([
    ['Space', 'drop'], ['KeyG', 'gear'], ['Enter', 'confirm'], ['KeyP', 'pause'],
    ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'up'], ['ArrowDown', 'down'],
  ]);
  const keys = new Set([...commands.keys(), 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyB']);
  let mouseAge = Infinity, dx = 0, dy = 0, notches = 0;
  let lastPosition, leftHeld = false;

  function keyCode(event) {
    return event.code || (event.key === ' ' ? 'Space'
      : event.key?.length === 1 ? 'Key' + event.key.toUpperCase() : event.key);
  }

  function keyDown(event) {
    mouseAge = Infinity;
    dx = dy = 0;
    const code = keyCode(event);
    if (!keys.has(code)) return;
    event.preventDefault();
    if (event.repeat || held.has(code)) return;
    held.add(code);
    if (commands.has(code)) edges.add(commands.get(code));
  }

  function keyUp(event) {
    mouseAge = Infinity;
    dx = dy = 0;
    held.delete(keyCode(event));
  }

  function mouseMove(event) {
    const { clientX, clientY } = event;
    const moveX = event.movementX || (lastPosition ? clientX - lastPosition[0] : 0);
    const moveY = event.movementY || (lastPosition ? clientY - lastPosition[1] : 0);
    if (Number.isFinite(clientX + clientY)) lastPosition = [clientX, clientY];
    if (!moveX && !moveY) return;
    dx += moveX;
    dy += moveY;
    mouseAge = 0;
  }

  function mouseDown(event) {
    if (event.button !== 0 || leftHeld) return;
    leftHeld = true;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 1280 / rect.width;
    const y = (event.clientY - rect.top) * 800 / rect.height;
    const button = HUD_BUTTONS.find(({ x: bx, y: by, w, h }) =>
      x >= bx && x < bx + w && y >= by && y < by + h);
    edges.add(button?.id === 'scoop' ? 'scoopHint' : button?.id ?? 'drop');
  }

  function mouseUp(event) {
    if (event.button === 0) leftHeld = false;
  }

  function mouseLeave() {
    leftHeld = false;
    lastPosition = undefined;
    mouseAge = Infinity;
    dx = dy = 0;
  }

  function wheel(event) {
    event.preventDefault();
    // shortcut: one step per wheel event, normalize if testing reveals coalesced notches.
    notches -= Math.sign(event.deltaY);
  }

  function suppressMenu(event) {
    event.preventDefault();
  }

  function clear() {
    held.clear();
    edges.clear();
    mouseLeave();
    notches = 0;
  }

  function sample(dt) {
    const pitch = Number(held.has('ArrowUp')) - Number(held.has('ArrowDown'));
    const bank = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'));
    const mouse = mouseAge < 0.4;
    const mousePitch = -Math.max(-1, Math.min(1, dy / 120)) || 0;
    const input = {
      throttleDelta: (Number(held.has('KeyW')) - Number(held.has('KeyS'))) * 0.55 * dt,
      wheelStep: notches * 0.05,
      pitchGoal: mouse ? mousePitch * (mousePitch > 0 ? 12 : 6) : pitch * (pitch > 0 ? 12 : 6),
      bankGoal: mouse ? 45 * Math.max(-1, Math.min(1, dx / 120)) : bank * 45,
      rudder: Number(held.has('ArrowRight') || held.has('KeyD')) - Number(held.has('ArrowLeft') || held.has('KeyA')),
      brake: held.has('KeyB'),
      drop: edges.has('drop'), gear: edges.has('gear'), confirm: edges.has('confirm'), pause: edges.has('pause'),
      left: edges.has('left'), right: edges.has('right'), up: edges.has('up'), down: edges.has('down'),
      scoopHint: edges.has('scoopHint'),
    };
    edges.clear();
    notches = 0;
    mouseAge += dt;
    if (mouse && mouseAge >= 0.4 - Number.EPSILON) {
      mouseAge = Infinity;
      dx = dy = 0;
    }
    return input;
  }

  const listeners = [
    [window, 'keydown', keyDown], [window, 'keyup', keyUp], [window, 'blur', clear],
    [canvas, 'mousemove', mouseMove], [canvas, 'mousedown', mouseDown], [canvas, 'mouseup', mouseUp],
    [canvas, 'mouseleave', mouseLeave], [canvas, 'wheel', wheel, { passive: false }],
    [canvas, 'contextmenu', suppressMenu],
  ];
  for (const [target, event, handler, options] of listeners) target.addEventListener(event, handler, options);
  return {
    sample, clear, buttons: HUD_BUTTONS,
    dispose() {
      for (const [target, event, handler, options] of listeners) target.removeEventListener(event, handler, options);
      clear();
    },
  };
}

export const HUD_BUTTONS = [
  { id: 'drop', label: 'DROP', x: 752, y: 598, w: 72, h: 32 },
  { id: 'gear', label: 'GEAR', x: 828, y: 598, w: 72, h: 32 },
  { id: 'scoop', label: 'SCOOP', x: 904, y: 598, w: 72, h: 32 },
];
