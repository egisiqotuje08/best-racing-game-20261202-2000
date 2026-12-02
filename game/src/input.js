// TIDELINE GP — keyboard and mouse input: arrows/WASD drive, Space drift, Shift boost, Enter start, R restart.
export function createInput(target) {
  const keys = new Set();
  const pressed = new Set();
  const clicks = [];

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!keys.has(event.code)) pressed.add(event.code);
    keys.add(event.code);
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onClick(event) {
    const rect = target.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (target.width / rect.width);
    const y = (event.clientY - rect.top) * (target.height / rect.height);
    clicks.push({ x, y });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  target.addEventListener('click', onClick);

  function has(...codes) {
    return codes.some((code) => keys.has(code));
  }

  return {
    drive() {
      let steer = 0;
      if (has('ArrowLeft', 'KeyA')) steer -= 1;
      if (has('ArrowRight', 'KeyD')) steer += 1;
      return {
        steer,
        throttle: has('ArrowUp', 'KeyW') ? 1 : 0,
        brake: has('ArrowDown', 'KeyS') ? 1 : 0,
        drift: has('Space'),
        boost: has('ShiftLeft', 'ShiftRight'),
        pit: has('KeyP'),
      };
    },
    anyDriveKey() {
      return has('ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'Space');
    },
    throttleHeld() {
      return has('ArrowUp', 'KeyW');
    },
    consumePressed(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    consumeClick() {
      return clicks.length ? clicks.shift() : null;
    },
    clearFrame() {
      pressed.clear();
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('click', onClick);
    },
  };
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
