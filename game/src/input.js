// input.js — keyboard and mouse controls. W/S throttle, arrows or A/D for
// roll, Up/Down pitch, Space brake, C camera, P pause, M mute, Enter confirm.
// Holding the mouse button steers toward the pointer like a yoke.

export function createControls(canvas, onAction) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };

  window.addEventListener("keydown", (event) => {
    const code = event.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      if (code === "KeyP" || code === "Escape") onAction("pause");
      if (code === "KeyC") onAction("camera");
      if (code === "KeyM") onAction("mute");
      if (code === "Enter") onAction("confirm");
      if (code === "KeyR") onAction("restart");
      if (code === "KeyH") onAction("help");
    }
    keys.add(code);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (event) => {
    mouse.down = true;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    onAction("pointer");
  });
  window.addEventListener("pointerup", () => { mouse.down = false; });
  window.addEventListener("pointermove", (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });

  return function readControls(width, height) {
    let pitch = 0;
    let roll = 0;
    if (keys.has("ArrowUp")) pitch += 1;
    if (keys.has("ArrowDown")) pitch -= 1;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) roll -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) roll += 1;
    if (mouse.down) {
      roll += Math.max(-1, Math.min(1, (mouse.x - width / 2) / (width * 0.28)));
      pitch += Math.max(-1, Math.min(1, (height / 2 - mouse.y) / (height * 0.3)));
    }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttleUp: keys.has("KeyW") || keys.has("ShiftLeft"),
      throttleDown: keys.has("KeyS") || keys.has("ControlLeft"),
      brake: keys.has("Space") || keys.has("KeyB"),
    };
  };
}

export const CONTROL_LINES = [
  ["W / S", "throttle up / down"],
  ["↑ ↓", "climb / descend"],
  ["← → or A D", "bank left / right"],
  ["mouse hold", "steer like a yoke"],
  ["Space", "brake (ground) · slip (air)"],
  ["C", "chase / cockpit camera"],
  ["P", "pause      M  mute      R  restart leg"],
];
