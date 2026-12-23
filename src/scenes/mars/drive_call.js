// Calling her. She comes by herself, at a walk or a jog, round the stones, and stops beside you. A second call makes her stand where she is.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function createCall(ctx, R, D) {
  const out = { thr: 0, str: 0, hand: false, face: null }, C = { on: false, go, stop, update }; let think = 0, want = 0, slow = 0, best = 1e9, sign = 1;
  function go() { if (C.on) { stop(); ctx.ui.hint('She stops where she is', 3); return; } const p = ctx.player.pos, d = Math.hypot(p.x - R.pos.x, p.z - R.pos.z); if (d < 5) { ctx.ui.hint('She is right here', 3); return; } C.on = true; D.awake = true; think = 0; slow = 0; best = d; want = R.yaw; ctx.audio.play?.('ui_tick', { vol: 0.5 }); ctx.audio.play?.('rover_start', { vol: 0.5, pos: R.root }); ctx.ui.hint(d > 60 ? `She is coming, ${Math.round(d / 10) * 10} metres. R again and she stops` : 'She is coming', 5); }
  function stop() { C.on = false; out.thr = out.str = 0; out.face = null; ctx.audio.play?.('rover_stop', { vol: 0.4, pos: R.root }); }
  function update(dt) { // -> what the motors get
    const p = ctx.player.pos, dx = p.x - R.pos.x, dz = p.z - R.pos.z, d = Math.hypot(dx, dz); if (d < 3.7 || ctx.player.controller) { stop(); out.hand = true; return out; } out.hand = false;
    // she heads for a place beside you, not for your boots
    const side = d > 14 ? 0 : Math.asin(clamp(2.6 / d, 0, 0.8)), to = Math.atan2(-dx, -dz) + side * sign; think -= dt; if (think <= 0) { think = 0.22; let s0 = -1e9, at = to; for (let k = 0; k < 21; k++) { const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.16, y = to + o, s = Math.min(D.open(y), Math.max(3, d - 1)) - Math.abs(o) * 2.0 - Math.abs(wrap(y - want)) * 0.7; if (s > s0) { s0 = s; at = y; } } want = at; if (d < 30 && d > 14) sign = wrap(R.yaw - Math.atan2(-dx, -dz)) > 0 ? 1 : -1; }
    const e = wrap(want - R.yaw), top = (d > 45 ? 5.2 : d > 14 ? 3.6 : 1.9) * (1 - 0.6 * clamp(Math.abs(e) / 1.2, 0, 1)); out.face = Math.abs(e) > 1.1 ? want : null; out.str = clamp(e * 1.9, -1, 1); out.thr = Math.abs(e) > 1.1 ? 0 : clamp((top - R.v) * 0.7, -0.6, 0.85); if (Math.abs(e) <= 1.1 && top > 1 && R.v < 0.5) out.thr = 0.7;
    // nobody has to fetch her: where she makes no way at all and nobody is looking, she is simply a little further on
    if (d < best - 1.5) { best = d; slow = 0; } else slow += dt; if (slow > 14) { const c = ctx.engine.camera.matrixWorld.elements, fx = -c[8], fz = -c[10], seen = (R.pos.x - p.x) * fx + (R.pos.z - p.z) * fz > 0.2 * d && d < 160; if (!seen || slow > 40) { for (let k = 0.92; k > 0.25; k -= 0.08) { const x = p.x - dx * k, z = p.z - dz * k; if (Math.hypot(x - p.x, z - p.z) < 7) break; const keep = [R.pos.x, R.pos.z, R.yaw]; R.place(x, z, to); D.gather(); if (D.open(to) > 5) break; R.place(...keep); } best = d; slow = 0; } }
    return out; }
  return C;
}
