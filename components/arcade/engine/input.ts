// Input: keyboard + mouse on desktop, twin-stick floating joysticks on touch.
// Produces a normalized move vector (0..1 magnitude), an aim vector, and edge-triggered actions.

export interface InputState {
  // move direction, normalized, magnitude 0..1 (analog on touch)
  moveX: number;
  moveY: number;
  // aim direction (unit vector) + whether actively aiming/firing bolts
  aimX: number;
  aimY: number;
  aiming: boolean;
  // edge triggers consumed by systems each frame
  dashQueued: boolean;
  superQueued: boolean;
  // held
  firing: boolean;
  // ui intents (read + cleared by the shell)
  pausePressed: boolean;
  mutePressed: boolean;
  pick: 0 | 1 | 2 | 3; // 0 none, 1..3 card
  rerollPressed: boolean;
  // touch sticks (for rendering); null if inactive
  leftStick: { ox: number; oy: number; x: number; y: number } | null;
  rightStick: { ox: number; oy: number; x: number; y: number } | null;
  isTouch: boolean;
}

export function createInput(canvas: HTMLCanvasElement): { state: InputState; destroy: () => void } {
  const s: InputState = {
    moveX: 0, moveY: 0, aimX: 1, aimY: 0, aiming: false,
    dashQueued: false, superQueued: false, firing: false,
    pausePressed: false, mutePressed: false, pick: 0, rerollPressed: false,
    leftStick: null, rightStick: null, isTouch: false,
  };

  const keys = new Set<string>();

  const recomputeMove = () => {
    if (s.leftStick) return; // touch owns move when a stick is active
    let x = 0;
    let y = 0;
    if (keys.has("a") || keys.has("arrowleft")) x -= 1;
    if (keys.has("d") || keys.has("arrowright")) x += 1;
    if (keys.has("w") || keys.has("arrowup")) y -= 1;
    if (keys.has("s") || keys.has("arrowdown")) y += 1;
    const m = Math.hypot(x, y);
    if (m > 0) {
      s.moveX = x / m;
      s.moveY = y / m;
    } else {
      s.moveX = 0;
      s.moveY = 0;
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();
    if (keys.has(k)) return;
    keys.add(k);
    if (k === " " || k === "shift") s.dashQueued = true;
    if (k === "e") s.superQueued = true;
    if (k === "f") s.firing = true;
    if (k === "p" || k === "escape") s.pausePressed = true;
    if (k === "m") s.mutePressed = true;
    if (k === "r") s.rerollPressed = true;
    if (k === "1") s.pick = 1;
    if (k === "2") s.pick = 2;
    if (k === "3") s.pick = 3;
    recomputeMove();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === "f") s.firing = false;
    recomputeMove();
  };

  // ---- mouse aim ----
  const rect = () => canvas.getBoundingClientRect();
  const onMouseMove = (e: MouseEvent) => {
    const r = rect();
    const cx = e.clientX - r.left - r.width / 2;
    const cy = e.clientY - r.top - r.height / 2;
    const m = Math.hypot(cx, cy) || 1;
    s.aimX = cx / m;
    s.aimY = cy / m;
  };
  const onMouseDown = (e: MouseEvent) => {
    if (s.isTouch) return;
    if (e.button === 0) {
      s.firing = true;
      s.aiming = true;
      onMouseMove(e);
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      s.firing = false;
      s.aiming = false;
    }
  };

  // ---- touch twin-stick ----
  // left half of the screen controls move, right half controls aim+fire; floating origins.
  let leftId = -1;
  let rightId = -1;
  const DEAD = 12;
  const FULL = 70;

  const stickVec = (origin: { x: number; y: number }, px: number, py: number) => {
    const dx = px - origin.x;
    const dy = py - origin.y;
    const d = Math.hypot(dx, dy);
    if (d < DEAD) return { nx: 0, ny: 0, mag: 0 };
    const clamped = Math.min(FULL, d);
    const mag = (clamped - DEAD) / (FULL - DEAD);
    return { nx: dx / d, ny: dy / d, mag };
  };

  const onTouchStart = (e: TouchEvent) => {
    s.isTouch = true;
    const r = rect();
    for (const t of Array.from(e.changedTouches)) {
      const px = t.clientX - r.left;
      const py = t.clientY - r.top;
      if (px < r.width / 2 && leftId === -1) {
        leftId = t.identifier;
        s.leftStick = { ox: px, oy: py, x: px, y: py };
      } else if (px >= r.width / 2 && rightId === -1) {
        rightId = t.identifier;
        s.rightStick = { ox: px, oy: py, x: px, y: py };
        s.aiming = true;
      }
    }
    e.preventDefault();
  };
  const onTouchMove = (e: TouchEvent) => {
    const r = rect();
    for (const t of Array.from(e.changedTouches)) {
      const px = t.clientX - r.left;
      const py = t.clientY - r.top;
      if (t.identifier === leftId && s.leftStick) {
        s.leftStick.x = px;
        s.leftStick.y = py;
        const v = stickVec({ x: s.leftStick.ox, y: s.leftStick.oy }, px, py);
        s.moveX = v.nx * v.mag;
        s.moveY = v.ny * v.mag;
      } else if (t.identifier === rightId && s.rightStick) {
        s.rightStick.x = px;
        s.rightStick.y = py;
        const v = stickVec({ x: s.rightStick.ox, y: s.rightStick.oy }, px, py);
        if (v.mag > 0) {
          s.aimX = v.nx;
          s.aimY = v.ny;
          s.firing = true;
          s.aiming = true;
        } else {
          s.firing = false;
        }
      }
    }
    e.preventDefault();
  };
  const onTouchEnd = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === leftId) {
        leftId = -1;
        s.leftStick = null;
        s.moveX = 0;
        s.moveY = 0;
      } else if (t.identifier === rightId) {
        rightId = -1;
        s.rightStick = null;
        s.firing = false;
        s.aiming = false;
      }
    }
    e.preventDefault();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  canvas.addEventListener("touchstart", onTouchStart, { passive: false });
  canvas.addEventListener("touchmove", onTouchMove, { passive: false });
  canvas.addEventListener("touchend", onTouchEnd, { passive: false });
  canvas.addEventListener("touchcancel", onTouchEnd, { passive: false });

  // mark touch so sticks render, when the device reports touch
  if (typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0)) {
    s.isTouch = true;
  }

  return {
    state: s,
    destroy: () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
    },
  };
}
