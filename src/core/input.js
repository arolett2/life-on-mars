// Keyboard and mouse. Pointer lock may be refused in some frames, so dragging with the mouse also looks around.
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.hits = new Set(); this.mouse = { dx: 0, dy: 0 }; this.enabled = true; this.locked = false; this.drag = false; this.wheel = 0;
    this.sens = 0.0021;
    addEventListener('keydown', (e) => { if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.hits.add(e.code); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    el.addEventListener('mousedown', (e) => { if (this.locked) { if (e.button === 0) this.hits.add('Mouse0'); this.keys.add('Mouse' + e.button); } else { this.drag = true; this.dragDist = 0; if (this.onWantLock) this.onWantLock(); } });
    addEventListener('mouseup', (e) => { this.keys.delete('Mouse' + e.button); this.drag = false; });
    addEventListener('mousemove', (e) => { if (this.locked || this.drag) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (!this.locked && this.onUnlock) this.onUnlock(); });
  }
  lock() { try { const p = this.el.requestPointerLock({ unadjustedMovement: false }); if (p && p.catch) p.catch(() => this.onNoLock?.()); } catch { this.onNoLock?.(); } } // dragging still works
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(c) { return this.enabled && this.keys.has(c); }
  pressed(c) { return this.enabled && this.hits.has(c); }
  rawPressed(c) { return this.hits.has(c); }
  endFrame() { this.hits.clear(); this.mouse.dx = 0; this.mouse.dy = 0; this.wheel = 0; }
}
