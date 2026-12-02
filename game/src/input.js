// Keyboard + mouse state, translated into the logical 1280x720 arena.
// The game reads this object every step; the shot driver replaces its fields
// with autopilot values, so real input and staged input share one shape.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    firing: false,
    mouseX: 640,
    mouseY: 300,
    aimX: 640,
    aimY: 300,
    // Edge-triggered actions, consumed by main.js once per press.
    pressed: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'firing',
  };

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = 1280 / Math.max(1, rect.width);
    const sy = 720 / Math.max(1, rect.height);
    return { x: (clientX - rect.left) * sx, y: (clientY - rect.top) * sy };
  }

  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space') ev.preventDefault();
    const field = KEYMAP[ev.code];
    if (field) input[field] = true;
    if (!ev.repeat) input.pressed.add(ev.code);
  });
  window.addEventListener('keyup', (ev) => {
    const field = KEYMAP[ev.code];
    if (field) input[field] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.firing = false;
  });
  canvas.addEventListener('mousemove', (ev) => {
    const p = toLogical(ev.clientX, ev.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (ev) => {
    if (ev.button !== 0) return;
    const p = toLogical(ev.clientX, ev.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.firing = true;
    input.pressed.add('Mouse0');
  });
  window.addEventListener('mouseup', (ev) => {
    if (ev.button === 0) input.firing = false;
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  input.consume = function consume(code) {
    if (!input.pressed.has(code)) return false;
    input.pressed.delete(code);
    return true;
  };
  input.clearPressed = function clearPressed() {
    input.pressed.clear();
  };
  input.aimAt = function aimAt(x, y) {
    input.aimX = x;
    input.aimY = y;
  };
  return input;
}
